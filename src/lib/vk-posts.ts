import "server-only";
import { cacheLife, cacheTag } from "next/cache";

/**
 * Посты из группы ресторана ВКонтакте на сайте. Сотрудники публикуют пост в группе с хэштегом —
 * сайт сам забирает такие посты (wall.get): текст, фото, дату и ссылку на пост.
 *   #акция_морошка      — спецпредложения → раздел «Акции» (/akcii);
 *   #новинка_морошка    — блюда и новинки меню → лента «Новое в меню» на главной, а если в посте упомянуто
 *                         меню события («Крабье лето») — ещё и на странице этого события; 60 дней:
 *                         цена у таких постов бывает напечатана на фото и может устареть;
 *   #бизнесланч_морошка — меню бизнес-ланча на неделю КАРТИНКОЙ → заменяет меню из админки на странице
 *                         «Бизнес-ланч» и в окне на главной (только самый свежий пост с фото);
 *   #афиша_морошка      — мероприятия → блок «Афиша» на главной; до последней даты в тексте, без даты — 30 дней.
 * Хэштеги согласованы с рестораном 07.12.2026.
 * Хэштег сняли или пост удалили — пост пропадает с сайта. Если в тексте есть срок («до 30 ноября»,
 * «с 14.12.26 по 18.12.26»), после него пост скрывается. Подпись с контактами в конце поста убирается.
 *
 * Настройки (.env):
 *   VK_SERVICE_TOKEN — сервисный ключ доступа приложения ВК (vk.com/apps?act=manage → приложение → Ключи доступа).
 *                      Ключ сообщества VK_GROUP_TOKEN (уведомления о заявках) для чтения стены не подходит.
 *   VK_WALL_DOMAIN   — короткий адрес группы; по умолчанию берётся из ссылки «ВКонтакте» в настройках сайта.
 * Посты обновляются раз в 10 минут; мгновенно — через Callback API ВК (src/app/api/vk-callback/route.ts).
 */

export const VK_POSTS_TAG = "vk-posts";
export const PROMO_HASHTAG = "#акция_морошка";
export const NOVELTY_HASHTAG = "#новинка_морошка";
export const LUNCH_HASHTAG = "#бизнесланч_морошка";
export const EVENT_HASHTAG = "#афиша_морошка";
/** Сколько дней пост держится на сайте */
const NOVELTY_DAYS = 60;
/** Меню ланча недельное: без срока в тексте считаем его действующим неделю, показываем не дольше двух */
const LUNCH_VALID_DAYS = 7;
const LUNCH_DAYS_ON_SITE = 14;
const EVENT_DAYS_ON_SITE = 30;

export type VkPost = {
  id: string;
  url: string;
  /** Дата публикации, ISO */
  date: string;
  /** Срок из текста, ISO (конец дня по Губкинскому), если указан */
  until: string | null;
  /** Первая строка текста — заголовок карточки */
  title: string;
  /** Остальной текст без хэштегов и контактов */
  text: string;
  photos: { url: string; width: number; height: number }[];
};

type VkSize = { url: string; width: number; height: number; type?: string };
type VkAttachment = { type: string; photo?: { sizes: VkSize[]; orig_photo?: VkSize } };
type RawPost = {
  id: number;
  owner_id: number;
  date: number;
  text: string;
  is_pinned?: number;
  marked_as_ads?: number;
  attachments?: VkAttachment[];
  copy_history?: RawPost[];
};

const API = process.env.VK_API_URL ?? "https://api.vk.com/method";
const MONTHS = ["январ", "феврал", "март", "апрел", "ма", "июн", "июл", "август", "сентябр", "октябр", "ноябр", "декабр"];
// Губкинский — UTC+5: «до 30 ноября» значит до конца 30 ноября по местному времени
const TZ_OFFSET_H = 5;

/** «vk.ru/moroshkarest», «https://vk.com/moroshkarest» → «moroshkarest» */
export function vkDomain(link: string | null | undefined): string | null {
  const m = link?.match(/vk\.(?:com|ru)\/([\w.]+)/i);
  return m ? m[1] : null;
}

const DAY_MS = 86_400_000;
/** Перед датой окончания: «до 30 ноября», «с 14.12 по 18.12» */
const END_PREFIX = "(?<![а-яё])(?:до|по)\\s+";
/** Любая дата в тексте афиши: «28 декабря», «23–27 декабря» → 27 */
const ANY_PREFIX = "(?<![\\d.:])";

/**
 * Даты из текста → конец этих дней по Губкинскому. Год, если не указан, — ближайший после публикации.
 * «3 варианта», «до 15.00» — не даты, пропускаются.
 */
function findDates(text: string, posted: Date, prefix: string): Date[] {
  const end = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d, 23 - TZ_OFFSET_H, 59, 59));
  const found: [day: number, month: number, year: number | null][] = [];
  for (const m of text.matchAll(new RegExp(`${prefix}(\\d{1,2})\\s+([а-яё]+)`, "gi")))
    found.push([Number(m[1]), MONTHS.findIndex((mon) => m[2].toLowerCase().startsWith(mon)), null]);
  for (const m of text.matchAll(new RegExp(`${prefix}(\\d{1,2})\\.(\\d{2})(?:\\.(\\d{4}|\\d{2}))?(?!\\d)`, "gi")))
    found.push([Number(m[1]), Number(m[2]) - 1, m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : null]);

  return found
    .filter(([d, m]) => d >= 1 && d <= 31 && m >= 0 && m <= 11)
    .map(([d, m, year]) => {
      if (year) return end(year, m, d);
      const y = posted.getUTCFullYear();
      // «до 10 января» в посте от 20 декабря — это следующий год
      return end(y, m, d) < posted ? end(y + 1, m, d) : end(y, m, d);
    })
    // Дата, которая «ближайшая» только через полгода с лишним, — это упоминание прошедшего дня
    .filter((date) => date.getTime() - posted.getTime() < 183 * DAY_MS);
}

/** Срок поста: «до 30 ноября», «до 30.11», «с 14.12.26 по 18.12.26» → конец последнего дня (ISO) */
export function parseUntil(text: string, posted: Date): string | null {
  return findDates(text, posted, END_PREFIX)[0]?.toISOString() ?? null;
}

/** Афиша: последняя дата в тексте — день, когда событие закончится */
export function parseEventEnd(text: string, posted: Date): string | null {
  const dates = findDates(text, posted, ANY_PREFIX);
  return dates.length ? new Date(Math.max(...dates.map(Number))).toISOString() : null;
}

/** Строки подписи в конце поста — на сайте они лишние: телефон, адрес, ссылка на сайт */
const CONTACT_LINE = /^[\s📞☎📍🌐👉➡️]*(?:\+7[\s(\d]|8\s?\(?9\d\d|(?:г\.\s*Губкинский,?\s*)?мкр\.?\s*\d|(?:https?:\/\/)?moroshka\.rest)/iu;
const HASHTAG = /(^|\s)#[\p{L}\d_@]+/gu;

/** Убирает подпись с конца; телефон после «…бронирование по телефону:» — часть текста, остаётся */
function dropSignature(lines: string[]): string[] {
  const out = [...lines];
  while (out.length) {
    const last = out[out.length - 1].trim();
    const before = out.slice(0, -1).findLast((l) => l.trim())?.trim();
    if (last && !(CONTACT_LINE.test(last) && !before?.endsWith(":"))) break;
    out.pop();
  }
  return out;
}

/** Ссылки ВК «[club123|Морошка]», «[id1|Иван]» → «Морошка», «Иван»; хэштеги и подпись убираем */
const cleanText = (text: string) =>
  dropSignature(
    text
      .replace(/\[(?:club|public|id)\d+\|([^\]]+)\]/g, "$1")
      .replace(HASHTAG, "$1")
      .split("\n")
      .map((line) => line.trimEnd()),
  )
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const biggest = (p: NonNullable<VkAttachment["photo"]>) =>
  p.orig_photo ?? p.sizes.reduce((a, b) => (b.width * b.height > a.width * a.height ? b : a));

/** Пост ВК → данные для сайта */
function toPost(p: RawPost, isEvent = false): VkPost {
  // Репост: хэштег у нашего поста, фото и текст — часто у исходного
  const source = p.copy_history?.[0];
  const [first, ...rest] = cleanText([p.text, source?.text].filter(Boolean).join("\n\n")).split("\n");
  const posted = new Date(p.date * 1000);
  return {
    id: `${p.owner_id}_${p.id}`,
    url: `https://vk.com/wall${p.owner_id}_${p.id}`,
    date: posted.toISOString(),
    until: isEvent ? parseEventEnd(p.text, posted) : parseUntil(p.text, posted),
    title: first.trim(),
    text: rest.join("\n").trim(),
    photos: [...(p.attachments ?? []), ...(source?.attachments ?? [])]
      .filter((a) => a.type === "photo" && a.photo)
      .map((a) => biggest(a.photo!))
      .map(({ url, width, height }) => ({ url, width, height })),
  };
}

const tagged = (posts: RawPost[], hashtag: string) =>
  posts.filter((p) => !p.marked_as_ads && p.text.toLowerCase().includes(hashtag.toLowerCase()));

/**
 * Посты стены с хэштегом; закреплённый — первым, дальше свежие. Пост со сроком держится до него,
 * без срока — maxAgeDays дней. isEvent — для афиши: срок — последняя дата в тексте.
 */
export function pickPosts(posts: RawPost[], hashtag: string, now = new Date(), maxAgeDays = Infinity, isEvent = false): VkPost[] {
  return tagged(posts, hashtag)
    .sort((a, b) => (b.is_pinned ?? 0) - (a.is_pinned ?? 0) || b.date - a.date)
    .map((p) => toPost(p, isEvent))
    .filter((p) => p.title || p.photos.length)
    .filter((p) => (p.until ? new Date(p.until) > now : now.getTime() - new Date(p.date).getTime() < maxAgeDays * DAY_MS));
}

export type VkLunchMenu = {
  photos: VkPost["photos"];
  url: string;
  /** «Меню действует с 14.12.26 по 18.12.26» — строка из поста */
  period: string | null;
  /** Срок прошёл (выходные, пост на новую неделю ещё не вышел) */
  expired: boolean;
};

/** Меню бизнес-ланча — только самый свежий пост с фото, не старше двух недель */
export function pickLunchMenu(posts: RawPost[], now = new Date()): VkLunchMenu | null {
  const post = tagged(posts, LUNCH_HASHTAG)
    .sort((a, b) => b.date - a.date)
    .map((p) => toPost(p))
    .find((p) => p.photos.length);
  if (!post) return null;
  const age = now.getTime() - new Date(post.date).getTime();
  if (age > LUNCH_DAYS_ON_SITE * DAY_MS) return null;
  return {
    photos: post.photos,
    url: post.url,
    period: `${post.title}\n${post.text}`.split("\n").find((l) => /меню\s+действует/i.test(l))?.trim() ?? null,
    expired: post.until ? new Date(post.until) < now : age > LUNCH_VALID_DAYS * DAY_MS,
  };
}

/** Последний удачный ответ: если ВК временно не отвечает, разделы не пустеют (живёт до перезапуска сервера) */
let lastWall: RawPost[] = [];

/** Последние 100 постов группы. Нет ключа или ВК не ответил — пустой список (разделы покажут «пока нет») */
async function getWall(groupLink: string | null): Promise<RawPost[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 86400 });
  cacheTag(VK_POSTS_TAG);

  const token = process.env.VK_SERVICE_TOKEN;
  const domain = process.env.VK_WALL_DOMAIN || vkDomain(groupLink);
  if (!token || !domain) return [];

  try {
    const body = new URLSearchParams({ domain, count: "100", filter: "owner", access_token: token, v: "5.199" });
    const res = await fetch(`${API}/wall.get`, { method: "POST", body, signal: AbortSignal.timeout(10_000) });
    const data = (await res.json()) as { response?: { items: RawPost[] }; error?: { error_code: number; error_msg: string } };
    if (!data.response) throw new Error(data.error ? `${data.error.error_code} ${data.error.error_msg}` : String(res.status));
    lastWall = data.response.items;
    return lastWall;
  } catch (error) {
    console.error("[vk-posts] wall.get", error);
    return lastWall;
  }
}

/** Акции (#акция_морошка) — раздел /akcii */
export async function getVkPromos(groupLink: string | null): Promise<VkPost[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 86400 });
  cacheTag(VK_POSTS_TAG);
  return pickPosts(await getWall(groupLink), PROMO_HASHTAG);
}

/** Новинки меню (#новинка_морошка) за последние 60 дней — главная и страницы событий */
export async function getVkNovelties(groupLink: string | null): Promise<VkPost[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 86400 });
  cacheTag(VK_POSTS_TAG);
  return pickPosts(await getWall(groupLink), NOVELTY_HASHTAG, new Date(), NOVELTY_DAYS);
}

/** Меню бизнес-ланча (#бизнесланч_морошка) — страница «Бизнес-ланч» и окно на главной */
export async function getVkLunchMenu(groupLink: string | null): Promise<VkLunchMenu | null> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 86400 });
  cacheTag(VK_POSTS_TAG);
  return pickLunchMenu(await getWall(groupLink));
}

/** Афиша (#афиша_морошка): события до их даты (без даты — 30 дней) — главная, блок «Афиша» */
export async function getVkEvents(groupLink: string | null): Promise<VkPost[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 86400 });
  cacheTag(VK_POSTS_TAG);
  return pickPosts(await getWall(groupLink), EVENT_HASHTAG, new Date(), EVENT_DAYS_ON_SITE, true);
}

/** Посты, где упомянуто одно из названий — например, меню события («Крабье лето») */
export function mentioning(posts: VkPost[], names: string[]): VkPost[] {
  const needles = names.map((n) => n.toLowerCase().trim()).filter((n) => n.length > 2);
  return posts.filter((p) => needles.some((n) => `${p.title}\n${p.text}`.toLowerCase().includes(n)));
}

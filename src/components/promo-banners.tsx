import Image from "next/image";
import Link from "next/link";
import type { PromoItem } from "@/lib/content";

function PromoLink({ promo, className, arrow = false }: { promo: PromoItem; className: string; arrow?: boolean }) {
  if (!promo.linkUrl) return null;
  const external = /^https?:\/\//.test(promo.linkUrl);
  const label = (
    <>
      {promo.linkLabel}
      {arrow && <ArrowIcon />}
    </>
  );
  return external ? (
    <a href={promo.linkUrl} className={className} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  ) : (
    <Link href={promo.linkUrl} className={className}>
      {label}
    </Link>
  );
}

const ArrowIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="ml-1 shrink-0 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden>
    <path d="M4 12h15M13 6l6 6-6 6" />
  </svg>
);

/** Бизнес-ланч узнаём по ссылке промо: у его карточки своё фото — уха с морошкой */
const isLunch = (promo: PromoItem) => Boolean(promo.linkUrl?.includes("business-lunch"));

/** «По будням с 12:00 до 15:00 — салаты, супы…» → две строки, как на референсе: «…15:00» / «Салаты, супы…» */
function textLines(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .split(/\s+—\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s, i) => (i > 0 ? s[0].toLocaleUpperCase("ru") + s.slice(1) : s));
}

type NowCardData = {
  key: string;
  title: string;
  lines: string[];
  href: string;
  label: string;
  tone: "forest" | "wine";
  /** Фото справа: у бизнес-ланча — блюдо, у афиши — событие из ВК, у остальных — фото промо из админки.
      position — какую часть кадра показать (object-position) */
  art?: { src: string; alt: string; position?: string };
};

/**
 * «Сейчас в «Морошке»» на главной — по референсу заказчика: заголовок антиквой с золотой линией
 * и карточки в тонкой золотой рамке (хвойная — бизнес-ланч и предложения, винная — афиша), фото справа растворяется в заливке.
 * Предложения — из админки («Промо», место «Главная»); карточка «Афиша» есть всегда:
 * ведёт к блоку «Афиша» на главной, а если событий из ВК сейчас нет — в группу ВКонтакте.
 * Фото афиши — из ближайшего события в ВК; без событий — новогоднее шоу в зале (фото из группы ресторана).
 */
export function HomePromos({ promos, afisha }: { promos: PromoItem[]; afisha: { href: string; image: string | null } | null }) {
  const cards: NowCardData[] = promos
    .filter((p) => p.linkUrl)
    .map((p) => {
      const lunch = isLunch(p);
      return {
        key: `promo-${p.id}`,
        title: p.title,
        lines: textLines(p.text),
        href: p.linkUrl!,
        label: p.linkLabel || "Подробнее",
        tone: "forest",
        art: lunch
          ? { src: "/images/home/promo-lunch-bg.webp", alt: "Уха с морошкой", position: "85% 55%" }
          : p.image
            ? { src: p.image.url, alt: p.image.alt }
            : undefined,
      };
    });
  if (afisha)
    cards.push({
      key: "afisha",
      title: "Афиша",
      lines: ["События в «Морошке»"],
      href: afisha.href,
      label: "Открыть афишу",
      tone: "wine",
      art: afisha.image
        ? { src: afisha.image, alt: "Событие в «Морошке»" }
        : { src: "/images/home/now-afisha.webp", alt: "Новогоднее шоу в «Морошке»", position: "40% 40%" },
    });
  if (cards.length === 0) return null;

  return (
    <div data-promos className="container-site relative">
      <div className="mb-8 flex items-center gap-6 lg:mb-10">
        <h2 className="shrink-0 font-serif text-[2.3rem] leading-none font-medium text-snow sm:text-[2.8rem] lg:text-[3.2rem]">
          Сейчас в «Морошке»
        </h2>
        <span aria-hidden className="hidden h-px flex-1 bg-berry/55 sm:block" />
      </div>

      <div className={`grid gap-5 md:grid-cols-2 lg:gap-6 ${cards.length >= 3 ? "xl:grid-cols-3" : ""}`}>
        {cards.map((c) => (
          <NowCard key={c.key} card={c} />
        ))}
      </div>
    </div>
  );
}

function NowCard({ card }: { card: NowCardData }) {
  const external = /^https?:\/\//.test(card.href);
  const inner = (
    <>
      {card.art && (
        <div className="now-card-art">
          <Image src={card.art.src} alt={card.art.alt} fill sizes="(min-width: 768px) 340px, 60vw" className="object-cover" style={{ objectPosition: card.art.position ?? "center" }} />
        </div>
      )}
      <div className="relative flex h-full max-w-[64%] flex-col">
        <h3 className="font-serif text-[2.4rem] leading-[1.02] font-medium text-snow sm:text-[2.9rem] xl:text-[3.1rem]">{card.title}</h3>
        {card.lines.length > 0 && (
          <div className="mt-2.5 space-y-0.5 text-[16px] leading-snug text-snow/90 sm:text-[18px]">
            {card.lines.map((l) => (
              <p key={l}>{l}</p>
            ))}
          </div>
        )}
        <span className="mt-auto inline-flex items-center pt-5 text-[17px] font-semibold text-berry sm:text-[18px]">
          {card.label}
          <ArrowIcon />
        </span>
      </div>
    </>
  );
  const className = `now-card now-card-${card.tone} group`;
  return external ? (
    <a href={card.href} target="_blank" rel="noopener noreferrer" className={className}>
      {inner}
    </a>
  ) : (
    <Link href={card.href} className={className}>
      {inner}
    </Link>
  );
}

/** Промо в меню: компактная полоса над категориями, светлая тема */
export function MenuPromos({ promos }: { promos: PromoItem[] }) {
  if (promos.length === 0) return null;
  return (
    <div className="mt-8 grid gap-3">
      {promos.map((p) => (
        <article key={p.id} className="card-soft flex flex-wrap items-center gap-x-6 gap-y-3 p-5 lg:px-7">
          {p.image && (
            <div className="relative hidden h-16 w-24 shrink-0 overflow-hidden rounded-[12px] sm:block">
              <Image src={p.image.url} alt={p.image.alt} fill sizes="96px" className="object-cover" />
            </div>
          )}
          <div className="min-w-0 flex-1 basis-60">
            <h2 className="text-lg font-bold">{p.title}</h2>
            {p.text && <p className="mt-0.5 text-sm text-muted">{p.text}</p>}
          </div>
          <PromoLink promo={p} className="btn btn-ink btn-sm" />
        </article>
      ))}
    </div>
  );
}

"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { gubkinskyNow, LUNCH_DAYS, type LunchDayKey } from "@/lib/business-lunch";
import type { BusinessLunchData } from "@/lib/content";
import type { VkLunchMenu } from "@/lib/vk-posts";
import { LunchColumns } from "./lunch-columns";
import { BookButton, DEFAULT_INTRO, DEFAULT_PHOTO, SheetEyebrow, SheetFoot } from "./lunch-popup";

const noSubscribe = () => () => {};
const DAY_MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, "0");

type DayChip = { key: LunchDayKey; short: string; name: string; date: string };

/**
 * Дни с датами: из срока в посте ВК («Меню действует с 14.12.26 по 18.12.26») — ровно дни этого срока
 * (если в праздник ланча нет, срок короче); без поста — будни текущей недели, в выходные — следующей.
 * Даты — по времени Губкинского.
 */
function weekChips(period: string | null): DayChip[] {
  const [y, m, d] = gubkinskyNow().date.split("-").map(Number);
  const today = Date.UTC(y, m - 1, d);
  let from: number;
  let to: number;
  const match = period?.match(/с\s*(\d{1,2})\.(\d{1,2})(?:\.\d{2,4})?\s*(?:по|-|—)\s*(\d{1,2})\.(\d{1,2})/i);
  if (match) {
    const [, d1, m1, d2, m2] = match.map(Number);
    // Год текущий; срок через Новый год (с 29.12 по 02.01) — конец в следующем году
    from = Date.UTC(y, m1 - 1, d1);
    to = Date.UTC(m2 < m1 ? y + 1 : y, m2 - 1, d2);
  } else {
    const weekday = (new Date(today).getUTCDay() + 6) % 7; // пн = 0
    from = today - weekday * DAY_MS + (weekday >= 5 ? 7 * DAY_MS : 0);
    to = from + 4 * DAY_MS;
  }
  const chips: DayChip[] = [];
  for (let t = from; t <= to && chips.length < 7; t += DAY_MS) {
    const date = new Date(t);
    const info = LUNCH_DAYS[(date.getUTCDay() + 6) % 7];
    if (info) chips.push({ key: info.key, short: info.short, name: info.name, date: `${pad(date.getUTCDate())}.${pad(date.getUTCMonth() + 1)}` });
  }
  return chips;
}

/** «Сегодня» и даты дней — только в браузере (страница кэшируется; на сервере null) */
function useWeek(period: string | null) {
  const today = useSyncExternalStore<LunchDayKey | null>(noSubscribe, () => gubkinskyNow().day, () => null);
  const todayDate = useSyncExternalStore<string | null>(noSubscribe, () => gubkinskyNow().date, () => null);
  const chips = useMemo(() => (todayDate ? weekChips(period) : null), [todayDate, period]);
  return { today, chips };
}

/**
 * Страница /business-lunch — светлая карточка по референсу «Светлый модальный бизнес-ланч», как окно на главной.
 * На компьютере карточка всегда помещается в экран: обычно меню входит целиком, а если длиннее —
 * прокручивается только середина карточки (с тенями у краёв). На телефоне — обычная прокрутка страницы.
 * Если в ВК есть свежий пост #бизнесланч_морошка — вариант с картинкой меню (VkBoard).
 */
export function LunchBoard({ lunch, vkMenu, phone }: { lunch: BusinessLunchData; vkMenu: VkLunchMenu | null; phone: string }) {
  return vkMenu ? <VkBoard lunch={lunch} menu={vkMenu} phone={phone} /> : <WeekBoard lunch={lunch} phone={phone} />;
}

/** Меню из админки: дни недели с датами переключают меню дня, сегодняшний отмечен точкой */
function WeekBoard({ lunch, phone }: { lunch: BusinessLunchData; phone: string }) {
  const { today, chips } = useWeek(null);
  const [picked, setPicked] = useState<LunchDayKey | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [fade, setFade] = useState({ top: false, bottom: false });

  const withMenu = (key: LunchDayKey) => lunch.week[key].length > 0;
  // До гидратации — дни без дат
  const days: DayChip[] = chips?.filter((c) => withMenu(c.key)) ?? LUNCH_DAYS.filter((d) => withMenu(d.key)).map((d) => ({ ...d, date: "" }));
  const active = picked ?? (today && withMenu(today) ? today : (days[0]?.key ?? null));
  const activeName = LUNCH_DAYS.find((d) => d.key === active)?.name;

  const updateFade = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setFade({ top: el.scrollTop > 4, bottom: el.scrollTop + el.clientHeight < el.scrollHeight - 4 });
  }, []);
  useEffect(() => {
    updateFade();
    window.addEventListener("resize", updateFade);
    return () => window.removeEventListener("resize", updateFade);
  }, [updateFade, active, chips]);

  return (
    <div className="lunch-sheet lunch-board mx-auto max-w-[1100px] overflow-hidden rounded-[28px] shadow-[0_50px_120px_-40px_rgb(0_0_0/0.85)]">
      <header className="relative isolate shrink-0 overflow-hidden">
        <HeadPhoto lunch={lunch} />
        <div className="lunch-board-head max-w-[34rem] px-6 pt-52 pb-6 sm:px-11 sm:pt-10 sm:pb-7">
          <HeadText lunch={lunch} day={activeName} />
          {days.length > 1 && (
            <div role="tablist" aria-label="День недели" className="mt-5 flex flex-wrap gap-2">
              {days.map((d) => (
                <button
                  key={d.key}
                  type="button"
                  role="tab"
                  aria-selected={d.key === active}
                  aria-label={`${d.name}${d.date ? `, ${d.date}` : ""}${d.key === today ? ", сегодня" : ""}`}
                  onClick={() => setPicked(d.key)}
                  className="lunch-sheet-tab relative grid h-12 min-w-14 place-content-center rounded-2xl bg-[var(--sheet-bg)]/80 px-3 text-center transition-[background-color,color,box-shadow] duration-200"
                >
                  <DayLabel day={d} />
                  {d.key === today && <span aria-hidden className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--sheet-accent)]" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Меню: на компьютере прокручивается только эта часть, если не поместилась */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div className="mx-6 h-px shrink-0 bg-[var(--sheet-line)] sm:mx-11" aria-hidden />
        <div ref={scrollRef} onScroll={updateFade} className="lunch-scroll lunch-board-menu min-h-0 flex-1 px-6 pt-6 pb-8 sm:px-11 sm:pt-7 sm:pb-8">
          {active ? (
            <LunchColumns groups={lunch.week[active]} />
          ) : (
            <p className="text-center text-[var(--sheet-muted)]">Меню бизнес-ланча скоро появится.</p>
          )}
        </div>
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-x-0 top-px h-10 bg-gradient-to-b from-[var(--sheet-bg)] to-transparent transition-opacity duration-300 ${fade.top ? "opacity-100" : "opacity-0"}`}
        />
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[var(--sheet-bg)] to-transparent transition-opacity duration-300 ${fade.bottom ? "opacity-100" : "opacity-0"}`}
        />
      </div>

      <Foot lunch={lunch} phone={phone} />
    </div>
  );
}

/**
 * Меню из ВК — одна картинка на весь срок. На компьютере: слева заголовок, срок, дни срока и кнопки,
 * справа картинка во всю высоту карточки (по клику — крупно). Дни не переключаются: подсвечен сегодняшний.
 */
function VkBoard({ lunch, menu, phone }: { lunch: BusinessLunchData; menu: VkLunchMenu; phone: string }) {
  const { today, chips } = useWeek(menu.period);
  return (
    <div className="lunch-sheet lunch-board mx-auto max-w-[1100px] overflow-hidden rounded-[28px] shadow-[0_50px_120px_-40px_rgb(0_0_0/0.85)]">
      <div className="lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-[minmax(0,1fr)]">
        <div className="flex min-h-0 flex-col">
          <header className="relative isolate flex-1 overflow-hidden">
            <HeadPhoto lunch={lunch} vk />
            <div className="lunch-board-head px-6 pt-52 pb-6 sm:max-w-[34rem] sm:px-11 sm:pt-10 sm:pb-7 lg:max-w-none lg:pt-12">
              <HeadText lunch={lunch} />
              {menu.period && <p className="mt-4 text-[15px] font-semibold text-[var(--sheet-ink)] sm:text-base">{menu.period}</p>}
              {menu.expired && <p className="mt-1 text-[15px] text-[var(--sheet-accent)]">Новое меню появится в начале недели.</p>}
              {chips && chips.length > 0 && (
                <ul aria-label="Дни, когда действует меню" className="mt-4 flex flex-wrap gap-2">
                  {chips.map((d) => (
                    <li
                      key={d.date}
                      aria-current={d.key === today ? "date" : undefined}
                      className="lunch-sheet-tab grid h-12 min-w-14 place-content-center rounded-2xl px-3 text-center"
                    >
                      <DayLabel day={d} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </header>
        </div>

        <div className="lunch-board-vkphoto grid content-start gap-4 px-6 pb-8 sm:px-11 lg:min-h-0 lg:overflow-y-auto lg:py-6 lg:pr-6 lg:pl-0">
          {menu.photos.map((p) => (
            <a key={p.url} href={p.url} target="_blank" rel="noopener noreferrer" aria-label="Открыть меню крупно" className="block">
              <Image
                src={p.url}
                alt="Меню бизнес-ланча на неделю"
                width={p.width}
                height={p.height}
                priority
                sizes="(min-width: 1024px) 560px, 90vw"
                className="mx-auto h-auto w-full max-w-[620px] rounded-[14px] shadow-[0_14px_40px_-24px_rgb(0_0_0/0.5)] transition-transform duration-300 hover:scale-[1.01] lg:max-h-[calc(100svh-124px-130px)] lg:w-auto"
              />
            </a>
          ))}
        </div>
      </div>
      <Foot lunch={lunch} phone={phone} />
    </div>
  );
}

function HeadPhoto({ lunch, vk = false }: { lunch: BusinessLunchData; vk?: boolean }) {
  return (
    <div
      className={`lunch-photo absolute right-0 -z-10 h-56 w-full sm:h-auto sm:w-[50%] ${vk ? "lunch-photo-vk inset-y-0 lg:top-auto lg:bottom-0 lg:h-[52%] lg:w-full" : "inset-y-0"}`}
      aria-hidden
    >
      <Image src={lunch.image?.url ?? DEFAULT_PHOTO} alt="" fill priority sizes="(min-width: 640px) 560px, 100vw" className="object-cover object-[50%_42%]" />
    </div>
  );
}

function HeadText({ lunch, day }: { lunch: BusinessLunchData; day?: string }) {
  return (
    <>
      <SheetEyebrow day={day} schedule={lunch.schedule} />
      <h1 className="lunch-board-title h-display mt-3 text-[2.8rem] tracking-[-0.01em] text-[var(--sheet-ink)] sm:text-[3.75rem]">{lunch.title}</h1>
      <p className="lunch-board-intro mt-2 max-w-sm text-[15px] leading-relaxed sm:text-base">{lunch.intro || DEFAULT_INTRO}</p>
    </>
  );
}

function Foot({ lunch, phone }: { lunch: BusinessLunchData; phone: string }) {
  return (
    <SheetFoot note={lunch.note}>
      <a
        href={`tel:${phone.replace(/[^\d+]/g, "")}`}
        className="lunch-sheet-btn btn h-12 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry sm:h-11 sm:px-6"
      >
        {phone}
      </a>
      <BookButton />
    </SheetFoot>
  );
}

function DayLabel({ day }: { day: DayChip }) {
  return (
    <>
      <span className="text-sm leading-tight font-semibold">{day.short}</span>
      {day.date && <span className="text-[11px] leading-tight tabular-nums opacity-70">{day.date}</span>}
    </>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { type CSSProperties, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { gubkinskyNow, LUNCH_DAYS, type LunchDayKey } from "@/lib/business-lunch";
import type { BusinessLunchData } from "@/lib/content";
import type { VkLunchMenu } from "@/lib/vk-posts";
import { LunchColumns, rise } from "./lunch-columns";

const SEEN_KEY = "moroshka:lunch-popup-seen";
export const DEFAULT_INTRO = "Обед, который задаёт ритм дню";
// Фото шапки, если в админке у бизнес-ланча своё не загружено: «Уха по-северному» — плитка «Кухня» на главной
export const DEFAULT_PHOTO = "/images/home/kitchen.webp";
// Длительность ухода окна — как у .lunch-dialog[data-state="closing"] в globals.css
const CLOSE_MS = 260;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Окно «Бизнес-ланч сегодня» при первом за день входе на сайт — светлая карточка (.lunch-sheet),
 * как и страница /business-lunch.
 * Один раз в день на браузер, только если на сегодня есть меню и ещё не прошло «Показывать окно до».
 * Адрес страницы читается из window, а не usePathname(): хук в layout ломал пререндер (см. README).
 *
 * vkMenu — меню недели картинкой из группы ВК: показывается вместо блюд из админки, по будням;
 * если его срок прошёл, окно не открывается — чтобы не показать устаревшее меню.
 *
 * Анимации — в globals.css (.lunch-dialog): data-state="open" — появление каскадом,
 * "closing" — уход; сам dialog.close() (и размонтирование) — только после него.
 */
export function LunchPopup({ lunch, vkMenu }: { lunch: BusinessLunchData; vkMenu: VkLunchMenu | null }) {
  const ref = useRef<HTMLDialogElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [day, setDay] = useState<LunchDayKey | null>(null);
  const [closing, setClosing] = useState(false);
  // Тени у краёв меню: есть ли ещё блюда выше / ниже видимой части
  const [fade, setFade] = useState({ top: false, bottom: false });

  useEffect(() => {
    if (!lunch.enabled || !lunch.popupEnabled) return;
    if (window.location.pathname.startsWith("/business-lunch")) return;
    const now = gubkinskyNow();
    if (vkMenu ? vkMenu.expired || now.day === "sat" || now.day === "sun" : !lunch.week[now.day].length) return;
    if (lunch.popupUntil && now.time >= lunch.popupUntil) return;
    try {
      if (localStorage.getItem(SEEN_KEY) === now.date) return;
    } catch {
      // Хранилище недоступно (приватный режим) — окно покажется, просто без запоминания
    }
    // Небольшая пауза, чтобы гость сначала увидел первый экран. «Показано сегодня» отмечаем только
    // в момент открытия: если гость ушёл со страницы раньше (или эффект перезапустился), окно не потеряется
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(SEEN_KEY, now.date);
      } catch {}
      setDay(now.day);
    }, 1200);
    return () => window.clearTimeout(t);
  }, [lunch, vkMenu]);

  const updateFade = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setFade({ top: el.scrollTop > 4, bottom: el.scrollTop + el.clientHeight < el.scrollHeight - 4 });
  }, []);

  useEffect(() => {
    const dialog = ref.current;
    if (!day || !dialog) return;
    if (!dialog.open) dialog.showModal();
    // Фокус при открытии — на заголовок, а не на крестик (его браузер выбрал бы первым):
    // диктор сразу читает название, а вокруг кнопки не загорается кольцо фокуса
    titleRef.current?.focus({ preventScroll: true });

    // Страница под окном не прокручивается; ширину полосы прокрутки возмещаем отступом, чтобы вёрстка не прыгала
    const html = document.documentElement;
    const prev = { overflow: html.style.overflow, paddingRight: html.style.paddingRight };
    const gap = window.innerWidth - html.clientWidth;
    html.style.overflow = "hidden";
    if (gap > 0) html.style.paddingRight = `${gap}px`;

    const raf = requestAnimationFrame(updateFade);
    window.addEventListener("resize", updateFade);
    return () => {
      html.style.overflow = prev.overflow;
      html.style.paddingRight = prev.paddingRight;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", updateFade);
    };
  }, [day, updateFade]);

  /** Плавное закрытие: сначала анимация ухода, потом dialog.close() → onClose размонтирует окно */
  const requestClose = useCallback(() => {
    const dialog = ref.current;
    if (!dialog?.open || dialog.dataset.state === "closing") return;
    if (reducedMotion()) return dialog.close();
    setClosing(true);
    window.setTimeout(() => dialog.close(), CLOSE_MS);
  }, []);

  if (!day) return null;
  const dayName = LUNCH_DAYS.find((d) => d.key === day)?.name;
  const photo = lunch.image?.url ?? DEFAULT_PHOTO;

  return (
    <dialog
      ref={ref}
      data-state={closing ? "closing" : "open"}
      onClose={() => {
        setDay(null);
        setClosing(false);
      }}
      // Esc: браузер закрыл бы окно мгновенно — перехватываем нажатие и закрываем с анимацией.
      // Только onCancel мало: без действий пользователя на странице Chrome не даёт отменить cancel
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        requestClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
      // Клик по затемнению вокруг окна закрывает его
      onClick={(e) => e.target === e.currentTarget && requestClose()}
      aria-labelledby="lunch-popup-title"
      aria-describedby="lunch-popup-intro"
      className="lunch-dialog lunch-sheet m-auto flex-col overflow-hidden rounded-[28px] p-0 open:flex"
    >
      {/* Шапка: текст слева, фото справа растворяется в кремовом фоне */}
      <header className="relative isolate shrink-0 overflow-hidden">
        <div className="lunch-photo absolute inset-y-0 right-0 -z-10 h-52 w-full sm:h-auto sm:w-[52%]" aria-hidden>
          <Image src={photo} alt="" fill sizes="(min-width: 640px) 520px, 100vw" className="object-cover object-[50%_42%]" />
        </div>

        <button
          type="button"
          onClick={requestClose}
          className="group/close absolute top-3.5 right-3.5 z-10 grid h-11 w-11 place-items-center rounded-full bg-white/90 text-[var(--sheet-ink)] shadow-[0_6px_20px_-8px_rgb(0_0_0/0.35)] transition-[background-color,transform] duration-200 hover:bg-white active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry sm:top-5 sm:right-5"
          aria-label="Закрыть"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            className="transition-transform duration-300 ease-out group-hover/close:rotate-90"
            aria-hidden
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>

        {/* На невысоком экране (ноутбук) шапка ниже — больше места меню */}
        <div className="max-w-[30rem] px-6 pt-48 pb-6 sm:px-11 sm:pt-11 sm:pb-9 [@media(min-width:640px)_and_(max-height:780px)]:pt-8 [@media(min-width:640px)_and_(max-height:780px)]:pb-6">
          <SheetEyebrow day={dayName} schedule={lunch.schedule} style={rise(90)} animate />
          <h2
            ref={titleRef}
            id="lunch-popup-title"
            tabIndex={-1}
            className="lunch-rise h-display mt-4 text-[2.6rem] tracking-[-0.01em] text-[var(--sheet-ink)] outline-none sm:text-[4.25rem] [@media(min-width:640px)_and_(max-height:780px)]:mt-3 [@media(min-width:640px)_and_(max-height:780px)]:text-[3.25rem]"
            style={rise(130)}
          >
            {lunch.title}
          </h2>
          <p id="lunch-popup-intro" className="lunch-rise mt-3 max-w-sm text-[15px] leading-relaxed sm:text-base" style={rise(180)}>
            {lunch.intro || DEFAULT_INTRO}
          </p>
          {/* Период из поста ВК: «Меню действует с 14.12 по 18.12» */}
          {vkMenu?.period && (
            <p className="lunch-rise mt-3 text-[15px] font-semibold text-[var(--sheet-ink)] sm:text-base" style={rise(220)}>
              {vkMenu.period}
            </p>
          )}
        </div>
      </header>

      {/* Меню: прокручивается только эта часть */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div className="mx-6 h-px bg-[var(--sheet-line)] sm:mx-11" aria-hidden />
        <div
          ref={scrollRef}
          onScroll={updateFade}
          tabIndex={0}
          aria-label={`Меню бизнес-ланча на ${dayName?.toLowerCase()}`}
          className="lunch-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-6 pb-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-berry/50 sm:px-11 sm:pt-8 sm:pb-6"
        >
          {vkMenu ? (
            vkMenu.photos.map((p) => (
              <Image
                key={p.url}
                src={p.url}
                alt="Меню бизнес-ланча на эту неделю"
                width={p.width}
                height={p.height}
                sizes="(min-width: 640px) 620px, 90vw"
                onLoad={updateFade}
                className="mx-auto mb-4 h-auto w-full max-w-[620px] rounded-[14px] shadow-[0_14px_40px_-24px_rgb(0_0_0/0.5)] last:mb-0"
              />
            ))
          ) : (
            <LunchColumns groups={lunch.week[day]} animate />
          )}
        </div>
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-x-0 top-px h-10 bg-gradient-to-b from-[var(--sheet-bg)] to-transparent transition-opacity duration-300 ${fade.top ? "opacity-100" : "opacity-0"}`}
        />
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[var(--sheet-bg)] to-transparent transition-opacity duration-300 ${fade.bottom ? "opacity-100" : "opacity-0"}`}
        />
      </div>

      <SheetFoot note={lunch.note} className="lunch-rise" style={rise(380)}>
        <Link
          href="/business-lunch"
          onClick={requestClose}
          className="lunch-sheet-btn btn h-12 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry sm:h-11 sm:px-6"
        >
          Меню на неделю
        </Link>
        <BookButton onClick={requestClose} />
      </SheetFoot>
    </dialog>
  );
}

/** Строка над заголовком: «—— ПЯТНИЦА · ПО БУДНЯМ С 12:00 ДО 15:00» */
export function SheetEyebrow({
  day,
  schedule,
  style,
  animate = false,
}: {
  day?: string;
  schedule: string;
  style?: CSSProperties;
  animate?: boolean;
}) {
  return (
    <p
      className={`${animate ? "lunch-rise " : ""}flex items-start gap-3 text-[11.5px] leading-[1.7] font-bold tracking-[0.2em] text-[var(--sheet-accent)] uppercase`}
      style={style}
    >
      <span className="mt-[0.85em] h-px w-7 shrink-0 bg-[var(--sheet-accent)]/70" aria-hidden />
      <span>
        {day && (
          <>
            {day}
            <span className="hidden opacity-60 sm:inline"> · </span>
          </>
        )}
        <span className={day ? "block sm:inline" : ""}>{schedule}</span>
      </span>
    </p>
  );
}

/** Полоса снизу: сноска слева, кнопки справа; за ними — гравюра морошки */
export function SheetFoot({
  note,
  children,
  className = "",
  style,
}: {
  note: string | null;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <footer
      className={`lunch-sheet-foot relative isolate shrink-0 overflow-hidden px-6 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-11 sm:py-5 ${className}`}
      style={style}
    >
      <Image
        src="/images/berries.webp"
        alt=""
        aria-hidden
        width={2000}
        height={262}
        className="lunch-sheet-foot-art pointer-events-none absolute inset-x-0 top-0 -z-10 h-full w-full object-cover object-top"
      />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:gap-3">
        {note && <p className="mr-auto hidden max-w-xs text-[13px] leading-snug text-[var(--sheet-text)]/80 lg:block">{note}</p>}
        {children}
      </div>
    </footer>
  );
}

export function BookButton({ onClick }: { onClick?: () => void }) {
  return (
    <Link
      href="/#booking"
      onClick={onClick}
      className="group/book btn btn-berry h-12 text-sm shadow-[0_10px_26px_-12px_rgb(176_82_28/0.55)] transition-[background-color,transform,box-shadow] duration-200 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sheet-ink)] sm:h-11 sm:px-7"
    >
      Забронировать стол
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="transition-transform duration-200 ease-out group-hover/book:translate-x-1"
        aria-hidden
      >
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
    </Link>
  );
}

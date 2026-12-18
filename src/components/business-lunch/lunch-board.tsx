"use client";

import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import { gubkinskyNow, LUNCH_DAYS, type LunchDayKey } from "@/lib/business-lunch";
import type { BusinessLunchData } from "@/lib/content";
import type { VkLunchMenu } from "@/lib/vk-posts";
import { LunchColumns } from "./lunch-columns";
import { BookButton, DEFAULT_INTRO, DEFAULT_PHOTO, SheetEyebrow, SheetFoot } from "./lunch-popup";

const noSubscribe = () => () => {};

/**
 * Страница /business-lunch — светлая карточка по референсу «Светлый модальный бизнес-ланч»,
 * как и окно на главной: шапка с фото, дни недели, меню дня в две колонки, внизу сноска и кнопки.
 * Страница кэшируется, поэтому «сегодня» выбирается уже в браузере, по времени Губкинского.
 * Если в ВК есть свежий пост #бизнесланч_морошка — вместо блюд из админки картинка меню и её период.
 */
export function LunchBoard({ lunch, vkMenu, phone }: { lunch: BusinessLunchData; vkMenu: VkLunchMenu | null; phone: string }) {
  const days = LUNCH_DAYS.filter((d) => lunch.week[d.key].length > 0);
  const today = useSyncExternalStore<LunchDayKey | null>(noSubscribe, () => gubkinskyNow().day, () => null);
  const [picked, setPicked] = useState<LunchDayKey | null>(null);
  const active = picked ?? (today && lunch.week[today].length ? today : (days[0]?.key ?? null));
  const activeName = LUNCH_DAYS.find((d) => d.key === active)?.name;
  const tel = phone.replace(/[^\d+]/g, "");

  return (
    <div className="lunch-sheet mx-auto max-w-[1100px] overflow-hidden rounded-[28px] shadow-[0_50px_120px_-40px_rgb(0_0_0/0.85)]">
      <header className="relative isolate overflow-hidden">
        <div className="lunch-photo absolute inset-y-0 right-0 -z-10 h-56 w-full sm:h-auto sm:w-[52%]" aria-hidden>
          <Image
            src={lunch.image?.url ?? DEFAULT_PHOTO}
            alt=""
            fill
            priority
            sizes="(min-width: 640px) 580px, 100vw"
            className="object-cover object-[50%_42%]"
          />
        </div>
        <div className="max-w-[32rem] px-6 pt-52 pb-7 sm:px-11 sm:pt-12 sm:pb-10">
          <SheetEyebrow day={vkMenu ? undefined : activeName} schedule={lunch.schedule} />
          <h1 className="h-display mt-4 text-[2.8rem] tracking-[-0.01em] text-[var(--sheet-ink)] sm:text-[4.25rem]">{lunch.title}</h1>
          <p className="mt-3 max-w-sm text-[15px] leading-relaxed sm:text-base">{lunch.intro || DEFAULT_INTRO}</p>
          {vkMenu?.period && <p className="mt-3 text-[15px] font-semibold text-[var(--sheet-ink)] sm:text-base">{vkMenu.period}</p>}
          {vkMenu?.expired && <p className="mt-2 text-[15px] text-[var(--sheet-accent)]">Новое меню появится в начале недели.</p>}

          {!vkMenu && active && days.length > 1 && (
            <div role="tablist" aria-label="День недели" className="mt-6 flex flex-wrap gap-2">
              {days.map((d) => (
                <button
                  key={d.key}
                  type="button"
                  role="tab"
                  aria-selected={d.key === active}
                  aria-label={`${d.name}${d.key === today ? ", сегодня" : ""}`}
                  onClick={() => setPicked(d.key)}
                  className="lunch-sheet-tab relative h-10 min-w-12 rounded-full bg-[var(--sheet-bg)]/80 px-4 text-sm font-semibold transition-[background-color,color,box-shadow] duration-200"
                >
                  {d.short}
                  {d.key === today && <span aria-hidden className="absolute top-1.5 right-2 h-1.5 w-1.5 rounded-full bg-[var(--sheet-accent)]" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      <div className="mx-6 h-px bg-[var(--sheet-line)] sm:mx-11" aria-hidden />
      <div className="px-6 pt-7 pb-8 sm:px-11 sm:pt-9 sm:pb-10">
        {vkMenu ? (
          <div className="grid gap-4">
            {vkMenu.photos.map((p) => (
              <a key={p.url} href={p.url} target="_blank" rel="noopener noreferrer" aria-label="Открыть меню крупно">
                <Image
                  src={p.url}
                  alt="Меню бизнес-ланча на неделю"
                  width={p.width}
                  height={p.height}
                  sizes="(min-width: 768px) 720px, 90vw"
                  className="mx-auto h-auto w-full max-w-[720px] rounded-[14px] shadow-[0_14px_40px_-24px_rgb(0_0_0/0.5)]"
                />
              </a>
            ))}
          </div>
        ) : active ? (
          <LunchColumns groups={lunch.week[active]} />
        ) : (
          <p className="text-center text-[var(--sheet-muted)]">Меню бизнес-ланча скоро появится.</p>
        )}
      </div>

      <SheetFoot note={lunch.note}>
        <a
          href={`tel:${tel}`}
          className="lunch-sheet-btn btn h-12 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry sm:h-11 sm:px-6"
        >
          {phone}
        </a>
        <BookButton />
      </SheetFoot>
    </div>
  );
}

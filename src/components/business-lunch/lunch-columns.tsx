import type { CSSProperties } from "react";
import type { LunchGroup } from "@/lib/business-lunch";
import { formatPrice } from "@/lib/format";

/** Задержка появления элемента в каскаде окна (--d для .lunch-rise в globals.css) */
export const rise = (ms: number) => ({ "--d": `${Math.min(ms, 380)}ms` }) as CSSProperties;

/**
 * Меню дня в светлой карточке (окно и страница /business-lunch): разделы с номером «01 САЛАТЫ»,
 * на широком экране — две колонки с тонкой линией между ними, раздел не разрывается.
 * Строка — название, выход, цена. animate — каскадное появление (только в окне).
 */
export function LunchColumns({ groups, animate = false }: { groups: LunchGroup[]; animate?: boolean }) {
  let order = 0;
  const cls = animate ? "lunch-rise " : "";
  return (
    <div className="md:columns-2 md:gap-16 md:[column-rule:1px_solid_var(--sheet-line)]">
      {groups.map((g, gi) => {
        const groupDelay = 210 + gi * 35;
        return (
          <section key={gi} className="break-inside-avoid pb-8 last:pb-0">
            {g.title && (
              <h3 className={`${cls}mb-2 flex items-baseline gap-3`} style={animate ? rise(groupDelay) : undefined}>
                <span className="font-display text-[14px] font-semibold text-[var(--sheet-accent)] tabular-nums">
                  {String(gi + 1).padStart(2, "0")}
                </span>
                <span className="text-[12px] font-bold tracking-[0.2em] text-[var(--sheet-ink)] uppercase">{g.title}</span>
              </h3>
            )}
            <ul>
              {g.items.map((item, ii) => (
                <li
                  key={ii}
                  className={`${cls}grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-5 border-b border-[var(--sheet-line)] py-3 last:border-0`}
                  style={animate ? rise(groupDelay + 25 + ++order * 12) : undefined}
                >
                  <span className="text-[15.5px] leading-snug text-pretty text-[var(--sheet-text)]">{item.name}</span>
                  <span className="flex items-baseline gap-3 whitespace-nowrap tabular-nums">
                    {item.weight && <span className="text-[13px] text-[var(--sheet-muted)]">{item.weight}</span>}
                    <span className="min-w-[4.5rem] text-right text-[17px] font-bold text-[var(--sheet-ink)]">
                      {formatPrice(item.price)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

import Image from "next/image";
import type { ReactNode } from "react";
import type { VkLunchMenu } from "@/lib/vk-posts";

/**
 * Меню бизнес-ланча картинкой из группы ВК (#бизнесланч_морошка): ресторан публикует его раз в неделю.
 * Картинка — целиком, без обрезки: на ней названия и цены. Рядом — срок действия и кнопки.
 */
export function LunchPhotoMenu({ menu, head, note, actions }: { menu: VkLunchMenu; head: ReactNode; note: string | null; actions: ReactNode }) {
  return (
    <div className="container-site">
      {head}
      <div className="lunch-card mt-6 grid gap-8 rounded-[24px] p-4 sm:p-8 lg:mt-7 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center lg:gap-14 lg:p-10">
        <div className="grid gap-4">
          {menu.photos.map((p) => (
            <a key={p.url} href={p.url} target="_blank" rel="noopener noreferrer" aria-label="Открыть меню крупно">
              <Image
                src={p.url}
                alt="Меню бизнес-ланча на неделю"
                width={p.width}
                height={p.height}
                priority
                sizes="(min-width: 1024px) 620px, 92vw"
                className="mx-auto h-auto w-full max-w-[620px] rounded-[14px] lg:max-h-[calc(100svh-290px)] lg:min-h-[560px] lg:w-auto"
              />
            </a>
          ))}
        </div>
        <div>
          <h2 className="h-display text-3xl lg:text-4xl">Меню недели</h2>
          {menu.period && <p className="mt-4 text-[17px] text-snow/85">{menu.period}</p>}
          {menu.expired && <p className="mt-2 text-[15px] text-berry">Новое меню появится в начале недели.</p>}
          {note && <p className="mt-4 max-w-md text-[15px] leading-relaxed text-lichen">{note}</p>}
          <div className="mt-7">{actions}</div>
        </div>
      </div>
    </div>
  );
}

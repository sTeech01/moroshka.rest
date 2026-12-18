"use client";

import Image from "next/image";
import type { Img } from "@/lib/content";
import { useLightbox } from "./photo-lightbox";

/**
 * Фото рекорда коллажем (блок рекорда на «О ресторане»): первое фото крупно, второе — поменьше,
 * в тёмно-зелёной рамке, заходит на левый нижний угол первого. По клику — просмотр во весь экран.
 * Кадрирование: у портрета (1-е) — выше, чтобы не срезать лицо; у диплома (2-е) — по центру.
 */
export function RecordCollage({ images }: { images: Img[] }) {
  const { open, dialog } = useLightbox(images);
  const [main, second] = images;
  if (!main) return null;
  return (
    <div className="relative pb-10 pl-10 sm:pb-12 sm:pl-24 lg:pb-0 lg:pl-0">
      <button
        type="button"
        onClick={() => open(0)}
        aria-label={`Открыть фото: ${main.alt}`}
        className="record-collage-main group relative block aspect-[3/4] w-full cursor-zoom-in overflow-hidden rounded-[26px] shadow-[0_40px_80px_-40px_rgb(0_0_0/0.9)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-berry lg:ml-auto lg:w-[92%]"
      >
        <Image
          src={main.url}
          alt={main.alt}
          fill
          sizes="(min-width: 1024px) 440px, 90vw"
          className="object-cover object-[50%_22%] transition-transform duration-700 ease-(--ease-soft) group-hover:scale-[1.03]"
        />
      </button>
      {second && (
        <button
          type="button"
          onClick={() => open(1)}
          aria-label={`Открыть фото: ${second.alt}`}
          className="record-collage-small group absolute bottom-0 left-0 block aspect-[4/5] w-[44%] cursor-zoom-in overflow-hidden rounded-[20px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-berry sm:w-[40%] lg:bottom-[-6%] lg:w-[42%]"
        >
          <Image
            src={second.url}
            alt={second.alt}
            fill
            sizes="(min-width: 1024px) 220px, 45vw"
            className="rounded-[14px] object-cover transition-transform duration-700 ease-(--ease-soft) group-hover:scale-[1.04]"
          />
        </button>
      )}
      {dialog}
    </div>
  );
}

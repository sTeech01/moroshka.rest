import Image from "next/image";
import Link from "next/link";
import type { PageSection, RichTextData } from "@/lib/content";
import { CmsContent } from "./cms-content";
import { RecordCollage } from "./record-collage";

/** Секции страницы из CMS (Страницы → Секции): «Текст + фото» и «Событие с цифрами» */
export function PageSections({ sections }: { sections: PageSection[] }) {
  if (sections.length === 0) return null;
  return (
    <div className="space-y-14 lg:space-y-20">
      {sections.map((s) => (s.kind === "textImage" ? <TextImage key={s.id} section={s} /> : <Highlight key={s.id} section={s} />))}
    </div>
  );
}

function TextImage({ section }: { section: Extract<PageSection, { kind: "textImage" }> }) {
  const imageLeft = section.imagePosition === "left";
  return (
    <section className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <div className={imageLeft ? "lg:order-2" : ""}>
        <CmsContent data={section.content} />
      </div>
      {section.image && (
        <div className={`relative aspect-[4/5] overflow-hidden shadow-(--shadow-soft) ${imageLeft ? "shape-leaf-alt lg:order-1" : "shape-leaf"}`}>
          <Image src={section.image.url} alt={section.image.alt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
        </div>
      )}
    </section>
  );
}

/**
 * Официальный логотип Книги рекордов России (с их сайта, векторный оригинал → WebP, 720×347).
 * width/height — размер показа (до 64 px в высоту), а не исходника: по ним Next выбирает, какой ширины
 * картинку отдать, — иначе для значка высотой 36 px грузилась копия шириной 1920
 */
export const RECORD_LOGO = { src: "/images/about/kniga-rekordov-rossii.webp", alt: "Книга рекордов России", width: 150, height: 72 };

/** Секция «Событие с цифрами» — на «О ресторане» (рекорд — RecordFeature, он же на главной) */
export function Highlight({ section }: { section: Extract<PageSection, { kind: "highlight" }> }) {
  // Секция о рекорде (ссылка на Книгу рекордов России) — отдельная вёрстка RecordFeature
  const isRecord = section.link?.url.includes("knigarekordovrossii.ru") ?? false;
  if (isRecord) return <RecordFeature section={section} />;
  return (
    <section className="surface-moss rounded-panel p-6 shadow-(--shadow-soft) sm:p-10 lg:p-14">
      <div className="text-center">

        {section.eyebrow && <p className="eyebrow text-berry">{section.eyebrow}</p>}
        <h2 className="h-display mx-auto mt-4 max-w-3xl text-4xl lg:text-5xl">{section.title}</h2>
      </div>

      {section.stats.length > 0 && (
        <dl className="mx-auto mt-10 grid max-w-4xl gap-3 sm:grid-flow-col sm:auto-cols-fr">
          {section.stats.map((st) => (
            // Снизу — тонкая оранжевая линия (не обводка): прямая, с отступом от скруглённых углов
            <div
              key={st.value}
              className="relative rounded-card bg-night/35 px-4 py-4 text-center after:absolute after:inset-x-6 after:bottom-0 after:h-px after:bg-berry/70 sm:py-6"
            >
              <dt className="sr-only">{st.label ?? st.value}</dt>
              <dd>
                <span className="h-display block text-4xl text-berry lg:text-5xl">{st.value}</span>
                {st.label && <span className="mt-2 block text-sm text-muted">{st.label}</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <div className={`mt-10 grid gap-10 ${section.images.length ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14" : ""}`}>
        <div>
          {section.content && <CmsContent data={section.content} />}
          {section.link && (
            <a href={section.link.url} target="_blank" rel="noopener noreferrer" className="btn btn-line btn-sm mt-8">
              {section.link.label} ↗
            </a>
          )}
        </div>
        {section.images.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            {section.images.map((img) => (
              <div key={img.url} className="relative aspect-[3/4] overflow-hidden rounded-card">
                <Image src={img.url} alt={img.alt} fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

type RichNode = { type?: string; children?: unknown[] };
/** Часть текста из админки: те же настройки редактора, но только выбранные абзацы */
function pickNodes(data: RichTextData, nodes: unknown[]): RichTextData | null {
  if (nodes.length === 0) return null;
  return { ...data, root: { ...data.root, children: nodes } } as RichTextData;
}

/**
 * Блок рекорда на «О ресторане» — по референсу заказчика: слева логотип Книги рекордов | подпись,
 * крупный заголовок антиквой, вводный абзац, цифры между золотыми линиями, ещё абзац и кнопка;
 * справа коллаж из фото (по клику — крупно). Фон — «Фон для предложения №1», гравюра морошки слева внизу.
 * Текст из админки делится по абзацам: 2-й — вводный, 3-й — под цифрами, остальные — в «Подробнее о рекорде».
 * Если абзацев меньше трёх — вводный 1-й, под цифрами 2-й.
 * bare — на главной (в сцене): без карточки, прямо на фоне сцены, и без раскрывающегося текста —
 * блок должен помещаться в экран; вместо «Подробнее» — ссылка на «О ресторане».
 */
export function RecordFeature({ section, bare = false }: { section: Extract<PageSection, { kind: "highlight" }>; bare?: boolean }) {
  const nodes = ((section.content?.root as RichNode | undefined)?.children ?? []) as unknown[];
  const [leadAt, afterAt] = nodes.length >= 3 ? [1, 2] : [0, 1];
  const lead = section.content && pickNodes(section.content, nodes.slice(leadAt, leadAt + 1));
  const after = section.content && pickNodes(section.content, nodes.slice(afterAt, afterAt + 1));
  const rest = section.content && pickNodes(section.content, nodes.filter((_, i) => i !== leadAt && i !== afterAt));
  // В полосе — только цифры (как на референсе); слово вроде «Бесплатно» повторяет абзац под цифрами
  const stats = section.stats.filter((st) => /\d/.test(st.value));

  return (
    <section
      data-bg
      aria-label={section.title}
      className={bare ? "record-hero record-hero-bare py-4" : "record-hero rounded-panel px-6 py-10 sm:px-10 sm:py-12 lg:px-14 lg:py-14"}
    >
      <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:gap-10">
        <div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <span className="record-logo inline-block rounded-[12px] bg-[#f4ecdf] px-3.5 py-2 shadow-[0_10px_30px_-14px_rgb(0_0_0/0.6)]">
              <Image src={RECORD_LOGO.src} alt={RECORD_LOGO.alt} width={RECORD_LOGO.width} height={RECORD_LOGO.height} className="h-11 w-auto lg:h-12" />
            </span>
            {section.eyebrow && (
              <p className="flex items-center gap-5 text-[11.5px] font-medium tracking-[0.2em] text-balance text-berry uppercase sm:text-[13px] sm:tracking-[0.28em]">
                <span aria-hidden className="hidden h-7 w-px shrink-0 bg-berry/70 sm:block" />
                {section.eyebrow}
              </p>
            )}
          </div>

          <h2 className="mt-7 font-serif text-[2.5rem] leading-[1.04] font-medium tracking-[-0.01em] text-snow sm:text-[3.2rem] lg:text-[2.9rem] xl:text-[3.4rem]">
            {/* Тире не отрывается от «Морошки» переносом */}
            {section.title.replace(" — ", " — ")}
          </h2>
          {lead && (
            <div className="mt-6 max-w-xl [&_.prose-moroshka]:text-[17px] [&_.prose-moroshka]:leading-[1.55] [&_.prose-moroshka]:text-snow/90 sm:[&_.prose-moroshka]:text-[19px]">
              <CmsContent data={lead} />
            </div>
          )}

          {stats.length > 0 && (
            <dl
              className="record-stats mt-8 grid max-w-xl border-y border-berry/45 py-6 sm:py-7"
              style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
            >
              {stats.map((st, i) => (
                <div key={st.value} className={`px-2 text-center ${i > 0 ? "border-l border-berry/45" : ""}`}>
                  <dt className="sr-only">{st.label ?? st.value}</dt>
                  <dd>
                    <span className="block font-serif text-[2.4rem] leading-none font-medium whitespace-nowrap text-berry lining-nums sm:text-[3.2rem] xl:text-[3.6rem]">
                      {st.value}
                    </span>
                    {st.label && <span className="mt-2.5 block text-[13px] leading-snug text-snow/80 sm:text-[15px]">{st.label}</span>}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {after && (
            <div className="record-after mt-6 max-w-xl [&_.prose-moroshka]:text-[16px] [&_.prose-moroshka]:leading-[1.55] [&_.prose-moroshka]:text-snow/85 sm:[&_.prose-moroshka]:text-[17px]">
              <CmsContent data={after} />
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            {section.link && (
              <a href={section.link.url} target="_blank" rel="noopener noreferrer" className="btn btn-berry h-auto min-h-12 py-3 text-center">
                {section.link.label} <span aria-hidden>↗</span>
              </a>
            )}
          </div>
          {bare ? (
            <Link
              href="/about"
              className="mt-6 inline-flex items-center gap-2 text-[15px] text-snow/75 underline decoration-berry/50 underline-offset-[6px] transition-colors hover:text-snow"
            >
              Подробнее о рекорде <span aria-hidden className="text-berry">→</span>
            </Link>
          ) : rest && (
            <details className="record-more group mt-6 max-w-xl">
              <summary className="inline-flex cursor-pointer list-none items-center gap-2 text-[15px] text-snow/75 underline decoration-berry/50 underline-offset-[6px] transition-colors hover:text-snow [&::-webkit-details-marker]:hidden">
                Подробнее о рекорде
                <span aria-hidden className="text-berry transition-transform duration-300 group-open:rotate-180">↓</span>
              </summary>
              <div className="mt-4 [&_.prose-moroshka]:text-[16px] [&_.prose-moroshka]:text-snow/85">
                <CmsContent data={rest} />
              </div>
            </details>
          )}
        </div>

        {section.images.length > 0 && <RecordCollage images={section.images} />}
      </div>
    </section>
  );
}
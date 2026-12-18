import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LunchBoard } from "@/components/business-lunch/lunch-board";
import { getBusinessLunch, getSettings } from "@/lib/content";
import { getVkLunchMenu } from "@/lib/vk-posts";

export async function generateMetadata(): Promise<Metadata> {
  const lunch = await getBusinessLunch();
  return {
    title: lunch.title,
    description: `${lunch.title} в ресторане «Морошка», Губкинский: ${lunch.schedule.toLowerCase()}.`,
    alternates: { canonical: "/business-lunch" },
  };
}

/**
 * Бизнес-ланч: на размытом фоне «Лесная уха с морошкой» — светлая карточка, как окно на главной
 * (components/business-lunch/lunch-board.tsx). Шапка сайта над фоном прозрачная, пока страница не прокручена.
 * Если в группе ВК есть свежий пост #бизнесланч_морошка, вместо меню из админки — картинка меню из него.
 */
export default async function BusinessLunchPage() {
  const [lunch, settings] = await Promise.all([getBusinessLunch(), getSettings()]);
  if (!lunch.enabled) notFound();
  const vkMenu = await getVkLunchMenu(settings.vk);

  return (
    <div data-hero-overlay className="lunch-page -mt-16 pt-24 pb-16 sm:pt-28 lg:-mt-[76px] lg:min-h-svh lg:pt-[100px] lg:pb-6">
      <div className="container-site">
        <LunchBoard lunch={lunch} vkMenu={vkMenu} phone={settings.phone} />
      </div>
    </div>
  );
}

import Link from "next/link";
import { Logo } from "@/components/logo";
import { features, getNavigation } from "@/config/site";
import { getDelivery, getSettings } from "@/lib/content";
import { CartButton } from "./cart-button";
import { HeaderShell } from "./header-shell";
import { MobileNav } from "./mobile-nav";
import { ThemeToggle } from "./theme-toggle";

/** Шапка тёмная на всех страницах; на главной до прокрутки — прозрачная поверх фото (HeaderShell) */
export async function SiteHeader() {
  const [settings, delivery] = await Promise.all([getSettings(), getDelivery()]);
  const tel = settings.phone.replace(/[^\d+]/g, "");
  const navigation = getNavigation();
  const ordering = features.onlineOrders && (delivery.enabled || delivery.pickupEnabled);

  return (
    <HeaderShell>
      {/* На телефоне отступы и логотип меньше: с номером телефона шапка иначе шире экрана 360–390 px.
          На компьютере шапка — плавающая панель шириной с контент, нижние углы скруглены (по референсу) */}
      <div className="header-bar relative isolate flex h-16 items-center gap-4 px-4 sm:gap-10 sm:px-8 lg:mx-auto lg:gap-8 lg:px-7 xl:gap-10 xl:px-10 lg:h-[76px] lg:w-[calc(100%-4rem)] lg:max-w-[76rem] lg:rounded-b-[26px]">
        <Link href="/" aria-label="На главную" className="shrink-0">
          <Logo width={136} priority className="w-24 min-[400px]:w-28 sm:w-[136px]" />
        </Link>

        <nav className="hidden items-center gap-5 text-sm whitespace-nowrap lg:flex xl:gap-7">
          {navigation.map((item) => (
            <Link key={item.href} href={item.href} className="hover:text-berry">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 min-[400px]:gap-3">
          {/* Номер виден сразу на всех экранах (просьба заказчика): нажал — позвонил */}
          <a
            href={`tel:${tel}`}
            aria-label={`Позвонить: ${settings.phone}`}
            className="flex items-center gap-2 text-[13px] whitespace-nowrap hover:text-berry sm:text-sm"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="hidden shrink-0 text-berry sm:block" aria-hidden>
              <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
            </svg>
            {settings.phone}
          </a>
          <Link href="/#booking" className="btn btn-berry btn-sm hidden whitespace-nowrap xl:inline-flex">
            Забронировать стол
          </Link>
          {ordering && <CartButton />}
          {/* На телефоне переключатель — в меню: в шапке рядом с телефоном и корзиной ему тесно */}
          <ThemeToggle className="hidden sm:grid" />
          <MobileNav phone={settings.phone} items={navigation} />
        </div>
      </div>
    </HeaderShell>
  );
}

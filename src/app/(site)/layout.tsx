import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Jost } from "next/font/google";
import { LunchPopup } from "@/components/business-lunch/lunch-popup";
import { CartHydrator } from "@/components/cart/cart-hydrator";
import { DeliveryProvider } from "@/components/delivery-context";
import { FloatingCart } from "@/components/layout/cart-button";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { ThemeScript } from "@/components/layout/theme-toggle";
import { LazyBackgrounds } from "@/components/lazy-backgrounds";
import { RestaurantJsonLd } from "@/components/restaurant-json-ld";
import { features, siteConfig } from "@/config/site";
import { getBusinessLunch, getDelivery, getSettings } from "@/lib/content";
import { getVkLunchMenu } from "@/lib/vk-posts";
import "./globals.css";

// Шрифт всего сайта — Jost: свободная геометрическая гарнитура по мотивам Futura (Futura PT — в референсе
// заказчика; она платная и в Google Fonts её нет). Переменная — все начертания от 100 до 900 одним файлом
const jost = Jost({
  variable: "--font-jost",
  subsets: ["latin", "cyrillic"],
});
// Антиква для торжественных заголовков (блок рекорда на «О ресторане»). Без предзагрузки —
// файл шрифта грузится только на страницах, где он используется
const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin", "cyrillic"],
  weight: ["500"],
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: "Ресторан «Морошка» в Губкинском — северная кухня и доставка",
    template: "%s — ресторан «Морошка»",
  },
  description:
    "Ресторан «Морошка» в Губкинском: авторская северная кухня, VIP-зал, банкеты и доставка еды по городу.",
  openGraph: { type: "website", locale: siteConfig.locale, siteName: "Ресторан «Морошка»", images: ["/images/home/hero.webp"] },
  // Демо на Vercel — не индексировать (см. robots.ts)
  ...(process.env.VERCEL ? { robots: { index: false, follow: false } } : {}),
};

export const viewport: Viewport = {
  themeColor: "#0e1714",
};

// Корневой layout сайта. У админки Payload свой — в app/(payload)
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [delivery, lunch, settings] = await Promise.all([getDelivery(), getBusinessLunch(), getSettings()]);
  const vkMenu = await getVkLunchMenu(settings.vk);

  return (
    // suppressHydrationWarning: атрибуты data-lazy-bg и data-theme ставят скрипты LazyBackgrounds и ThemeScript до гидратации
    <html lang="ru" className={`${jost.variable} ${cormorant.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col font-sans">
        <ThemeScript />
        <LazyBackgrounds />
        <DeliveryProvider value={delivery}>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
          {features.onlineOrders && <FloatingCart />}
        </DeliveryProvider>
        {features.onlineOrders && <CartHydrator />}
        <LunchPopup lunch={lunch} vkMenu={vkMenu} />
        <RestaurantJsonLd />
      </body>
    </html>
  );
}

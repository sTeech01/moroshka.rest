"use client";

import { useSyncExternalStore } from "react";

/**
 * Светлая / тёмная тема сайта. По умолчанию тёмная; выбор гостя хранится в localStorage.
 * Тема — атрибут data-theme="light" у <html>: его ставит ThemeScript до отрисовки страницы
 * (без мигания тёмной темой), а кнопка переключает. Цвета — переменными в globals.css.
 */
const KEY = "moroshka-theme";
const EVENT = "moroshka-theme";
// Цвет панели браузера на телефоне — под тему
const BAR = { dark: "#0e1714", light: "#f3ece0" };

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};
const isLight = () => document.documentElement.dataset.theme === "light";

const script = `(function(){try{if(localStorage.getItem("${KEY}")==="light"){document.documentElement.setAttribute("data-theme","light");var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content","${BAR.light}");}}catch(e){}})();`;

/** Ставится первым в <body>: применяет сохранённую тему до разбора остальной страницы */
export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  // На сервере тема неизвестна — считаем тёмной; после гидратации кнопка покажет сохранённую
  const light = useSyncExternalStore(subscribe, isLight, () => false);

  const toggle = () => {
    const next = light ? "dark" : "light";
    if (next === "light") document.documentElement.setAttribute("data-theme", "light");
    else document.documentElement.removeAttribute("data-theme");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BAR[next]);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // приватный режим — тема просто не запомнится
    }
    window.dispatchEvent(new Event(EVENT));
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={light ? "Включить тёмную тему" : "Включить светлую тему"}
      title={light ? "Тёмная тема" : "Светлая тема"}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full bg-snow/[0.06] ring-1 ring-snow/20 ring-inset transition-colors duration-300 hover:text-berry hover:ring-berry/60 ${className}`}
    >
      {light ? (
        // Луна — вернуться в тёмную
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
        </svg>
      ) : (
        // Солнце — включить светлую
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
        </svg>
      )}
    </button>
  );
}

"use client";
import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

export type Theme = "system" | "light" | "dark";
const KEY = "allkuba-theme";
const order: Theme[] = ["system", "light", "dark"];
const names: Record<Theme, string> = {
  system: "Automático",
  light: "Claro",
  dark: "Oscuro",
};
const icons = { system: Monitor, light: Sun, dark: Moon };

/** Aplica el tema al documento; "system" deja que decida el navegador. */
function apply(theme: Theme) {
  const root = document.documentElement;
  if (theme === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", theme);
}

/** Alterna entre automático, claro y oscuro y recuerda la elección en este navegador. */
export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const [theme, setTheme] = useState<Theme>("system");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === "light" || saved === "dark") setTheme(saved);
    } catch {}
  }, []);
  const next = order[(order.indexOf(theme) + 1) % order.length];
  const Icon = icons[theme];
  return (
    <button
      type="button"
      className="theme-toggle"
      data-compact={compact || undefined}
      aria-label={`Tema: ${names[theme]}. Cambiar a ${names[next].toLowerCase()}`}
      title={`Tema: ${names[theme]}`}
      onClick={() => {
        setTheme(next);
        apply(next);
        try {
          if (next === "system") localStorage.removeItem(KEY);
          else localStorage.setItem(KEY, next);
        } catch {}
      }}
    >
      <Icon size={17} aria-hidden />
      {!compact && <span>{names[theme]}</span>}
    </button>
  );
}

/** Se ejecuta antes de pintar para evitar el parpadeo del tema equivocado. */
export const themeScript = `try{var t=localStorage.getItem("${KEY}");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`;

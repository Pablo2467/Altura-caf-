import { create } from "zustand";

type Theme = "light" | "dark" | "system";

const key = "kodelia-theme";

const media = window.matchMedia("(prefers-color-scheme: dark)");

function readTheme(): Theme {
  try {
    const saved = localStorage.getItem(key);

    if (saved === "light" || saved === "dark" || saved === "system") {
      return saved;
    }
  } catch {
    return "system";
  }

  return "system";
}

function apply(theme: Theme) {
  const resolved =
    theme === "system" ? (media.matches ? "dark" : "light") : theme;

  document.documentElement.dataset.theme = resolved;

  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", resolved === "dark" ? "#111311" : "#f7f6f2");
}

export const useThemeStore = create<{
  theme: Theme;
  setTheme: (theme: Theme) => void;
}>((set) => ({
  theme: readTheme(),

  setTheme: (theme) => {
    try {
      localStorage.setItem(key, theme);
    } catch {
      console.warn(
        "[Kodelia Gastro] No se pudo guardar la preferencia del tema.",
      );
    }

    apply(theme);

    set({ theme });
  },
}));

export function initializeTheme() {
  apply(useThemeStore.getState().theme);

  media.addEventListener("change", () => {
    apply(useThemeStore.getState().theme);
  });
}

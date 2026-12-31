export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "dsa_theme_preference";
export const DEFAULT_THEME_PREFERENCE: ThemePreference = "system";

export function normalizeThemePreference(value: unknown): ThemePreference {
  if (value === "light" || value === "dark" || value === "system") {
    return value;
  }
  return DEFAULT_THEME_PREFERENCE;
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean
): ResolvedTheme {
  if (preference === "light") return "light";
  if (preference === "dark") return "dark";
  return systemPrefersDark ? "dark" : "light";
}

export function readStoredThemePreference(
  storage?: Pick<Storage, "getItem"> | null
): ThemePreference {
  try {
    const store = storage ?? (typeof window !== "undefined" ? window.localStorage : null);
    if (!store) return DEFAULT_THEME_PREFERENCE;
    return normalizeThemePreference(store.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME_PREFERENCE;
  }
}

export function writeStoredThemePreference(
  preference: ThemePreference,
  storage?: Pick<Storage, "setItem"> | null
): void {
  try {
    const store = storage ?? (typeof window !== "undefined" ? window.localStorage : null);
    if (!store) return;
    store.setItem(THEME_STORAGE_KEY, normalizeThemePreference(preference));
  } catch {
    // Ignore storage errors in sandboxed environments
  }
}

export function getSystemPrefersDark(
  matchMediaFn?: ((query: string) => { matches: boolean }) | null
): boolean {
  try {
    const mm =
      matchMediaFn ??
      (typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia.bind(window)
        : null);
    if (!mm) return false;
    return Boolean(mm("(prefers-color-scheme: dark)").matches);
  } catch {
    return false;
  }
}

export function applyThemeToDocument(
  resolvedTheme: ResolvedTheme,
  preference: ThemePreference,
  root?: HTMLElement | null
): void {
  const el = root ?? (typeof document !== "undefined" ? document.documentElement : null);
  if (!el) return;
  el.dataset.theme = resolvedTheme;
  el.dataset.themePreference = preference;
  el.style.colorScheme = resolvedTheme;
}

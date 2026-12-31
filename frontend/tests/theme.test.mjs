import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_THEME_PREFERENCE,
  THEME_STORAGE_KEY,
  applyThemeToDocument,
  getSystemPrefersDark,
  normalizeThemePreference,
  readStoredThemePreference,
  resolveTheme,
  writeStoredThemePreference,
} from "../src/theme.ts";

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
  };
}

test("normalizeThemePreference accepts valid values and falls back to system", () => {
  assert.equal(normalizeThemePreference("light"), "light");
  assert.equal(normalizeThemePreference("dark"), "dark");
  assert.equal(normalizeThemePreference("system"), "system");
  assert.equal(normalizeThemePreference("invalid"), DEFAULT_THEME_PREFERENCE);
  assert.equal(normalizeThemePreference(null), DEFAULT_THEME_PREFERENCE);
  assert.equal(normalizeThemePreference(undefined), DEFAULT_THEME_PREFERENCE);
});

test("resolveTheme maps preference and system appearance accurately", () => {
  assert.equal(resolveTheme("light", true), "light");
  assert.equal(resolveTheme("light", false), "light");
  assert.equal(resolveTheme("dark", false), "dark");
  assert.equal(resolveTheme("dark", true), "dark");
  assert.equal(resolveTheme("system", true), "dark");
  assert.equal(resolveTheme("system", false), "light");
});

test("theme preference persists and restores via local storage", () => {
  const storage = createMemoryStorage();
  assert.equal(readStoredThemePreference(storage), "system");

  writeStoredThemePreference("dark", storage);
  assert.equal(storage.getItem(THEME_STORAGE_KEY), "dark");
  assert.equal(readStoredThemePreference(storage), "dark");

  writeStoredThemePreference("light", storage);
  assert.equal(readStoredThemePreference(storage), "light");

  // Corrupted value gracefully falls back to system
  storage.setItem(THEME_STORAGE_KEY, "sepia");
  assert.equal(readStoredThemePreference(storage), "system");
});

test("getSystemPrefersDark reads matchMedia safely", () => {
  assert.equal(
    getSystemPrefersDark((q) => ({ matches: q === "(prefers-color-scheme: dark)" })),
    true
  );
  assert.equal(getSystemPrefersDark(() => ({ matches: false })), false);
  assert.equal(getSystemPrefersDark(null), false);
});

test("applyThemeToDocument sets dataset attributes and colorScheme", () => {
  const root = { dataset: {}, style: {} };
  applyThemeToDocument("dark", "system", root);
  assert.equal(root.dataset.theme, "dark");
  assert.equal(root.dataset.themePreference, "system");
  assert.equal(root.style.colorScheme, "dark");

  applyThemeToDocument("light", "light", root);
  assert.equal(root.dataset.theme, "light");
  assert.equal(root.dataset.themePreference, "light");
  assert.equal(root.style.colorScheme, "light");
});

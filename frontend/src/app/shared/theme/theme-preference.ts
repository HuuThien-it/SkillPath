export type ThemePreference = 'light' | 'dark' | 'system';
export type EffectiveTheme = 'light' | 'dark';
export const THEME_STORAGE_KEY = 'skillpath.theme.preference';
export const DEFAULT_THEME: ThemePreference = 'light';

export function normalizeTheme(value: unknown): ThemePreference {
  return value === 'dark' || value === 'system' || value === 'light' ? value : DEFAULT_THEME;
}
export function resolveTheme(preference: ThemePreference, systemDark: boolean): EffectiveTheme {
  return preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;
}
export function readTheme(storage: Pick<Storage, 'getItem'> | null): ThemePreference {
  try { return normalizeTheme(storage?.getItem(THEME_STORAGE_KEY)); }
  catch { return DEFAULT_THEME; }
}
export function persistTheme(storage: Pick<Storage, 'setItem'> | null, preference: ThemePreference): boolean {
  try {
    if (!storage) return false;
    storage.setItem(THEME_STORAGE_KEY, preference);
    return true;
  } catch { return false; }
}

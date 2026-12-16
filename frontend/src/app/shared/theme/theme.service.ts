import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { THEME_STORAGE_KEY, ThemePreference, normalizeTheme, persistTheme, readTheme, resolveTheme } from './theme-preference';

@Injectable({providedIn: 'root'})
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly destroy = inject(DestroyRef);
  private readonly view = this.document.defaultView;
  private readonly media = this.view?.matchMedia('(prefers-color-scheme: dark)');
  private readonly choice = signal(readTheme(this.storage()));
  private readonly systemDark = signal(this.media?.matches ?? false);
  readonly preference = this.choice.asReadonly();
  readonly effective = computed(() => resolveTheme(this.choice(), this.systemDark()));

  constructor() {
    this.apply();
    const onSystem = (event: MediaQueryListEvent) => { this.systemDark.set(event.matches); this.apply(); };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
      if (event.storageArea && event.storageArea !== this.storage()) return;
      this.choice.set(readTheme(this.storage()));
      this.apply();
    };
    this.media?.addEventListener('change', onSystem);
    this.view?.addEventListener('storage', onStorage);
    this.destroy.onDestroy(() => {
      this.media?.removeEventListener('change', onSystem);
      this.view?.removeEventListener('storage', onStorage);
    });
  }
  setPreference(value: ThemePreference): void {
    const choice = normalizeTheme(value);
    this.choice.set(choice);
    persistTheme(this.storage(), choice);
    this.apply();
  }
  private storage(): Storage | null {
    try { return this.view?.localStorage ?? null; }
    catch { return null; }
  }
  private apply(): void {
    const theme = this.effective();
    this.document.documentElement.dataset['spTheme'] = theme;
    this.document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#181321' : '#f8f6fd');
  }
}

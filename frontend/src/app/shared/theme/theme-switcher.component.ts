import { Component, inject } from '@angular/core';
import { ThemeService } from './theme.service';

@Component({
  selector: 'sp-theme-switcher',
  template: `
    <div class="sp-theme-control">
      <span class="sp-theme-label">Giao diện</span>
      <div class="sp-theme-track" role="group" aria-label="Chế độ giao diện"
           [class.is-dark]="theme.preference() === 'dark'"
           [class.is-system]="theme.preference() === 'system'">
        <span class="sp-theme-thumb" aria-hidden="true"></span>
        <button type="button" title="Sáng" aria-label="Sáng"
                [attr.aria-pressed]="theme.preference() === 'light'"
                (click)="theme.setPreference('light')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
          </svg>
        </button>
        <button type="button" title="Tối" aria-label="Tối"
                [attr.aria-pressed]="theme.preference() === 'dark'"
                (click)="theme.setPreference('dark')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
            <path d="M20.9 13.35A9 9 0 1 1 10.65 3.1a7 7 0 0 0 10.25 10.25Z" />
          </svg>
        </button>
        <button type="button" title="Hệ thống" aria-label="Hệ thống"
                [attr.aria-pressed]="theme.preference() === 'system'"
                (click)="theme.setPreference('system')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
            <rect x="3" y="4" width="18" height="13" rx="2" />
            <path d="M12 17v4M8 21h8" />
          </svg>
        </button>
      </div>
    </div>
  `,
  styles: [`
    :host { display:block; min-width:0; max-width:100%; }
    .sp-theme-control {
      display:flex; align-items:center; justify-content:space-between;
      flex-wrap:wrap; gap:6px 10px; min-width:0;
    }
    .sp-theme-label { font-size:.78rem; font-weight:650; color:var(--sp-text); }
    .sp-theme-track {
      position:relative; isolation:isolate; display:inline-grid;
      grid-template-columns:repeat(3,minmax(0,1fr));
      box-sizing:border-box; width:122px; max-width:100%; min-width:0;
      min-height:42px; padding:3px; border:1px solid var(--sp-control-border);
      border-radius:999px; background:var(--sp-surface); color:var(--sp-text);
    }
    .sp-theme-thumb {
      position:absolute; z-index:0; inset-block:3px; inset-inline-start:3px;
      width:calc((100% - 6px) / 3); border-radius:999px;
      background:#6d4aff; pointer-events:none;
      transform:translateX(0);
      transition:transform 250ms cubic-bezier(.22,.61,.36,1);
    }
    .sp-theme-track.is-dark .sp-theme-thumb { transform:translateX(100%); }
    .sp-theme-track.is-system .sp-theme-thumb { transform:translateX(200%); }
    .sp-theme-track button {
      position:relative; z-index:1; display:grid; place-items:center;
      box-sizing:border-box; min-width:0; min-height:34px; margin:0; padding:0;
      border:0; border-radius:999px; background:transparent;
      color:var(--sp-text); cursor:pointer; touch-action:manipulation;
      -webkit-tap-highlight-color:transparent;
      transition:color 180ms ease, background-color 180ms ease;
    }
    .sp-theme-track button[aria-pressed='true'] { color:#fff; }
    .sp-theme-track button[aria-pressed='true']:hover { background:transparent; }
    .sp-theme-track button:focus-visible {
      outline:2px solid var(--sp-link); outline-offset:2px; z-index:2;
    }
    .sp-theme-track button[aria-pressed='true']:focus-visible {
      outline:2px solid #fff; outline-offset:-4px;
    }
    .sp-theme-track svg { display:block; width:18px; height:18px; pointer-events:none; }
    @media (hover:hover) {
      .sp-theme-track button[aria-pressed='false']:hover {
        background:rgba(109,74,255,.12);
      }
    }
    @media (prefers-reduced-motion:reduce) {
      .sp-theme-thumb, .sp-theme-track button { transition:none; }
    }
  `]
})
export class ThemeSwitcherComponent {
  readonly theme = inject(ThemeService);
}

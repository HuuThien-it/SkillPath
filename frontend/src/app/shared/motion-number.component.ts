import { Component, effect, input, signal } from '@angular/core';

/** Animate only the first display of a count or localized percentage. */
@Component({
  selector: 'sp-motion-number',
  template: `<span aria-hidden="true">{{ displayed() ?? value() }}</span><span class="sr-value">{{ value() }}</span>`,
  styles: [`:host{display:inline;font-variant-numeric:tabular-nums}.sr-value{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}`]
})
export class MotionNumberComponent {
  readonly value = input.required<number | string>();
  readonly enabled = input(true);
  readonly displayed = signal<number | string | null>(null);
  private initialized = false;

  constructor() {
    effect(onCleanup => {
      const target = this.value();
      const enabled = this.enabled();
      const initial = !this.initialized;
      this.initialized = true;
      this.displayed.set(target);
      if (!initial || !enabled || typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') return;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (reduced.matches) return;
      const percent = typeof target === 'string' ? /^(\d+)(?:([,.])(\d{1,2}))?%$/.exec(target) : null;
      const numeric = typeof target === 'number' ? target : percent ? Number(percent[1] + '.' + (percent[3] ?? '0')) : /^\d+$/.test(target) ? Number(target) : NaN;
      if (!Number.isFinite(numeric) || numeric <= 0 || (!percent && !Number.isSafeInteger(numeric))) return;
      const digits = percent?.[3]?.length ?? 0;
      const format = (n: number): string | number => percent ? n.toFixed(digits).replace('.', percent[2] ?? '.') + '%' : Math.round(n);
      let frame = 0;
      let start: number | undefined;
      this.displayed.set(format(0));
      const tick = (now: number) => {
        start ??= now;
        const progress = reduced.matches ? 1 : Math.min(1, (now - start) / 550);
        this.displayed.set(progress === 1 ? target : format(numeric * (1 - Math.pow(1 - progress, 3))));
        if (progress < 1) frame = window.requestAnimationFrame(tick);
      };
      frame = window.requestAnimationFrame(tick);
      onCleanup(() => window.cancelAnimationFrame(frame));
    });
  }
}

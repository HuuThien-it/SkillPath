import { Component, computed, input, output, signal } from '@angular/core';
import { AnalyticsSlice, donutGeometry } from './donut-geometry';

@Component({
  selector: 'sp-analytics-donut',
  template: `
    <figure class="donut-figure" [class.donut-compact]="compact()" [attr.aria-label]="description()">
      <div class="donut-plot">
        <svg viewBox="0 0 200 200" [attr.aria-label]="description()" role="group">
          <circle cx="100" cy="100" r="77" fill="none" stroke="#e7e3f1" stroke-width="25" />
          @for (s of geometry().slices; track s.index) {
            @if (s.count > 0) {
              <circle class="arc" [class.dimmed]="active() !== null && active() !== s.index"
                cx="100" cy="100" r="77" pathLength="100" fill="none" [attr.stroke]="s.color"
                [attr.stroke-width]="active() === s.index ? 31 : 25"
                [attr.stroke-dasharray]="s.percent + ' ' + (100-s.percent)"
                [attr.stroke-dashoffset]="-s.offset" transform="rotate(-90 100 100)"
                tabindex="0" role="button" [attr.aria-pressed]="pinned()===s.index" [attr.aria-label]="summary(s)"
                (mouseenter)="hover.set(s.index)" (mouseleave)="hover.set(null)"
                (focus)="focusIndex.set(s.index)" (blur)="focusIndex.set(null)"
                (click)="toggle(s.index)" (keydown.enter)="toggle(s.index)" (keydown.space)="$event.preventDefault();toggle(s.index)">
                <title>{{summary(s)}}</title>
              </circle>
            }
          }
        </svg>
        <div class="donut-center" aria-hidden="true">
          @if (selected(); as s) {
            <strong>{{geometry().total ? rate(s.percent) : '—'}}</strong><span>{{s.label}}</span><small>{{s.count}} / {{geometry().total}} {{unit()}}</small>
          } @else {
            <strong>{{geometry().total}}</strong><span>{{unit()}}</span><small>{{geometry().total ? 'Tổng cộng' : 'Chưa có dữ liệu'}}</small>
          }
        </div>
      </div>
      <figcaption class="donut-legend">
        @for (s of geometry().slices; track s.index) {
          <button type="button" class="legend-row" [class.highlight]="active()===s.index"
            [attr.aria-pressed]="pinned()===s.index" [attr.aria-label]="summary(s)"
            (mouseenter)="hover.set(s.index)" (mouseleave)="hover.set(null)"
            (focus)="focusIndex.set(s.index)" (blur)="focusIndex.set(null)" (click)="toggle(s.index)">
            <i [style.background]="s.color" aria-hidden="true"></i><span>{{s.label}}<small>{{s.count}} {{unit()}}</small></span>
            <b>{{geometry().total ? rate(s.percent) : '—'}}</b>
          </button>
        }
      </figcaption>
    </figure>
  `,
  styles: [`
    :host{display:block;min-width:0}.donut-figure{display:grid;grid-template-columns:minmax(120px,200px) minmax(0,1fr);align-items:center;gap:16px;margin:0;padding:5px 0}.donut-plot{position:relative;width:100%;max-width:200px;aspect-ratio:1;justify-self:center}.donut-plot svg{width:100%;height:100%;display:block;overflow:visible}.arc{cursor:pointer;transition:stroke-width .16s,opacity .16s;outline:none}.arc.dimmed{opacity:.46}.arc:focus-visible{filter:drop-shadow(0 0 2px #3d267a)}.donut-center{position:absolute;inset:25%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:3px;pointer-events:none;line-height:1.2}.donut-center strong{font-size:clamp(1.25rem,3vw,1.9rem);font-variant-numeric:tabular-nums}.donut-center span{font-size:.74rem;font-weight:650;overflow-wrap:anywhere}.donut-center small{font-size:.64rem;color:var(--sp-text-muted,#667085)}.donut-legend{display:grid;gap:6px;min-width:0}.legend-row{display:grid;grid-template-columns:10px minmax(0,1fr) auto;align-items:center;gap:8px;border:1px solid transparent;border-radius:9px;background:transparent;color:inherit;padding:8px;text-align:left;font:inherit;font-size:.82rem;cursor:pointer;min-width:0}.legend-row i{width:10px;height:10px;border-radius:3px}.legend-row span{overflow-wrap:anywhere}.legend-row small{display:block;font-size:.73rem;color:var(--sp-text-muted,#667085);margin-top:3px}.legend-row b{font-variant-numeric:tabular-nums;white-space:nowrap}.legend-row.highlight{background:rgba(121,81,232,.08);border-color:rgba(121,81,232,.22)}.legend-row:focus-visible{outline:2px solid #7951e8;outline-offset:2px}@media(max-width:560px){.donut-figure{grid-template-columns:1fr;gap:5px}.donut-plot{max-width:180px}}@media(prefers-reduced-motion:reduce){.arc{transition:none}}
    @keyframes sp-donut-reveal { from { stroke-dasharray: 0 100; } }
    @media (prefers-reduced-motion:no-preference) {
      .arc { animation: sp-donut-reveal 650ms cubic-bezier(.2,.7,.22,1); }
      .legend-row { transition: background-color 160ms ease, border-color 160ms ease; }
    }
    .donut-figure.donut-compact{grid-template-columns:minmax(0,1fr);gap:4px;padding:0;align-content:start}.donut-compact .donut-plot{max-width:158px}.donut-compact .donut-center strong{font-size:1.45rem}.donut-compact .donut-center span{font-size:.68rem}.donut-compact .donut-center small{font-size:.6rem}.donut-compact .donut-legend{gap:2px}.donut-compact .legend-row{padding:4px 6px;gap:6px;font-size:.78rem;min-height:34px}.donut-compact .legend-row small{font-size:.68rem;margin-top:1px}.donut-compact .legend-row i{width:8px;height:8px}.donut-compact .legend-row b{font-size:.78rem}
  `]
})
export class AnalyticsDonutComponent {
  readonly segments = input.required<readonly AnalyticsSlice[]>();
  readonly unit = input('');
  readonly selectionChange = output<number | null>();
  readonly compact = input(false);
  readonly description = input('');
  readonly geometry = computed(() => donutGeometry(this.segments()));
  readonly hover = signal<number|null>(null);
  readonly focusIndex = signal<number|null>(null);
  readonly pinned = signal<number|null>(null);
  readonly active = computed(() => this.hover() ?? this.focusIndex() ?? this.pinned());
  readonly selected = computed(() => this.geometry().slices.find(s=>s.index===this.active()) ?? null);
  rate(value: number): string { return value.toFixed(1).replace('.', ',') + '%'; }
  summary(slice: {label:string;count:number;percent:number}): string {
    return `${slice.label}: ${slice.count} ${this.unit()}, ${this.geometry().total ? this.rate(slice.percent) : 'chưa có dữ liệu'}`;
  }
  toggle(index:number): void { this.pinned.update(value=>value===index?null:index); this.selectionChange.emit(this.pinned()); }
}

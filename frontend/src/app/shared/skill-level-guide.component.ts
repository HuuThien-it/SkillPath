import { Component, input, output } from '@angular/core';
import { IconComponent } from './icon.component';

export interface TaxonomyDefinition { code: string; label: string; description: string; }

@Component({
  selector: 'sp-skill-level-guide',
  imports: [IconComponent],
  template: `
    <details (toggle)="toggle($event)">
      <summary>
        <span class="guide-icon"><sp-icon name="layers" /></span>
        <span>{{ editable() ? 'Loại kỹ năng và mô tả cấp độ' : 'Hướng dẫn cấp độ 1–5' }}</span>
        <span class="guide-chevron"><sp-icon name="chevron-down" /></span>
      </summary>
      <div class="guide-content">
        <ng-content />
        @if (!editable() && levels().length) {
          <ol class="guide-list" aria-label="Mô tả các cấp độ">
            @for (level of levels(); track level.code) {
              <li>
                <div class="guide-level">
                  <span class="guide-badge">Cấp {{ level.code }}</span>
                  <span class="guide-indicator" aria-hidden="true">
                    @for (segment of [1, 2, 3, 4, 5]; track segment) {
                      <i [class.filled]="segment <= +level.code"></i>
                    }
                  </span>
                </div>
                @if (level.label !== 'Cấp ' + level.code) { <strong>{{ level.label }}</strong> }
                <p>{{ level.description || 'HR chưa cấu hình mô tả.' }}</p>
              </li>
            }
          </ol>
        }
      </div>
    </details>
  `,
  styles: [`
    :host { display: block; min-inline-size: 0; }
    details { border: 1px solid var(--sp-border); border-radius: var(--sp-radius); background: var(--sp-card); }
    summary { display: flex; align-items: center; gap: .65rem; padding: .5rem .75rem;
      min-block-size: 44px; border-radius: var(--sp-radius); cursor: pointer; list-style: none; font-weight: 650; }
    summary::-webkit-details-marker { display: none; }
    summary:hover { background: var(--sp-primary-soft); }
    summary:focus-visible { outline: 2px solid var(--sp-primary); outline-offset: 2px; }
    .guide-icon { display: inline-flex; padding: .35rem; border-radius: .5rem;
      color: var(--sp-link); background: var(--sp-primary-soft); }
    .guide-chevron { margin-inline-start: auto; color: var(--sp-muted); display: inline-flex; }
    details[open] .guide-chevron { transform: rotate(180deg); }
    .guide-content { padding: .25rem .75rem .75rem; }
    .guide-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 10.5rem), 1fr));
      list-style: none; padding: 0; margin: 0; gap: .5rem; }
    .guide-list li { display: grid; align-content: start; gap: .3rem; padding: .65rem; min-inline-size: 0;
      overflow-wrap: anywhere; border-radius: .65rem; border: 1px solid var(--sp-border); background: var(--sp-bg); }
    .guide-level { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem; }
    .guide-badge { border-radius: .4rem; padding: .16rem .4rem; color: var(--sp-link);
      background: var(--sp-primary-soft); font-size: var(--sp-text-small); font-weight: 700; }
    .guide-indicator { display: flex; align-items: center; gap: .16rem; }
    .guide-indicator i { inline-size: .46rem; block-size: .3rem; border-radius: .15rem; background: var(--sp-control-border); }
    .guide-indicator i.filled { background: var(--sp-primary); }
    .guide-list p { margin: 0; color: var(--sp-muted); line-height: 1.5; }
  `]
})
export class SkillLevelGuideComponent {
  readonly editable = input(false);
  readonly levels = input<TaxonomyDefinition[]>([]);
  readonly opened = output<void>();

  toggle(event: Event) {
    if (event.target instanceof HTMLDetailsElement && event.target.open) this.opened.emit();
  }
}

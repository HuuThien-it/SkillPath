import { Component, input } from '@angular/core';
import { IconComponent } from './icon.component';

@Component({
  selector: 'div[spMetric]',
  imports: [IconComponent],
  host: { class: 'sp-metric' },
  styles: ['dd.sp-metric-status { font-size: var(--sp-text-normal, 1rem); line-height: 1.4; }'],
  template: `
    <dt><span class="sp-metric-icon"><sp-icon [name]="icon()" /></span>{{ label() }}</dt>
    <dd [class.sp-metric-status]="statusValue()">{{ value() }} @if (detail(); as note) { <small>{{ note }}</small> }</dd>
  `
})
export class MetricComponent {
  readonly label = input.required<string>();
  readonly value = input.required<number | string>();
  readonly icon = input.required<string>();
  readonly detail = input<string>();
  readonly statusValue = input(false);
}

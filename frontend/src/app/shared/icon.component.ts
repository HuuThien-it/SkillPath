import { Component, input } from '@angular/core';

@Component({
  selector: 'sp-icon',
  host: { 'aria-hidden': 'true' },
  template: `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" focusable="false">
      <use [attr.href]="'icons/outline.svg#' + name()" />
    </svg>
  `,
  styles: [`:host { display: inline-flex; flex: none; line-height: 0; } svg { display: block; }`]
})
export class IconComponent {
  readonly name = input.required<string>();
}

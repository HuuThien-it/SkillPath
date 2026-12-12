import { Component, input } from '@angular/core';

@Component({
  selector: 'sp-coverage-bar',
  host: {'aria-hidden': 'true'},
  template: `
    @if (total() > 0) {
      <span class="track">
        <span class="met" [style.flex-grow]="met()"></span>
        <span class="below" [style.flex-grow]="below()"></span>
        <span class="unconfirmed" [style.flex-grow]="unconfirmed()"></span>
        <span class="remainder" [style.flex-grow]="total() - met() - below() - unconfirmed()"></span>
      </span>
    }
  `,
  styles: [`
    :host { display: block; }
    .track { display: flex; block-size: .55rem; overflow: hidden; border-radius: 999px; }
    .track span { flex-basis: 0; }
    .met { background: var(--sp-primary); }
    .below { background: var(--sp-warning); }
    .unconfirmed { background: var(--sp-coverage-unconfirmed, var(--sp-control-border)); }
    .remainder { background: var(--sp-primary-soft); }
  `]
})
export class CoverageBarComponent {
  readonly total = input.required<number>();
  readonly met = input.required<number>();
  readonly below = input(0);
  readonly unconfirmed = input(0);
}

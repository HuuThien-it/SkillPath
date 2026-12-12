import { DecimalPipe, registerLocaleData } from '@angular/common';
import localeVi from '@angular/common/locales/vi';
import { Component, input, output } from '@angular/core';
import { CoverageBarComponent } from '../../shared/coverage-bar.component';
import { Match } from './staffing.models';

registerLocaleData(localeVi);

@Component({
  selector: 'sp-staffing-pager',
  template: `
    @if (total() > size()) {
      <nav aria-label="Phân trang" class="pager">
        <button type="button" class="sp-button" [disabled]="page() === 0" (click)="change.emit(page() - 1)">
          Trước
        </button>
        <span>Trang {{ page() + 1 }} / {{ lastPage }}</span>
        <button type="button" class="sp-button" [disabled]="page() + 1 >= lastPage" (click)="change.emit(page() + 1)">
          Sau
        </button>
      </nav>
    }
  `,
  styles: ['.pager { display:flex; align-items:center; justify-content:flex-end; flex-wrap:wrap; gap:.65rem; margin-block:1rem; }']
})
export class StaffingPager {
  readonly page = input.required<number>();
  readonly total = input.required<number>();
  readonly size = input.required<number>();
  readonly change = output<number>();
  get lastPage() { return Math.ceil(this.total() / this.size()); }
}

@Component({
  selector: 'sp-staffing-match',
  imports: [DecimalPipe, CoverageBarComponent],
  template: `
    @if (match().score !== null) {
      <p class="match-summary"><strong>{{ match().score | number:'1.0-2':'vi' }}%</strong>
        <span>{{ match().met }}/{{ match().required }} đạt · {{ match().missing }} chưa đạt</span>
      </p>
      <sp-coverage-bar [total]="match().required" [met]="match().met"
        [below]="match().missing - unconfirmed" [unconfirmed]="unconfirmed" />
      <ul>
        @for (skill of match().skills; track skill.skillId) {
          <li><strong>{{ skill.name }}</strong> · yêu cầu {{ skill.minimumLevel }} ·
            @if (skill.officialLevel === null) { Chưa xác nhận }
            @else { Cấp {{ skill.officialLevel }} · {{ skill.met ? 'Đạt' : 'Dưới yêu cầu' }} }
          </li>
        }
      </ul>
    } @else {
      <p class="sp-empty">Vai trò chưa có yêu cầu kỹ năng để tính điểm.</p>
    }
  `,
  styles: [`
    .match-summary { display:flex; flex-wrap:wrap; align-items:baseline; gap:.45rem .8rem; }
    .match-summary strong { font-size:1.35rem; color:var(--sp-link); }
    ul { padding-inline-start:1.2rem; }
    li { margin-block:.35rem; overflow-wrap:anywhere; }
  `]
})
export class StaffingMatch {
  readonly match = input.required<Match>();
  get unconfirmed() { return this.match().skills.filter(skill => skill.officialLevel === null).length; }
}

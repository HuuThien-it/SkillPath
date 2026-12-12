import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Column, MatrixRow } from './matrix.models';

@Component({
  selector: 'sp-matrix-grid',
  imports: [RouterLink],
  template: `
    <p>— Chưa xác nhận · 1–5 Cấp chính thức · ↑ Màu đậm dần theo cấp · ✓ Đạt ngưỡng · ↓ Dưới ngưỡng</p>
    <div class="table-wrap matrix-scroll" role="region" tabindex="0" aria-label="Ma trận kỹ năng, có thể cuộn">
      <table>
        <thead>
          <tr>
            <th scope="col">Nhân viên</th>
            @for (col of columns(); track col.id) {
              <th scope="col">{{ col.name }} <small>{{ col.code }} · {{ col.met }} đạt</small></th>
            }
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <th scope="row">
                <a [routerLink]="[profilePath(), row.id]">{{ row.name }}</a>
                <small>{{ row.department || 'Chưa có phòng ban' }} · {{ row.position || 'Chưa có vị trí' }}</small>
              </th>
              @for (col of columns(); track col.id) {
                @let level = row.levels[col.id];
                <td [attr.data-level]="level ?? null" [class.met]="level !== undefined && level >= threshold()">
                  @if (level === undefined) { <span aria-label="Chưa xác nhận">—</span> }
                  @else if (level >= threshold()) { {{ level }} <span aria-label="Đạt ngưỡng">✓</span> }
                  @else { {{ level }} <span aria-label="Dưới ngưỡng">↓</span> }
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: [`
    :host { display: block; min-inline-size: 0; }
    .matrix-scroll { overflow: auto; max-block-size: 36rem; max-inline-size: 100%; isolation: isolate; }
    table { border-collapse: separate; border-spacing: 0; min-inline-size: 100%; }
    th, td { padding: .65rem .75rem; border-block-end: 1px solid var(--sp-border); }
    td, thead th:not(:first-child) { text-align: center; min-inline-size: 6rem; }
    th { background: var(--sp-surface, white); text-align: start; }
    thead th { position: sticky; inset-block-start: 0; z-index: 2; }
    th:first-child { position: sticky; inset-inline-start: 0; z-index: 1; min-inline-size: 10rem; max-inline-size: 14rem; overflow-wrap: anywhere; }
    thead th:first-child { z-index: 3; }
    small { display: block; font-weight: normal; }
    td[data-level] {
      background: color-mix(in srgb, var(--sp-primary) var(--degree), var(--sp-surface));
    }
    td[data-level="1"] { --degree: 8%; }
    td[data-level="2"] { --degree: 15%; }
    td[data-level="3"] { --degree: 22%; }
    td[data-level="4"] { --degree: 29%; }
    td[data-level="5"] { --degree: 36%; }
    .met { font-weight: 700; }
  `]
})
export class MatrixGridComponent {
  readonly rows = input.required<MatrixRow[]>();
  readonly columns = input.required<Column[]>();
  readonly threshold = input.required<number>();
  readonly profilePath = input.required<string>();
}

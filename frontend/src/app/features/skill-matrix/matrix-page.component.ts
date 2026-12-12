import { DecimalPipe, registerLocaleData } from '@angular/common';
import localeVi from '@angular/common/locales/vi';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { catchError, firstValueFrom, of, switchMap, tap } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { CoverageBarComponent } from '../../shared/coverage-bar.component';
import { MetricComponent } from '../../shared/metric.component';
import { SkillTaxonomyComponent } from '../skills/skill-taxonomy.component';
import { MatrixApiService } from './matrix-api.service';
import { MatrixGridComponent } from './matrix-grid.component';
import { MatrixFilter, MatrixResult } from './matrix.models';

registerLocaleData(localeVi);

const defaults: MatrixFilter = {
  employee: '', department: '', position: '', category: '', skill: '', skillIds: [], threshold: 3, holdersOf: null, belowTarget: false
};

@Component({
  imports: [CoverageBarComponent, DecimalPipe, FormsModule, RouterLink, MetricComponent, SkillTaxonomyComponent, MatrixGridComponent],
  templateUrl: './matrix-page.component.html',
  styles: [`
    :host { display: grid; gap: var(--sp-space-3); min-inline-size: 0; grid-template-columns: minmax(0, 1fr); }
    .sp-page-header, .sp-metrics, .sp-card, .sp-empty { margin: 0; }
    .analytics, .rankings { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sp-space-3); }
    .analytics > div { min-inline-size: 0; padding: .75rem; border-radius: .65rem; background: var(--sp-bg); }
    .analytics h2, .analytics h3 { margin: 0 0 .4rem; }
    .analytics p { margin: .4rem 0 0; }
    .risk-bar { --sp-coverage-unconfirmed: var(--sp-danger); margin-block-start: .5rem; }
    .risk-totals { display: flex; flex-wrap: wrap; gap: .5rem; }
    .risk-totals strong { font-size: 1.25rem; }
    .risk-totals span { padding: .3rem .55rem; border: 1px solid var(--sp-border); border-radius: .45rem; }
    .risk-zero { background: var(--sp-danger-bg); }
    .risk-single { background: var(--sp-warning-bg); }
    .coverage-cell { min-inline-size: 8rem; }
    .coverage-cell sp-coverage-bar { margin-block-start: .3rem; }
    .rankings { grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr)); padding: 0; }
    .rankings > li { list-style: none; display: grid; gap: .35rem; align-content: start; padding: .65rem;
      border: 1px solid var(--sp-border); border-radius: .65rem; }
    .rankings li button { justify-self: start; }
    .legend { display: flex; flex-wrap: wrap; gap: .3rem .8rem; padding: 0; }
    .legend li { list-style: none; display: inline-flex; align-items: center; gap: .35rem; }
    .legend i { inline-size: .65rem; block-size: .65rem; border-radius: .16rem; }
    .key-met { background: var(--sp-primary); }
    .key-below { background: var(--sp-warning); }
    .key-unconfirmed { background: var(--sp-control-border); }
    .scroll-hint { display: none; color: var(--sp-muted); font-size: var(--sp-text-small); }
    @media (max-width: 650px) {
      .analytics { grid-template-columns: minmax(0, 1fr); }
      .scroll-hint { display: block; }
    }
    .sp-actions { flex-wrap: wrap; }
    .position-row { padding-block: .5rem; border-block-end: 1px solid var(--sp-border); }
    .position-row summary { overflow-wrap: anywhere; cursor: pointer; padding: .35rem; border-radius: .4rem; }
    .position-row summary:hover, .position-row summary:focus-visible { background: var(--sp-primary-soft); }
  `]
})
export class MatrixPageComponent {
  private readonly api = inject(MatrixApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly role = inject(AuthService).user()?.role;
  readonly admin = this.role === 'ADMIN';
  readonly profilePath = this.role === 'HR' ? '/hr/employees' : '/manager/employees';
  readonly developmentPath = this.role === 'HR' ? '/hr/training' : '/manager/development';
  readonly result = signal<MatrixResult | null>(null);
  readonly options = signal<{departments: string[]; positions: string[]}>({departments: [], positions: []});
  readonly optionsError = signal(false);
  readonly busy = signal(true);
  readonly error = signal('');
  readonly formError = signal('');
  readonly exportError = signal('');
  readonly exporting = signal(false);
  filter = {...defaults};
  draft = {...defaults};
  mode = false;
  page = 0;
  skillPage = 0;

  constructor() {
    this.api.options().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: options => this.options.set(options),
      error: () => this.optionsError.set(true)
    });
    this.route.queryParamMap.pipe(
      tap(params => this.read(params)),
      switchMap(() => this.api.load(this.filter, this.page, this.skillPage, this.mode).pipe(
        catchError((error: unknown) => {
          this.error.set(this.message(error));
          return of(null);
        })
      )),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(result => {
      this.result.set(result);
      this.busy.set(false);
    });
  }

  riskScopeSelected() {
    return this.filter.skill.trim() !== '' || this.filter.category !== '' || this.filter.skillIds.length > 0;
  }

  apply() {
    this.navigate({...this.draft, holdersOf: null, belowTarget: false}, 0, 0, this.mode);
  }

  selectSkill(id: number, selected: boolean) {
    this.draft.skillIds = selected ? [...this.draft.skillIds, id] : this.draft.skillIds.filter(skillId => skillId !== id);
  }

  reset() { this.draft = {...defaults}; this.navigate(defaults, 0, 0, false); }

  change(page: number, skillPage: number, mode = this.mode) {
    this.navigate(this.filter, page, skillPage, mode);
  }

  holders(skillId: number | null, belowTarget = false) {
    this.navigate({...this.filter, holdersOf: skillId, belowTarget}, 0, this.skillPage, false);
  }

  async export() {
    this.exporting.set(true);
    this.exportError.set('');
    try {
      const csv = await firstValueFrom(this.api.export(this.filter));
      const url = URL.createObjectURL(csv);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'skillpath-matrix.csv';
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      let message = this.message(error);
      if (error instanceof HttpErrorResponse && error.error instanceof Blob) {
        try { message = JSON.parse(await error.error.text()).detail ?? message; } catch { /* Keep HTTP status. */ }
      }
      this.exportError.set(message);
    } finally {
      this.exporting.set(false);
    }
  }

  private read(params: ParamMap) {
    const previous = this.filter;
    this.filter = {
      employee: this.admin ? '' : params.get('employee') ?? '', department: params.get('department') ?? '',
      position: params.get('position') ?? '', category: params.get('category') ?? '',
      skill: params.get('skill') ?? '', skillIds: params.get('skillIds')?.split(',').map(Number) ?? [],
      threshold: Number(params.get('threshold') ?? 3),
      holdersOf: this.admin ? null : Number(params.get('holdersOf')) || null,
      belowTarget: !this.admin && params.get('belowTarget') === 'true'
    };
    const pendingSkills = JSON.stringify(previous) === JSON.stringify(this.filter)
      ? this.draft.skillIds : this.filter.skillIds;
    this.draft = {...this.filter, skillIds: pendingSkills};
    this.page = Number(params.get('page'));
    this.skillPage = Number(params.get('skillPage'));
    this.mode = !this.admin && params.get('mode') === 'position';
    this.busy.set(true);
    this.result.set(null);
    this.error.set('');
    this.formError.set('');
    this.exportError.set('');
  }

  private navigate(filter: MatrixFilter, page: number, skillPage: number, mode: boolean) {
    if (!Number.isInteger(filter.threshold) || filter.threshold < 1 || filter.threshold > 5) {
      this.formError.set('Chọn ngưỡng từ 1 đến 5.');
      return;
    }
    void this.router.navigate([], {relativeTo: this.route, queryParams: {
      employee: filter.employee || null, department: filter.department || null, position: filter.position || null,
      category: filter.category || null, skill: filter.skill || null, skillIds: filter.skillIds.join(',') || null,
      threshold: filter.threshold === 3 ? null : filter.threshold, holdersOf: filter.holdersOf,
      belowTarget: filter.belowTarget || null, page: page || null, skillPage: skillPage || null, mode: mode ? 'position' : null
    }});
  }

  private message(error: unknown) {
    return error instanceof HttpErrorResponse
      ? error.error?.detail ?? error.error?.message ?? `Yêu cầu thất bại (HTTP ${error.status}).`
      : 'Không thể xử lý yêu cầu.';
  }
}

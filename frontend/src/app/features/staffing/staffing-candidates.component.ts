import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject, input, OnChanges, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { CoverageBarComponent } from '../../shared/coverage-bar.component';
import { ModalDirective } from '../../shared/modal.directive';
import { SkillTaxonomyComponent } from '../skills/skill-taxonomy.component';
import { StaffingApi, staffingError } from './staffing-api.service';
import { ASSIGNMENT_STATUS, AssignmentInput, Candidate, Match, Page, Role, WORKLOAD_CONTEXT } from './staffing.models';
import { StaffingMatch, StaffingPager } from './staffing-widgets';

@Component({
  selector: 'sp-staffing-candidates',
  imports: [RouterLink, FormsModule, DatePipe, DecimalPipe, CoverageBarComponent, ModalDirective,
    StaffingPager, StaffingMatch, SkillTaxonomyComponent],
  templateUrl: './staffing-candidates.component.html',
  styleUrl: './staffing.css'
})
export class StaffingCandidatesComponent implements OnChanges {
  readonly role = input.required<Role>();
  readonly canRecruit = input.required<boolean>();
  readonly changed = output<void>();
  private readonly api = inject(StaffingApi);
  private readonly actor = inject(AuthService).user()?.role;
  readonly self = this.actor === 'EMPLOYEE';
  readonly hr = this.actor === 'HR';
  readonly statuses = ASSIGNMENT_STATUS;
  readonly workload = WORKLOAD_CONTEXT;
  readonly data = signal<Page<Candidate> | null>(null);
  readonly match = signal<Match | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly actionError = signal('');
  readonly notice = signal('');
  readonly assigning = signal<Candidate | null>(null);
  draft: AssignmentInput = {startsOn: '', endsOn: '', allocation: 50, reason: ''};
  name = '';
  shortlisted = false;
  proposed = false;
  private roleId?: number;
  private request = 0;
  private criteria = {name: '', shortlisted: false, proposed: false};

  ngOnChanges() {
    if (this.roleId === this.role().id) return;
    this.roleId = this.role().id;
    this.assigning.set(null);
    this.notice.set('');
    this.actionError.set('');
    this.load(0);
  }

  apply() {
    this.criteria = {name: this.name, shortlisted: this.shortlisted, proposed: this.proposed};
    this.load(0);
  }

  load(page: number) {
    const request = ++this.request;
    this.loading.set(true);
    this.error.set('');
    const fail = (err: unknown) => {
      if (request === this.request) { this.error.set(staffingError(err)); this.loading.set(false); }
    };
    if (this.self) {
      this.api.myMatch(this.role().id).subscribe({
        next: value => { if (request === this.request) { this.match.set(value); this.loading.set(false); } }, error: fail
      });
    } else {
      const {name, shortlisted, proposed} = this.criteria;
      this.api.candidates(this.role().id, page, name, shortlisted, proposed).subscribe({
        next: value => {
          if (request !== this.request) return;
          if (!value.items.length && page > 0 && value.total > 0) { this.load(page - 1); return; }
          this.data.set(value);
          this.loading.set(false);
        }, error: fail
      });
    }
  }

  shortlist(candidate: Candidate) {
    const person = candidate.employee;
    this.mutate(this.api.shortlist(this.role().id, person.employeeId, !person.shortlisted),
      person.shortlisted ? 'Đã bỏ khỏi shortlist.' : 'Đã thêm vào shortlist.');
  }

  propose(candidate: Candidate) {
    this.mutate(this.api.propose(this.role().id, candidate.employee.employeeId), 'Đã gửi đề xuất cho HR.');
  }

  openAssignment(candidate: Candidate) {
    this.actionError.set('');
    this.draft = {startsOn: this.role().startsOn, endsOn: this.role().endsOn, allocation: 50, reason: ''};
    this.assigning.set(candidate);
  }

  assign(candidate: Candidate) {
    this.mutate(this.api.assign(this.role().id, candidate.employee.employeeId, this.draft),
      'Đã xác nhận phân công.', true);
  }

  private mutate(action: Observable<unknown>, notice: string, assignment = false) {
    this.saving.set(true);
    this.actionError.set('');
    this.notice.set('');
    action.subscribe({
      next: () => {
        this.saving.set(false);
        if (assignment) { this.assigning.set(null); this.changed.emit(); }
        this.notice.set(notice);
        this.load(this.data()?.page ?? 0);
      },
      error: err => { this.saving.set(false); this.actionError.set(staffingError(err)); }
    });
  }
}

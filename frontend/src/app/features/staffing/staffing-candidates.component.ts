import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject, input, OnChanges, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { map, Observable } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { CoverageBarComponent } from '../../shared/coverage-bar.component';
import { SearchableComboboxComponent, SearchOption } from '../../shared/searchable-combobox.component';
import { ModalDirective } from '../../shared/modal.directive';
import { SkillTaxonomyComponent } from '../skills/skill-taxonomy.component';
import { StaffingApi, staffingError } from './staffing-api.service';
import { ASSIGNMENT_STATUS, AssignmentInput, Candidate, MatchingWindow, Page, PersonalMatch, Role, WORKLOAD_CONTEXT } from './staffing.models';
import { AdvancedBreakdown } from './staffing-advanced-breakdown.component';
import { StaffingMatch, StaffingPager } from './staffing-widgets';

import { AvatarComponent } from '../../shared/avatar.component';

@Component({
  selector: 'sp-staffing-candidates',
  imports: [AvatarComponent, RouterLink, FormsModule, DatePipe, DecimalPipe, CoverageBarComponent, ModalDirective,
    StaffingPager, StaffingMatch, AdvancedBreakdown, SearchableComboboxComponent, SkillTaxonomyComponent],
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
  readonly proposalLabels = {PENDING: 'Đang chờ', UNDER_REVIEW: 'Đang cân nhắc', NOT_SELECTED: 'Không chọn', ASSIGNED: 'Đã phân công', CLOSED: 'Đã đóng'};
  readonly workload = WORKLOAD_CONTEXT;
  readonly data = signal<Page<Candidate> | null>(null);
  readonly match = signal<PersonalMatch | null>(null);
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
  private roleVersion?: number;
  private compareRequest = 0;
  windowDraft: MatchingWindow = {availability: 'ANY'};
  private window: MatchingWindow = {};
  readonly selected = signal<SearchOption[]>([]);
  readonly comparing = signal(false);
  readonly comparison = signal<Candidate[] | null>(null);
  readonly compareError = signal('');
  readonly findComparison = (query: string, page: number) => this.api.advancedCandidates(this.role().id, page, query, false, false, {}).pipe(
    map(result => ({items: result.items.map(({employee}) => ({id: employee.employeeId, fullName: employee.name,
      username: employee.username, departmentName: employee.department})), more: (page + 1) * result.size < result.total}))
  );
  private request = 0;
  private criteria = {name: '', shortlisted: false, proposed: false};

  ngOnChanges() {
    const role = this.role();
    if (this.roleId === role.id && this.roleVersion === role.version) return;
    if (this.roleId !== role.id) {
      this.selected.set([]);
      this.windowDraft = {availability: 'ANY'};
      this.window = {};
    }
    this.roleId = role.id;
    this.roleVersion = role.version;
    this.closeComparison();
    this.assigning.set(null);
    this.notice.set('');
    this.actionError.set('');
    this.load(0);
  }

  apply() {
    if (this.windowIncomplete()) return;
    this.window = {...this.windowDraft};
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
      this.api.advancedSelf(this.role().id, this.window).subscribe({
        next: value => { if (request === this.request) { this.match.set(value); this.loading.set(false); } }, error: fail
      });
    } else {
      const {name, shortlisted, proposed} = this.criteria;
      this.api.advancedCandidates(this.role().id, page, name, shortlisted, proposed, this.window).subscribe({
        next: value => {
          if (request !== this.request) return;
          if (!value.items.length && page > 0 && value.total > 0) { this.load(page - 1); return; }
          this.data.set(value);
          this.loading.set(false);
        }, error: fail
      });
    }
  }

  windowIncomplete() {
    const {from, to, allocation, availability, minRemaining} = this.windowDraft;
    const any = !!from || !!to || allocation != null || availability !== 'ANY' || minRemaining != null;
    if (!any) return false;
    return !from || !to || allocation == null || !Number.isInteger(allocation) || allocation < 1 || allocation > 100
      || from < this.role().startsOn || to > this.role().endsOn || to < from
      || minRemaining != null && (!Number.isInteger(minRemaining) || minRemaining < 0 || minRemaining > 100);
  }

  addComparison(person: SearchOption | null) {
    if (!person || this.selected().length >= 4 || this.selected().some(row => row.id === person.id)) return;
    this.selected.update(rows => [...rows, person]);
  }

  isCompared(id: number) { return this.selected().some(row => row.id === id); }

  toggleComparison(candidate: Candidate) {
    const employee = candidate.employee;
    if (this.selected().some(person => person.id === employee.employeeId)) this.removeComparison(employee.employeeId);
    else this.addComparison({id: employee.employeeId, fullName: employee.name,
      username: employee.username, departmentName: employee.department});
  }

  removeComparison(id: number) { this.selected.update(rows => rows.filter(person => person.id !== id)); }

  compare() {
    if (this.selected().length < 2 || this.loading()) return;
    const sequence = ++this.compareRequest;
    const {from, to, allocation} = this.window;
    this.comparing.set(true);
    this.comparison.set(null);
    this.compareError.set('');
    this.api.compare(this.role().id, this.selected().map(row => row.id), {from, to, allocation}).subscribe({
      next: value => { if (sequence === this.compareRequest) this.comparison.set(value); },
      error: error => { if (sequence === this.compareRequest) this.compareError.set(staffingError(error)); }
    });
  }

  closeComparison() {
    ++this.compareRequest;
    this.comparing.set(false);
    this.comparison.set(null);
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
    const capacity = candidate.advanced?.availability;
    this.draft = {startsOn: capacity?.from ?? this.role().startsOn, endsOn: capacity?.to ?? this.role().endsOn,
      allocation: capacity?.requestedAllocation ?? 50, reason: '', policyVersion: candidate.advanced?.policyVersion};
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

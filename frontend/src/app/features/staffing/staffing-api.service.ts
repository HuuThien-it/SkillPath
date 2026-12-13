import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
  Assignment, AssignmentEvent, AssignmentFilterOptions, AssignmentFilters, AssignmentInput, AssignmentStatus, Candidate, Catalog, Dashboard,
  Match, MatchingWindow, Page, PersonalMatch, Project, ProjectDetails, ProjectInput, ProjectStatus, Proposal, ProposalDetails,
  ProposalEvent, ProposalStatus, RoleDetails, RoleInput
} from './staffing.models';

@Injectable({providedIn: 'root'})
export class StaffingApi {
  private readonly http = inject(HttpClient);
  private readonly root = '/api/staffing';

  projects(page: number, search: string, status: ProjectStatus | '') {
    return this.http.get<Page<Project>>(this.root + '/projects', {params: {page, search, ...(status ? {status} : {})}});
  }

  project(id: number) { return this.http.get<ProjectDetails>(this.root + '/projects/' + id); }
  catalog() { return this.http.get<Catalog>(this.root + '/catalog'); }

  saveProject(input: ProjectInput, id?: number) {
    const url = this.root + '/projects';
    return id ? this.http.put<Project>(url + '/' + id, input) : this.http.post<Project>(url, input);
  }

  transition(id: number, status: ProjectStatus, version: number, actualEnd: string | null, reason: string) {
    return this.http.put<Project>(this.root + '/projects/' + id + '/status', {status, version, actualEnd, reason});
  }

  saveRole(project: number, input: RoleInput, id?: number) {
    const url = this.root + '/projects/' + project + '/roles';
    return id ? this.http.put<RoleDetails>(url + '/' + id, input) : this.http.post<RoleDetails>(url, input);
  }

  candidates(role: number, page: number, name: string, shortlisted: boolean, proposed: boolean) {
    return this.http.get<Page<Candidate>>(this.root + '/roles/' + role + '/candidates', {
      params: {page, name, shortlisted, proposed, size: 10}
    });
  }

  advancedCandidates(role: number, page: number, name: string, shortlisted: boolean, proposed: boolean, window: MatchingWindow) {
    return this.http.get<Page<Candidate>>(this.root + '/roles/' + role + '/matching', {
      params: {...this.windowParams(window), page, name, shortlisted, proposed, size: 10}
    });
  }

  compare(role: number, employeeIds: number[], window: MatchingWindow) {
    return this.http.post<Candidate[]>(this.root + '/roles/' + role + '/matching/compare', {
      employeeIds, window: this.windowParams(window)
    });
  }

  advancedSelf(role: number, window: MatchingWindow) {
    return this.http.get<PersonalMatch>(this.root + '/roles/' + role + '/my-advanced-match',
      {params: this.windowParams(window)});
  }

  private windowParams(window: MatchingWindow): Record<string, string | number> {
    const params: Record<string, string | number> = {};
    for (const [key, value] of Object.entries(window)) {
      if (value != null && value !== '') params[key] = value;
    }
    return params;
  }

  myMatch(role: number) { return this.http.get<Match>(this.root + '/roles/' + role + '/my-match'); }

  shortlist(role: number, employee: number, add: boolean) {
    const url = this.root + '/roles/' + role + '/shortlist/' + employee;
    return add ? this.http.put<void>(url, null) : this.http.delete<void>(url);
  }

  propose(role: number, employee: number) {
    return this.http.put<void>(this.root + '/roles/' + role + '/proposals/' + employee, null);
  }

  assign(role: number, employee: number, input: AssignmentInput) {
    return this.http.post<Assignment>(this.root + '/roles/' + role + '/assignments/' + employee, input);
  }

  updateAssignment(id: number, input: AssignmentInput) {
    return this.http.put<Assignment>(this.root + '/assignments/' + id, input);
  }

  finishAssignment(id: number, status: AssignmentStatus, version: number,
                   actualStart: string | null, actualEnd: string | null, reason: string) {
    return this.http.put<Assignment>(this.root + '/assignments/' + id + '/status',
      {status, version, actualStart, actualEnd, reason});
  }

  proposals(page: number, manager: boolean, search: string, status: ProposalStatus | '', proposalId?: number) {
    const path = manager ? '/my-proposals' : '/proposals';
    return this.http.get<Page<ProposalDetails>>(this.root + path, {params: {page, search, ...(status ? {status} : {}), ...(proposalId ? {proposalId} : {})}});
  }

  proposalHistory(id: number) {
    return this.http.get<ProposalEvent[]>(this.root + '/proposals/' + id + '/history');
  }

  decideProposal(proposal: Proposal, status: 'UNDER_REVIEW' | 'NOT_SELECTED', reason: string) {
    return this.http.put<Proposal>(this.root + '/proposals/' + proposal.id + '/decision',
      {status, version: proposal.version, reason});
  }

  assignProposal(proposal: Proposal, assignment: AssignmentInput) {
    return this.http.post<Assignment>(this.root + '/proposals/' + proposal.id + '/assignment',
      {proposalVersion: proposal.version, assignment});
  }

  assignmentFilterOptions() {
    return this.http.get<AssignmentFilterOptions>(this.root + '/assignments/filter-options');
  }

  assignments(page: number, self: boolean, project?: number, filters: AssignmentFilters = {}) {
    const path = self ? '/me' : project ? '/projects/' + project + '/assignments' : '/assignments';
    const params: Record<string, string | number> = {page};
    for (const [key, value] of Object.entries(filters)) {
      if (value != null && value !== '') params[key] = value;
    }
    return this.http.get<Page<Assignment>>(this.root + path, {params});
  }

  history(project: number, page: number) {
    return this.http.get<Page<AssignmentEvent>>(this.root + '/projects/' + project + '/history', {params: {page}});
  }

  dashboard() { return this.http.get<Dashboard>(this.root + '/dashboard'); }
}

export function staffingError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const detail = error.error?.detail ?? error.error?.message;
    if (typeof detail === 'string' && detail && detail !== 'No message available') return detail;
    if (error.status === 400) return 'Dữ liệu chưa hợp lệ. Kiểm tra lại các trường bắt buộc.';
    if (error.status === 403 || error.status === 404) return 'Không tìm thấy dữ liệu trong phạm vi truy cập hiện tại.';
    if (error.status === 409) return 'Dữ liệu đã thay đổi hoặc vi phạm quy tắc phân công. Hãy tải lại và kiểm tra.';
  }
  return 'Không thể kết nối với phân bổ nhân sự. Vui lòng thử lại.';
}

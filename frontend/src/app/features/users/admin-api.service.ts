import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { AppUser, CreateUserPayload, UserRole } from '../../core/models/auth.model';

export interface AdminUser extends AppUser {
  departmentId: number | null;
}

export interface UserPage {
  items: AdminUser[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface AdminPerson {
  id: number;
  fullName: string;
  username: string;
  departmentId: number | null;
  departmentName: string | null;
}
export interface AdminPersonPage { items: AdminPerson[]; more: boolean; }
export interface AssignmentDetails {
  employee: AdminPerson;
  assignment: import('../../core/models/approval.model').ManagerAssignment | null;
  assignmentActive: boolean;
  managers: AdminPerson[];
}
export interface Department {
  id: number;
  code: string;
  name: string;
  active: boolean;
}

export interface DepartmentDetails {
  department: Department;
  members: AdminUser[];
  changes: {
    actorName: string;
    previousName: string | null;
    newName: string;
    previousActive: boolean | null;
    newActive: boolean;
    changedAt: string;
  }[];
  membershipChanges: {
    accountName: string;
    actorName: string;
    previousDepartment: string | null;
    newDepartment: string;
    changedAt: string;
  }[];
}

export function adminError(error: HttpErrorResponse, fallback: string): string {
  return error.error?.message || error.error?.detail || fallback;
}

@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);

  users() {
    return this.http.get<AdminUser[]>('/api/users');
  }

  searchUsers(q: string, role: UserRole | '', active: string, page: number) {
    let params = new HttpParams().set('q', q).set('page', page);
    if (role) params = params.set('role', role);
    if (active) params = params.set('active', active);
    return this.http.get<UserPage>('/api/users/search', { params });
  }

  people(q: string, page: number, targetDepartment?: number) {
    const params = {q, page, ...(targetDepartment == null ? {} : {targetDepartment})};
    return this.http.get<AdminPersonPage>('/api/users/picker', {params});
  }

  assignmentDetails(id: number) {
    return this.http.get<AssignmentDetails>(`/api/manager-assignments/${id}`);
  }

  createUser(payload: CreateUserPayload) {
    return this.http.post<AdminUser>('/api/users', payload);
  }

  renameUser(id: number, fullName: string) {
    return this.http.put<AdminUser>(`/api/users/${id}`, { fullName });
  }

  changeRole(id: number, role: UserRole) {
    return this.http.put<AdminUser>(`/api/users/${id}/role`, { role });
  }

  changeStatus(id: number, active: boolean) {
    return this.http.put<AppUser>(`/api/users/${id}/status`, { active });
  }

  revokeSessions(id: number) {
    return this.http.post<void>(`/api/users/${id}/sessions/revoke`, null);
  }

  departments(q = '', active = '') {
    let params = new HttpParams().set('q', q);
    if (active) params = params.set('active', active);
    return this.http.get<Department[]>('/api/departments', { params });
  }

  department(id: number) {
    return this.http.get<DepartmentDetails>(`/api/departments/${id}`);
  }

  createDepartment(code: string, name: string) {
    return this.http.post<Department>('/api/departments', { code, name });
  }

  updateDepartment(id: number, name: string, active: boolean) {
    return this.http.put<Department>(`/api/departments/${id}`, { name, active });
  }

  moveMember(accountId: number, departmentId: number) {
    return this.http.put<AdminUser>(`/api/departments/members/${accountId}`, { departmentId });
  }
}

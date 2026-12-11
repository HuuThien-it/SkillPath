import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { forkJoin } from 'rxjs';

export interface Department { id: number; name: string; active: boolean; }
export interface Position { id: number; name: string; active: boolean; }
export interface Page<T> { items: T[]; total: number; }

@Injectable({ providedIn: 'root' })
export class HrApi {
  private readonly http = inject(HttpClient);
  departments() { return this.http.get<Department[]>('/api/hr/departments'); }
  options() {
    return forkJoin({ departments: this.departments(), positions: this.http.get<Position[]>('/api/positions') });
  }
}

export function hrParams(values: Record<string, string | number | boolean | null>): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== null && value !== '') params = params.set(key, value);
  }
  return params;
}

export function saveHrFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const proposalStatus: Record<string, string> = {
  PENDING_MANAGER: 'Chờ Manager', APPROVED_MANAGER: 'Chờ HR', REJECTED: 'Đã từ chối',
  EVIDENCE_MANAGER: 'Bổ sung theo yêu cầu Manager', EVIDENCE_HR: 'Bổ sung theo yêu cầu HR',
  CONFIRMED_HR: 'HR đã xác nhận'
};


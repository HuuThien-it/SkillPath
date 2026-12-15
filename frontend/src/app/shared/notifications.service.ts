import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Subject, tap } from 'rxjs';

export interface NotificationItem {
  id: number;
  kind: string;
  title: string;
  body: string;
  path: string;
  createdAt: string;
  readAt: string | null;
}

export interface NotificationPage {
  items: NotificationItem[];
  total: number;
  page: number;
  size: number;
}

export const NOTIFICATION_TYPES: ReadonlyArray<readonly [string, string]> = [
  ['SUBMITTED', 'Đề xuất kỹ năng mới'], ['MANAGER_APPROVED', 'Chờ HR xác nhận'],
  ['MANAGER_REVIEWED', 'Quản lý đã đánh giá kỹ năng'],
  ['CONFIRMED', 'Kỹ năng đã xác nhận'], ['REJECTED', 'Kỹ năng bị từ chối'],
  ['EVIDENCE_REQUESTED', 'Yêu cầu bổ sung minh chứng'],
  ['RESUBMITTED_MANAGER', 'Minh chứng gửi lại cho quản lý'], ['RESUBMITTED_HR', 'Minh chứng gửi lại cho HR'],
  ['STAFF_PROPOSAL_CREATED', 'Đề xuất nhân sự mới'], ['STAFF_PROPOSAL_RESULT', 'Kết quả đề xuất nhân sự'],
  ['STAFF_SHORTLIST', 'Danh sách cân nhắc'], ['STAFF_ASSIGN_CREATED', 'Phân công mới'],
  ['STAFF_ASSIGN_UPDATED', 'Thay đổi phân công'], ['STAFF_ASSIGN_CANCELLED', 'Hủy phân công'],
  ['STAFF_ASSIGN_COMPLETED', 'Hoàn thành phân công'], ['CYCLE_ASSIGNED', 'Phân công đánh giá'],
  ['CYCLE_REMINDER', 'Nhắc hạn đánh giá'], ['POSITION_MATCH', 'Gợi ý vị trí'],
  ['ORG_MANAGER_RESPONSIBILITY', 'Thay đổi danh sách quản lý'], ['ORG_MANAGER_CHANGED', 'Thay đổi quản lý trực tiếp'], ['ORG_DEPARTMENT_CHANGED', 'Thay đổi phòng ban'],
  ['SECURITY_SESSIONS_REVOKED', 'Thu hồi phiên đăng nhập'],
  ['TRAIN_ASSIGNED', 'Bạn được phân công đào tạo'],
  ['TRAIN_MANAGER_ASSIGNED', 'Nhân viên được phân công đào tạo'],
  ['TRAIN_TASK_SUBMITTED', 'Có nhiệm vụ đào tạo cần đánh giá'],
  ['TRAIN_HR_ACTIVITY', 'Nhân viên có cập nhật kết quả đào tạo'],
  ['TRAIN_TASK_ACCEPTED', 'Manager đã chấp nhận kết quả học tập'],
  ['TRAIN_TASK_RETURNED', 'Cần bổ sung kết quả đào tạo'],
  ['TRAIN_COMPLETION_REQUEST', 'Có lượt đào tạo cần xác nhận hoàn thành'],
  ['TRAIN_COMPLETED', 'Manager đã xác nhận hoàn thành đào tạo'],
  ['TRAIN_HR_COMPLETED', 'Nhân viên đã hoàn thành đào tạo'],
  ['TRAIN_CANCELLED', 'Lượt đào tạo đã bị hủy'],
  ['TRAIN_HR_CANCELLED', 'Lượt đào tạo đã bị hủy']
];

@Injectable({providedIn: 'root'})
export class NotificationsService {
  private readonly http = inject(HttpClient);
  private readonly root = '/api/notifications';
  readonly changed = new Subject<void>();

  list(page = 0, size = 20, unread = false, kind = '') {
    return this.http.get<NotificationPage>(this.root, {params: {page, size, unread, ...(kind ? {kind} : {})}});
  }

  count() { return this.http.get<{count: number}>(this.root + '/unread-count'); }

  read(id: number) {
    return this.http.put<void>(this.root + '/' + id + '/read', null).pipe(tap(() => this.changed.next()));
  }

  readAll() {
    return this.http.put<void>(this.root + '/read-all', null).pipe(tap(() => this.changed.next()));
  }
}

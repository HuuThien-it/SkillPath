export const auditActions = {
  ACCOUNT_CREATED: 'Tạo tài khoản',
  ACCOUNT_UPDATED: 'Sửa họ tên',
  ACCOUNT_LOCKED: 'Khóa tài khoản',
  ACCOUNT_UNLOCKED: 'Mở khóa tài khoản',
  ROLE_CHANGED: 'Đổi vai trò',
  DEPARTMENT_CREATED: 'Tạo phòng ban',
  DEPARTMENT_UPDATED: 'Cập nhật phòng ban',
  DEPARTMENT_MOVED: 'Xếp hoặc chuyển phòng',
  MANAGER_ASSIGNED: 'Gán Manager',
  MANAGER_CHANGED: 'Đổi Manager',
  SESSIONS_REVOKED: 'Thu hồi JWT'
};

export type Action = keyof typeof auditActions;
export type TargetType = 'ACCOUNT' | 'DEPARTMENT';

interface Entry {
  id: string;
  action: Action;
  actor: string;
  targetType: TargetType;
  target: string;
  targetId: number;
  before: string | null;
  after: string;
  changedAt: string;
}

export interface AuditPage { items: Entry[]; page: number; totalPages: number; totalElements: number; }

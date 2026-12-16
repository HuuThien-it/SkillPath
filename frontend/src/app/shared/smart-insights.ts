import type { UserRole } from '../core/models/auth.model';

export interface Insight {
  id: string;
  priority: number;
  tone: 'action' | 'attention' | 'info';
  title: string;
  detail: string;
  path: string;
  source: string;
  icon: string;
}
export interface DashboardFacts {
  unassigned?: number;
  locked?: number;
  pending?: number;
  evidence?: number;
  gap?: number;
  roadmaps?: number;
}
export interface TrainingFacts {
  assigned: number;
  inProgress: number;
  pendingCompletion: number;
  overdue: number;
}
export interface AnalyticsFacts {
  asOf: string;
  departments: readonly { employees: number; requirements: number; met: number; fullyAllocated: number; unallocated: number }[];
}
const count = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
const positive = (n: unknown): n is number => count(n) && n > 0;
const sum = <T>(rows: readonly T[], get: (row: T) => number): number | null => {
  const values = rows.map(get);
  if (!values.every(count)) return null;
  const total = values.reduce((a,b) => a+b,0);
  return count(total) ? total : null;
};
export function buildInsights(role: UserRole | undefined, facts: DashboardFacts | null,
  training: TrainingFacts | null, analytics: AnalyticsFacts | null): Insight[] {
  if (!role || !['ADMIN','HR','MANAGER','EMPLOYEE'].includes(role)) return [];
  const result: Insight[] = [];
  const dashboard = role === 'HR' ? 'Dashboard · bộ lọc đã áp dụng' : 'Dashboard · phạm vi hiện tại';
  const scope = role === 'EMPLOYEE' ? 'cá nhân' : role === 'MANAGER' ? 'đội ngũ trực tiếp' : 'toàn phạm vi quản lý';
  const add = (id: string, priority: number, tone: Insight['tone'], title: string, detail: string, path: string, source: string, icon: string) =>
    result.push({id, priority, tone, title, detail, path, source, icon});
  if (facts) {
    if (role === 'ADMIN') {
      if (positive(facts.unassigned)) add('unassigned',10,'action',`${facts.unassigned} nhân viên chưa có phòng ban`,'Kiểm tra và hoàn thiện phân phòng cho nhân viên.','/admin/users',dashboard,'building-2');
      if (positive(facts.locked)) add('locked',70,'info',`${facts.locked} tài khoản đang khóa`,'Theo dõi trạng thái tài khoản; chỉ mở khóa khi phù hợp chính sách.','/admin/users',dashboard,'lock');
    }
    if ((role === 'HR' || role === 'MANAGER') && positive(facts.pending)) {
      add('review',10,'action',`${facts.pending} đề xuất chờ ${role === 'HR' ? 'HR xác nhận' : 'Manager đánh giá'}`,'Mở danh sách xét duyệt để kiểm tra minh chứng và xử lý theo quyền.','/approvals',dashboard,'clipboard-check');
    }
    if (role === 'EMPLOYEE') {
      if (positive(facts.evidence)) add('evidence',10,'action',`${facts.evidence} đề xuất cần bổ sung minh chứng`,'Xem yêu cầu bổ sung trước khi gửi lại đề xuất.','/my-skills',dashboard,'award');
      if (positive(facts.gap)) add('personal-gap',40,'attention',`${facts.gap} yêu cầu kỹ năng chưa đạt`,'Đối chiếu năng lực chính thức với vị trí hiện tại.','/positions',dashboard,'target');
      if (facts.roadmaps === 0) add('roadmap',80,'info','Chưa có lộ trình phát triển','Chọn vị trí mục tiêu và xem lộ trình phù hợp.','/positions',dashboard,'route');
    }
  }
  if (training) {
    const source = `Đào tạo · ${scope}`;
    if (positive(training.overdue)) add('overdue',5,'attention',`${training.overdue} lượt học quá hạn`,role === 'EMPLOYEE' ? 'Kiểm tra tiến độ và nhiệm vụ học tập còn lại.' : 'Theo dõi lượt học chưa kết thúc đã qua hạn; xem chi tiết trước khi xử lý.','/training',source,'clock');
    if (positive(training.pendingCompletion)) {
      const detail = role === 'MANAGER' ? 'Kiểm tra kết quả học tập và xác nhận theo quy trình.' : role === 'EMPLOYEE' ? 'Theo dõi yêu cầu hoàn thành đang chờ xác nhận.' : 'Theo dõi tiến độ xác nhận; Manager phụ trách thực hiện xác nhận.';
      add('training-review',role === 'MANAGER' ? 12 : 55,role === 'MANAGER' ? 'action' : 'info',`${training.pendingCompletion} lượt học chờ xác nhận`,detail,'/training',source,'graduation-cap');
    }
    if (role === 'EMPLOYEE' && count(training.assigned) && count(training.inProgress) && positive(training.assigned+training.inProgress)) {
      add('learning',30,'action',`${training.assigned+training.inProgress} lượt học cần tiếp tục`,'Mở học tập của tôi để xem nhiệm vụ được giao.','/training',source,'graduation-cap');
    }
  }
  if (role !== 'EMPLOYEE' && analytics && Array.isArray(analytics.departments)) {
    const rows = analytics.departments;
    const requirements = sum(rows,r=>r.requirements), met = sum(rows,r=>r.met);
    const full = sum(rows,r=>r.fullyAllocated), employees = sum(rows,r=>r.employees), free = sum(rows,r=>r.unallocated);
    const day = /^\d{4}-\d{2}-\d{2}$/.test(analytics.asOf) ? analytics.asOf.split('-').reverse().join('.') : 'ngày báo cáo';
    const source = `Analytics · ${scope} · ${day}`;
    if (requirements !== null && met !== null && requirements > met) add('scope-gap',40,'attention',`${requirements-met} yêu cầu kỹ năng chưa đạt`,`${met}/${requirements} yêu cầu vị trí hiện tại đạt chuẩn; xem phân tích theo phòng ban.`, '/talent-analytics',source,'target');
    if (positive(full) && employees !== null && full <= employees) add('capacity',45,'attention',`${full}/${employees} nhân viên phân bổ từ 100%`,'Kiểm tra tải phân công ghi nhận hôm nay trước khi giao thêm việc. Không phải dự báo quá tải.','/talent-analytics',source,'briefcase-business');
    if (positive(free) && employees !== null && free <= employees) add('unallocated',90,'info',`${free}/${employees} nhân viên chưa có phân bổ hôm nay`,'Chỉ phản ánh phân công trong hệ thống, không khẳng định nhân viên đang rảnh.','/talent-analytics',source,'users-round');
  }
  return result.sort((a,b)=>a.priority-b.priority || a.id.localeCompare(b.id));
}

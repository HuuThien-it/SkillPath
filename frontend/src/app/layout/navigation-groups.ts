interface NavigationLink {
  path: string;
  label: string;
  icon: string;
  roles: readonly string[];
}

interface NavigationGroup {
  id: string;
  label: string;
  links: NavigationLink[];
}

const all = ['ADMIN', 'HR', 'MANAGER', 'EMPLOYEE'];
const team = ['HR', 'MANAGER'];
const employee = ['EMPLOYEE'];
const manager = ['MANAGER'];
const admin = ['ADMIN'];
const hr = ['HR'];
const workforce = ['HR', 'MANAGER', 'EMPLOYEE'];

export const NAVIGATION_GROUPS: NavigationGroup[] = [
  {id: 'overview', label: 'Tổng quan', links: [
    {path: '/dashboard', label: 'Tổng quan', icon: 'layout-dashboard', roles: workforce},
    {path: '/admin/dashboard', label: 'Tổng quan quản trị', icon: 'layout-dashboard', roles: admin}
  ]},
  {id: 'work', label: 'Trung tâm công việc', links: [
    {path: '/ai-copilot', label: 'AI Copilot', icon: 'lightbulb', roles: all},
    {path: '/work-center', label: 'Việc cần theo dõi', icon: 'clipboard-list', roles: all},
    {path: '/notifications', label: 'Thông báo', icon: 'bell', roles: all}
  ]},
  {id: 'people', label: 'Nhân sự', links: [
    {path: '/manager/employees', label: 'Quản lý nhân viên', icon: 'users-round', roles: manager},
    {path: '/hr/employees', label: 'Hồ sơ nhân viên', icon: 'contact', roles: hr},
    {path: '/people-search', label: 'Tìm kiếm nhân sự', icon: 'search', roles: team},
    {path: '/admin/departments', label: 'Quản lý phòng ban', icon: 'building-2', roles: admin},
    {path: '/admin/manager-assignments', label: 'Phân công Manager', icon: 'network', roles: admin}
  ]},
  {id: 'skills', label: 'Quản lý năng lực', links: [
    {path: '/skills', label: 'Danh mục kỹ năng', icon: 'library-big', roles: ['ADMIN', 'HR', 'EMPLOYEE']},
    {path: '/my-skills', label: 'Kỹ năng của tôi', icon: 'list-checks', roles: employee},
    {path: '/skill-matrix', label: 'Ma trận kỹ năng', icon: 'grid-3x3', roles: ['ADMIN', 'HR', 'MANAGER']},
    {path: '/positions', label: 'Khung năng lực', icon: 'layers', roles: hr},
    {path: '/positions', label: 'Khoảng cách kỹ năng', icon: 'target', roles: employee}
  ]},
  {id: 'review', label: 'Đánh giá và xét duyệt', links: [
    {path: '/approvals', label: 'Đánh giá kỹ năng', icon: 'clipboard-check', roles: manager},
    {path: '/approvals', label: 'Xét duyệt kỹ năng', icon: 'clipboard-check', roles: hr},
    {path: '/assessment-cycles', label: 'Chu kỳ đánh giá', icon: 'clipboard-list', roles: team},
    {path: '/assessment-cycles/mine', label: 'Chu kỳ đánh giá của tôi', icon: 'clipboard-list', roles: employee},
    {path: '/evidence', label: 'Chứng chỉ và minh chứng', icon: 'award', roles: employee}
  ]},
  {id: 'staffing', label: 'Dự án và phân bổ nhân sự', links: [
    {path: '/staffing/projects', label: 'Dự án nội bộ', icon: 'briefcase-business', roles: workforce},
    {path: '/staffing/dashboard', label: 'Tổng quan phân bổ nhân sự', icon: 'chart-no-axes-combined', roles: ['HR', 'ADMIN']},
    {path: '/staffing/assignments', label: 'Phân công nhân sự', icon: 'users-round', roles: team},
    {path: '/staffing/proposals', label: 'Đề xuất nhân sự', icon: 'clipboard-list', roles: hr},
    {path: '/staffing/my-proposals', label: 'Đề xuất của tôi', icon: 'clipboard-list', roles: manager},
    {path: '/staffing/me', label: 'Phân công của tôi', icon: 'list-checks', roles: employee},
    {path: '/projects', label: 'Lịch sử dự án', icon: 'briefcase-business', roles: employee}
  ]},
  {id: 'development', label: 'Đào tạo và phát triển', links: [
    {path: '/training', label: 'Tổng quan đào tạo', icon: 'graduation-cap', roles: admin},
    {path: '/training', label: 'Quản lý đào tạo', icon: 'graduation-cap', roles: hr},
    {path: '/training', label: 'Đào tạo đội ngũ', icon: 'graduation-cap', roles: manager},
    {path: '/training', label: 'Học tập của tôi', icon: 'graduation-cap', roles: employee},
    {path: '/manager/development', label: 'Phát triển năng lực', icon: 'trending-up', roles: manager},
    {path: '/hr/training', label: 'Nhu cầu đào tạo', icon: 'graduation-cap', roles: hr},
    {path: '/career-coach', label: 'Career Coach', icon: 'target', roles: employee},
    {path: '/roadmap', label: 'Lộ trình phát triển', icon: 'route', roles: employee},
    {path: '/job-recommendations', label: 'Gợi ý vị trí công việc', icon: 'lightbulb', roles: employee}
  ]},
  {id: 'reports', label: 'Báo cáo và phân tích', links: [
    {path: '/talent-intelligence', label: 'Talent Intelligence', icon: 'trending-up', roles: ['ADMIN', 'HR', 'MANAGER']},
    {path: '/talent-analytics', label: 'Phân tích nhân tài', icon: 'chart-no-axes-combined', roles: ['ADMIN', 'HR', 'MANAGER']},
    {path: '/manager/reports', label: 'Báo cáo năng lực nhân viên', icon: 'chart-no-axes-combined', roles: manager},
    {path: '/admin/audit', label: 'Nhật ký hoạt động', icon: 'clipboard-list', roles: admin}
  ]},
  {id: 'settings', label: 'Cài đặt', links: [
    {path: '/admin/users', label: 'Quản lý tài khoản', icon: 'users', roles: admin},
    {path: '/admin/security', label: 'Bảo mật', icon: 'shield-check', roles: admin}
  ]},
  {id: 'profile', label: 'Hồ sơ cá nhân', links: [
    {path: '/profile', label: 'Thông tin cá nhân', icon: 'circle-user-round', roles: all}
  ]}
];

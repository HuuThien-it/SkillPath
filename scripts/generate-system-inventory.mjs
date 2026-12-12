import {readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve, relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const source = path => readFileSync(resolve(root, path), 'utf8').replaceAll('\r\n', '\n');
const list = path => readdirSync(resolve(root, path), {recursive:true, withFileTypes:true})
  .filter(entry => entry.isFile())
  .map(entry => relative(root, resolve(entry.parentPath, entry.name)).replaceAll('\\', '/')).sort();
const frontend = list('frontend/src/app');
const backend = list('backend/src/main/java');
const migrations = list('db').filter(file => /^db\/\d\d_/.test(file));
const routeFile = 'frontend/src/app/app.routes.ts';
const roles = ['ADMIN','HR','MANAGER','EMPLOYEE'];

export function routes() {
  const text = source(routeFile);
  const matches = [...text.matchAll(/\bpath:\s*'([^']*)'/g)];
  return matches.map((match, index) => {
    const block = text.slice(match.index, matches[index + 1]?.index);
    const path = '/' + match[1];
    const component = block.match(/import\('\.\/([^']*)'\)/)?.[1];
    const title = block.match(/\btitle:\s*'([^']*)'/)?.[1].split(' | ')[0];
    const redirect = block.match(/\bredirectTo:\s*'([^']*)'/)?.[1];
    let allowed = roles;
    const hr = block.includes('[hrGuard]');
    const manager = block.includes('[managerGuard]');
    if (path === '/login' || path === '/forgot-password') allowed = ['GUEST'];
    else if (hr) allowed = ['HR'];
    else if (manager) allowed = ['MANAGER'];
    else if (block.includes('[adminGuard]')) allowed = ['ADMIN'];
    else if (block.includes('[employeeGuard]')) allowed = ['EMPLOYEE'];
    else if (block.includes('[approvalGuard]')) allowed = ['HR','MANAGER'];
    else if (path === '/skill-matrix') allowed = ['ADMIN','HR','MANAGER'];
    else if (path === '/positions') allowed = ['HR','EMPLOYEE'];
    else if (path === '/dashboard') allowed = ['HR','MANAGER','EMPLOYEE'];
    else if (block.includes('staffingGuard(')) allowed = [...block.match(/staffingGuard\(([^)]*)\)/)[1].matchAll(/'([^']+)'/g)].map(row=>row[1]);
    return {path, component, title, allowed, redirect};
  });
}

const groups = [
  ['AUTH','GUEST ADMIN HR MANAGER EMPLOYEE','Đăng nhập, Google, OTP, phiên, hồ sơ',
    '/login /forgot-password /profile','/api/auth /api/profile','user_accounts, user_profiles, google_login_links, password_reset_requests','Thông tin xác thực thuộc actor. OTP có hạn, giới hạn thử và dùng một lần.'],
  ['ADMIN','ADMIN','Quản trị, tài khoản, phòng ban, Onboarding, nhật ký',
    '/admin/dashboard /admin/users /admin/security /admin/departments /admin/manager-assignments /admin/audit','/api/admin /api/users /api/departments /api/manager-assignments','user_accounts, departments, employee_manager_assignments, admin_activity_log, manager_employee_scope','Bảo vệ ADMIN cuối. Manager cần đúng role, cùng phòng hoạt động hoặc cùng chưa xếp phòng.'],
  ['SKILL','ADMIN HR MANAGER EMPLOYEE','Danh mục, taxonomy, đề xuất và xác nhận kỹ năng',
    '/skills /my-skills /approvals','/api/skills /api/skill-taxonomy /api/my/skills /api/my/skill-requests /api/approvals','skills, skill_taxonomy_descriptions, skill_taxonomy_audit, skill_update_requests, skill_request_reviews, employee_skills','Cấp 1–5. Employee tự đánh giá, Manager đánh giá theo phạm vi, chỉ HR xác nhận cập nhật cấp chính thức.'],
  ['EVIDENCE','HR MANAGER EMPLOYEE','Upload, gắn đề xuất, xem và tải minh chứng',
    '/evidence /my-skills /approvals /hr/employees/:id /manager/employees/:id','/api/evidence','skill_evidence, skill_update_requests','PDF/JPG/PNG tối đa 5 MiB. Employee chỉ thao tác tệp của mình. Manager đọc trong scope.'],
  ['PEOPLE','HR MANAGER','Danh sách, hồ sơ, lọc, CSV, filter đã lưu',
    '/hr/employees /hr/employees/:id /manager/employees /manager/employees/:id /people-search','/api/hr/employees /api/manager/employees /api/people-search','user_accounts, user_profiles, employee_skills, employee_projects, people_search_filters, manager_employee_scope','Lọc scope rồi phân trang hoặc xuất. Filter cá nhân thuộc actor.'],
  ['REPORT','ADMIN HR MANAGER EMPLOYEE','Dashboard, phân tích năng lực, báo cáo và nhu cầu đào tạo',
    '/dashboard /admin/dashboard /hr/training /manager/development /manager/reports','/api/dashboard /api/admin/dashboard /api/hr/reports /api/hr/training-needs /api/manager/reports /api/manager/training-needs /api/my/dashboard','employee_skills, skill_update_requests, departments, career_roadmaps, employee_current_positions','Dùng cấp đã xác nhận. Tổng hợp đúng quyền trước khi tính.'],
  ['MATRIX','ADMIN HR MANAGER EMPLOYEE','Ma trận, coverage, rủi ro, phân trang, CSV',
    '/skill-matrix /positions','/api/skill-matrix /api/my/skills','employee_skills, skills, job_positions, manager_employee_scope','ADMIN xem tổng hợp. Employee xem dữ liệu của mình.'],
  ['CAREER','HR EMPLOYEE','Khung năng lực, Skill Gap, vị trí, khóa học, Roadmap',
    '/positions /roadmap /job-recommendations /hr/training','/api/positions /api/courses /api/roadmaps /api/employee-positions','job_positions, position_skill_requirements, employee_current_positions, skill_courses, career_roadmaps, career_roadmap_steps','FR-13 dùng yêu cầu đạt/tổng và ngưỡng 70% trước làm tròn. Snapshot Roadmap giữ nguyên khi khung thay đổi.'],
  ['ASSESS','HR MANAGER EMPLOYEE','Chu kỳ, thành viên, đánh giá, nhắc hạn',
    '/assessment-cycles /assessment-cycles/mine','/api/assessment-cycles','assessment_cycles, assessment_cycle_departments, assessment_cycle_members, assessment_cycle_reviews','HR tạo. Manager ghi trong phạm vi hiện hành. Employee xem chu kỳ cá nhân.'],
  ['PROJECT','EMPLOYEE HR MANAGER','Lịch sử tự khai và lịch sử nguồn Staffing',
    '/projects /hr/employees/:id /manager/employees/:id','/api/my/projects /api/hr/employees /api/manager/employees','employee_projects, employee_project_skills, staffing_project_history','Employee chỉ chỉnh mục tự khai. Lịch sử Staffing phát sinh khi hoàn thành phân công.'],
  ['STAFF','ADMIN HR MANAGER EMPLOYEE','Dự án, vai trò, matching, đề xuất, shortlist, phân công và lịch sử',
    '/staffing/projects /staffing/projects/:id /staffing/dashboard /staffing/proposals /staffing/my-proposals /staffing/assignments /staffing/me','/api/staffing','staffing_projects, staffing_roles, staffing_requirements, staffing_shortlist, staffing_proposals, staffing_proposal_events, staffing_assignments, staffing_assignment_events','HR quyết định. Manager đề xuất theo scope. Employee xem bản thân. Giới hạn suất và công suất 100%.'],
  ['WORK','ADMIN HR MANAGER EMPLOYEE','Hàng đợi công việc, điều hướng và vận hành',
    '/work-center','/api/work-center','notification_channel_delivery, skill_update_requests, staffing_proposals, assessment_cycles, user_accounts','Mỗi task phản ánh nguồn theo quyền. Đọc thông báo không hoàn thành công việc.'],
  ['NOTIFY','ADMIN HR MANAGER EMPLOYEE','Bell, phân trang, đếm, đánh dấu đã đọc, RabbitMQ, email',
    '/notifications','/api/notifications','notification_outbox, notification_channel_delivery, in_app_notifications, notification_delivery_errors','JWT xác định người nhận. Consumer idempotent. Workflow email có cờ riêng.']
];

function rest() {
  const rows = [];
  for (const file of backend) {
    const text = source(file);
    if (!/^@RestController\s*$/m.test(text)) continue;
    const classAt = text.search(/^(?:public )?(?:final )?class /m);
    if (classAt < 0) continue;
    const header = text.slice(0,classAt);
    const base = header.match(/@RequestMapping\("([^"]*)"/)?.[1] ?? '';
    const defaults = header.match(/@PreAuthorize\("([^"]*)"/)?.[1] ?? 'SecurityConfig / phương thức';
    const constants = Object.fromEntries([...text.matchAll(/\bString\s+(\w+)\s*=\s*"([^"]*has(?:Any)?Role[^"]*)";/g)].map(row=>[row[1],row[2]]));
    const pattern = /^\s+@(Get|Post|Put|Patch|Delete)Mapping(?:\(([^)]*)\))?(?:[ \t]*\n)((?:[ \t]+@[^\n]*\n)*)[ \t]*(?:public\s+)?[^\n(]*\b(\w+)\(/gm;
    for (const mapped of text.matchAll(pattern)) {
      const child = mapped[2]?.match(/"(\/[^"]*)"/)?.[1] ?? '';
      const approval = mapped[3].match(/@PreAuthorize\((.*)\)/)?.[1];
      const auth = approval ? (constants[approval] ?? approval.replace(/^"|"$/g,'')) : defaults;
      rows.push({method:mapped[1].toUpperCase(), path:base+child, file, handler:mapped[4], auth,
        line:text.slice(0,mapped.index).split('\n').length});
    }
  }
  return rows.sort((a,b)=>a.path.localeCompare(b.path)||a.method.localeCompare(b.method));
}

function actions() {
  return frontend.filter(file=> /\.(html|component\.ts)$/.test(file)).flatMap(file => {
    const text = source(file);
    const bindings = [...text.matchAll(/\((click|ngSubmit|change|selectedChange|dismissed|keydown(?:\.[a-z]+)?)\)\s*=\s*"([^"]+)"/g)];
    return bindings.map(match=>({file,event:match[1],action:match[2],line:text.slice(0,match.index).split('\n').length}));
  });
}
function safe(value) { return String(value).replaceAll('|','\\|').replaceAll('\n',' '); }
function location(file,line) { return '['+file.split('/').at(-1)+':'+line+'](../'+file+'#L'+line+')'; }

function inventory() {
  const foundRoutes=routes();
  const api=rest();
  const events=actions();
  const size=foundRoutes.filter(route=>route.title).length;
  const sections=[
    '# Kiểm kê chức năng SkillPath',
    'Trích xuất từ source trong worktree. Phụ lục là kiểm kê tĩnh và mức thực thi của từng bộ test nằm trong [TEST_REPORT.md](TEST_REPORT.md).',
    '**'+size+' route có màn hình**, **'+api.length+' phương thức và đường dẫn API**, **'+events.length+' binding thao tác**. Binding có thể dùng lại cùng handler trên nhiều màn hình.',
    '| Vai trò | Nhóm chức năng | Route có màn hình |\\n| --- | ---: | ---: |\\n'+roles.map(role=>'| '+role+' | '+groups.filter(group=>group[1].split(' ').includes(role)).length+' | '+foundRoutes.filter(route=>route.title&&route.allowed.includes(role)).length+' |').join('\n'),
    '## Nhóm chức năng và truy vết\\n\\n| ID | Vai trò | Module | Route | API | Bảng dữ liệu | Tiền điều kiện, quy tắc, kết quả mong đợi | Bằng chứng |\\n| --- | --- | --- | --- | --- | --- | --- | --- |\\n'+groups.map(group=>'| '+group.map(safe).join(' | ')+' | [QA](TEST_REPORT.md) |').join('\n'),
    '## Angular routes\\n\\n| Route | Vai trò | Màn hình / điều hướng | Component | Trạng thái kiểm kê |\\n| --- | --- | --- | --- | --- |\\n'+foundRoutes.map(route=>'| '+route.path+' | '+route.allowed.join(', ')+' | '+safe(route.title??(route.redirect?'→ /'+route.redirect:'Shell'))+' | '+(route.component?'['+route.component+'](../frontend/src/app/'+route.component+'.ts)':'Router')+' | SOURCE |').join('\n'),
    '## REST API\\n\\n| Thao tác | Nguồn | Handler | Quyền controller | Trạng thái kiểm kê |\\n| --- | --- | --- | --- | --- |\\n'+api.map(row=>'| '+row.method+' '+row.path+' | '+location(row.file,row.line)+' | '+row.handler+' | '+safe(row.auth)+' | SOURCE |').join('\n'),
    '## Thao tác giao diện\\n\\n| Nguồn | Sự kiện | Handler | Trạng thái kiểm kê |\\n| --- | --- | --- | --- |\\n'+events.map(row=>'| '+location(row.file,row.line)+' | '+row.event+' | '+safe(row.action)+' | SOURCE |').join('\n'),
    '## Cấu phần nền tảng\\n\\n- '+frontend.filter(file=>file.endsWith('.component.ts')).length+' Angular components và '+frontend.filter(file=>file.endsWith('.service.ts')).length+' services.\\n- '+backend.filter(file=>file.endsWith('Repository.java')).length+' lớp kho dữ liệu theo tên file.\\n- Bộ lịch gồm AssessmentReminders, NotificationPublisher và NotificationWorker. NotificationConsumers nhận hai kênh in-app và email.\\n- '+migrations.length+' migration. Định nghĩa PK/FK/index/view/trigger nằm trong từng tệp SQL.',
    '| Tệp migration | Đối tượng khai báo |\\n| --- | --- |\\n'+migrations.map(file=> {
      const defs=[...source(file).matchAll(/^\s*(?:CREATE(?: SQL SECURITY INVOKER)? (?:TABLE|VIEW|TRIGGER)(?: IF NOT EXISTS)?|ALTER TABLE)\s+(\w+)/gm)].map(match=>match[1]);
      return '| ['+file+'](../'+file+') | '+[...new Set(defs)].join(', ')+' |';
    }).join('\n')
  ];
  return sections.join('\n\n').replaceAll('\\n','\n')+'\n';
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const out = inventory();
  if (process.argv.includes('--write')) writeFileSync(resolve(root,'docs/FUNCTION_INVENTORY.md'),out,'utf8');
  else process.stdout.write(out);
}

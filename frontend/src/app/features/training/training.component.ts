import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom, fromEvent, map, merge, Observable, of, timer } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { MetricComponent } from '../../shared/metric.component';
import { AvatarComponent } from '../../shared/avatar.component';
import { IconComponent } from '../../shared/icon.component';
import { TrainingRecognitionComponent } from './training-recognition.component';
import { SearchableComboboxComponent, SearchOption } from '../../shared/searchable-combobox.component';

type Status = 'ASSIGNED' | 'IN_PROGRESS' | 'PENDING_COMPLETION' | 'COMPLETED' | 'CANCELLED';
type Action = 'submit' | 'confirm' | 'return' | 'cancel';
interface LearningTask { id: number; sequenceNo: number; title: string; objective: string; status: 'PENDING' | 'SUBMITTED' | 'ACCEPTED' | 'RETURNED'; resultText: string | null; evidenceUrl: string | null; reviewReason: string | null; updatedAt: string; }
interface TaskPage { items: LearningTask[]; version: number; enrollmentStatus: Status; }
interface TaskEvent { id: number; actorName: string; previousStatus: string; newStatus: string; resultText: string | null; evidenceUrl: string | null; reason: string | null; occurredAt: string; }
interface Enrollment {
  id: number; employeeId: number; employeeName: string; employeeActive: boolean;
  courseId: number; courseTitle: string; skillId: number; skillName: string; targetLevel: number;
  resourceUrl: string | null; dueOn: string | null; status: Status; progress: number; version: number;
  assignedAt: string; updatedAt: string; completedAt: string | null; overdue: boolean;
}
interface Summary { total: number; assigned: number; inProgress: number; pendingCompletion: number; completed: number; cancelled: number; overdue: number; }
interface Page { items: Enrollment[]; total: number; page: number; size: number; }
interface EmployeeOption { id: number; name: string; username: string; }
interface CourseOption { id: number; title: string; skillName: string; targetLevel: number; }
interface History { id: number; actorName: string; action: string; previousStatus: Status | null; newStatus: Status; previousProgress: number | null; newProgress: number; reason: string | null; occurredAt: string; }

@Component({
  selector: 'app-training',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MetricComponent, AvatarComponent, IconComponent, SearchableComboboxComponent, TrainingRecognitionComponent],
  templateUrl: './training.component.html',
  styleUrl: './training.component.css'
})
export class TrainingComponent {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly destroy = inject(DestroyRef);
  readonly role = computed(() => this.auth.user()?.role);
  readonly title = computed(() => ({ADMIN: 'Tổng quan đào tạo', HR: 'Quản lý đào tạo', MANAGER: 'Đào tạo đội ngũ', EMPLOYEE: 'Học tập của tôi'}[this.role() ?? 'EMPLOYEE']));
  readonly summary = signal<Summary | null>(null);
  readonly data = signal<Page | null>(null);
  readonly loading = signal(false);
  readonly mutating = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly historyError = signal('');
  readonly selected = signal<Enrollment | null>(null);
  readonly history = signal<History[]>([]);
  readonly historyLoading = signal(false);
  readonly historyPage = signal(0);
  readonly historyOpen = signal(false);
  readonly taskPage = signal<TaskPage | null>(null);
  readonly tasksLoading = signal(false);
  readonly tasksError = signal('');
  readonly taskLabels: Record<LearningTask['status'], string> = {PENDING:'Chưa nộp',SUBMITTED:'Chờ Manager đánh giá',ACCEPTED:'Đã chấp nhận',RETURNED:'Cần bổ sung'};
  readonly approvedTasks = computed(() => this.taskPage()?.items.filter(task => task.status==='ACCEPTED') ?? []);
  readonly pendingReviewCount = computed(() => this.taskPage()?.items.filter(task => task.status==='SUBMITTED').length ?? 0);
  readonly returnedCount = computed(() => this.taskPage()?.items.filter(task => task.status==='RETURNED').length ?? 0);
  taskStatusLabel(status: string): string { return this.taskLabels[status as LearningTask['status']] ?? status; }
  readonly canAssign = computed(() => this.role()==='HR' || this.role()==='MANAGER');
  readonly taskEditor = signal<LearningTask | null>(null);
  readonly taskEvents = signal<TaskEvent[]>([]);
  readonly taskEventsLoading = signal(false);
  readonly taskEventsError = signal('');
  readonly taskEventsId = signal<number | null>(null);
  readonly taskEventsPage = signal(0);
  private taskRequest = 0;
  private taskEventsRequest = 0;
  taskDefinitions = [{title:'',objective:''},{title:'',objective:''}];
  taskResult = '';
  taskEvidence = '';
  taskReviewReason = '';
  returnTaskId: number | null = null;
  readonly selectedEmployee = signal<SearchOption | null>(null);
  readonly selectedCourse = signal<SearchOption | null>(null);
  readonly searchEmployees = (query: string, page: number): Observable<{items: SearchOption[]; more: boolean}> => {
    if (page > 0) return of({items: [], more: false});
    return this.http.get<EmployeeOption[]>('/api/training/options/employees', {params: {q: query}}).pipe(
      map(rows => ({items: rows.map(row => ({id: row.id, fullName: row.name,
        username: row.username, departmentName: null})), more: false})));
  };
  readonly searchCourses = (query: string, page: number): Observable<{items: SearchOption[]; more: boolean}> => {
    if (page > 0) return of({items: [], more: false});
    return this.http.get<CourseOption[]>('/api/training/options/courses', {params: {q: query}}).pipe(
      map(rows => ({items: rows.map(row => ({id: row.id, fullName: row.title,
        username: `${row.skillName} · Cấp ${row.targetLevel}/5`, departmentName: null})), more: false})));
  };
  selectEmployee(value: SearchOption | null): void {
    this.selectedEmployee.set(value); this.employeeId = value?.id ?? null;
  }
  selectCourse(value: SearchOption | null): void {
    this.selectedCourse.set(value); this.courseId = value?.id ?? null;
  }
  readonly statuses: Status[] = ['ASSIGNED','IN_PROGRESS','PENDING_COMPLETION','COMPLETED','CANCELLED'];
  readonly statusLabels: Record<Status,string> = {ASSIGNED:'Đã phân công',IN_PROGRESS:'Đang học',PENDING_COMPLETION:'Chờ xác nhận',COMPLETED:'Đã hoàn thành',CANCELLED:'Đã hủy'};
  readonly historyLabels: Record<string,string> = {ASSIGN:'Phân công',PROGRESS:'Cập nhật tiến độ',SUBMIT:'Gửi hoàn thành',CONFIRM:'Xác nhận hoàn thành',RETURN:'Yêu cầu bổ sung',CANCEL:'Hủy đào tạo'};
  readonly actionLabels: Record<Action,string> = {submit:'Gửi yêu cầu hoàn thành cho Manager',confirm:'Xác nhận hoàn thành đào tạo',return:'Trả lại một nhiệm vụ',cancel:'Hủy lượt học'};
  readonly completionRate = computed(() => { const s = this.summary(); const denominator = s ? s.total - s.cancelled : 0; return s && denominator > 0 ? Math.round(100*s.completed/denominator) + '%' : '—'; });
  readonly actions = computed<Action[]>(() => {
    const item = this.selected(), page = this.taskPage();
    if (!item || item.status==='COMPLETED' || item.status==='CANCELLED') return [];
    const ready = !!page && page.version===item.version && page.enrollmentStatus===item.status && page.items.length>=2 && page.items.every(task => task.status==='ACCEPTED');
    if (this.role()==='EMPLOYEE' && item.employeeActive && item.status==='IN_PROGRESS' && ready) return ['submit'];
    if (this.role()==='MANAGER') {
      if (item.status==='PENDING_COMPLETION' && item.employeeActive && ready) return ['confirm','return','cancel'];
      return ['cancel'];
    }
    if (this.role()==='HR') return ['cancel'];
    return [];
  });
  readonly learningOpen = computed(() => {
    const item=this.selected(), page=this.taskPage();
    return !!item && !!page && item.employeeActive && page.version===item.version && page.enrollmentStatus===item.status &&
      (item.status==='ASSIGNED'||item.status==='IN_PROGRESS');
  });
  definitionsValid(): boolean {
    return this.taskDefinitions.length>=2 && this.taskDefinitions.length<=12 && this.taskDefinitions.every(t=>t.title.trim().length>0&&t.objective.trim().length>0);
  }
  addDefinition(): void { if (this.taskDefinitions.length<12) this.taskDefinitions.push({title:'',objective:''}); }
  removeDefinition(index:number): void { if (this.taskDefinitions.length>2) this.taskDefinitions.splice(index,1); }
  q = '';
  status: Status | '' = '';
  private appliedQ = '';
  private appliedStatus: Status | '' = '';
  employeeId: number | null = null;
  courseId: number | null = null;
  dueOn = '';
  assignReason = '';
  action: Action | '' = '';
  reason = '';
  private historyRequest = 0;
  private readonly route = inject(ActivatedRoute);
  private linkSequence = 0;
  private viewRevision = 0;
  private liveBusy = false;
  private destroyed = false;
  readonly remoteChange = signal(false);
  readonly liveError = signal('');
  readonly lastSync = signal<Date | null>(null);

  statusLabel(item: Enrollment): string {
    if (item.status==='IN_PROGRESS' && item.progress===100) return 'Chờ nhân viên gửi hoàn thành';
    if (item.status==='PENDING_COMPLETION') return 'Chờ Manager xác nhận';
    return this.statusLabels[item.status];
  }
  private hasDraft(): boolean {
    return !!this.taskEditor() || !!this.reason.trim() || this.returnTaskId!==null;
  }
  private draftFingerprint(): string {
    return JSON.stringify([this.taskEditor()?.id??null,this.taskResult,this.taskEvidence,this.taskReviewReason,this.action,this.reason,this.returnTaskId]);
  }
  private syncAction(): void {
    const choices=this.actions();
    if (!choices.includes(this.action as Action)) this.action=choices.find(choice=>choice!=='cancel') ?? '';
  }
  async refreshNow(): Promise<void> {
    if (this.loading() || this.mutating() || this.liveBusy) return;
    if (this.hasDraft() && !window.confirm('Tải lại chi tiết sẽ bỏ nội dung thao tác chưa gửi. Tiếp tục?')) return;
    await this.refreshLive(true);
  }
  private async refreshLive(force=false): Promise<void> {
    if (this.destroyed || this.liveBusy || this.loading() || this.mutating() || (!force && document.hidden)) return;
    const revision=this.viewRevision, role=this.role(), item=this.selected(), page=this.data()?.page??0;
    const draftAtStart=this.draftFingerprint();
    if (!role) return;
    const current=()=>!this.destroyed && revision===this.viewRevision && role===this.role() && !this.loading() && !this.mutating();
    this.liveBusy=true;
    try {
      const params=new HttpParams().set('page',page).set('size',20).set('q',this.appliedQ);
      const [summary,data]=await Promise.all([
        this.request(this.http.get<Summary>('/api/training/summary')),
        role==='ADMIN'?Promise.resolve(null):this.request(this.http.get<Page>('/api/training/enrollments',{params:this.appliedStatus?params.set('status',this.appliedStatus):params}))
      ]);
      if (!current()) return;
      this.summary.set(summary); this.data.set(data); this.lastSync.set(new Date()); this.liveError.set('');
      if (!item) return;
      // Read through the scoped detail endpoint when the row is outside the current filter/page.
      let latest: Enrollment;
      try {
        latest=data?.items.find(row=>row.id===item.id) ?? await this.request(this.http.get<Enrollment>(`/api/training/enrollments/${item.id}`));
      } catch(e) {
        if (!current()) return;
        if (e instanceof HttpErrorResponse && (e.status===403||e.status===404)) {
          this.closeDetails(); this.error.set('Bạn không còn quyền xem lượt học này.'); return;
        }
        throw e;
      }
      if (!current()) return;
      const changed=latest.version!==item.version || latest.status!==item.status || latest.employeeActive!==item.employeeActive || latest.progress!==item.progress;
      if (!force && !changed && !this.remoteChange()) return;
      if (this.hasDraft() && (!force || this.draftFingerprint()!==draftAtStart)) {
        if (changed || this.remoteChange()) this.remoteChange.set(true);
        return;
      }
      const keepHistory = this.historyOpen();
      this.closeDetails();
      this.historyOpen.set(keepHistory);
      this.selected.set(latest); this.reason=''; this.returnTaskId=null; this.action='';
      this.syncAction();
      await Promise.all([this.historyOpen() ? this.loadHistory(0) : Promise.resolve(),this.loadTasks()]);
    } catch(e) {
      if (current()) this.liveError.set('Chưa đồng bộ được dữ liệu. Hệ thống sẽ thử lại; bạn cũng có thể bấm Tải lại.');
    } finally { this.liveBusy=false; }
  }

  constructor() {
    this.destroy.onDestroy(()=>{this.destroyed=true; this.viewRevision++;});
    void this.initialize();
    merge(timer(5000,5000),fromEvent(window,'focus'),fromEvent(document,'visibilitychange'))
      .pipe(takeUntilDestroyed(this.destroy)).subscribe(()=>{void this.refreshLive();});
  }
  private async initialize(): Promise<void> {
    await this.load(0);
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroy)).subscribe(params => {
      const raw=params.get('enrollmentId');
      const sequence=++this.linkSequence;
      if (!raw || !/^\d+$/.test(raw) || this.role()==='ADMIN') return;
      const id=Number(raw);
      if (!Number.isSafeInteger(id) || id<=0) return;
      void this.openLinked(id,sequence);
    });
  }
  private async openLinked(id:number, sequence:number): Promise<void> {
    try {
      const item=await this.request(this.http.get<Enrollment>(`/api/training/enrollments/${id}`));
      if (sequence!==this.linkSequence || this.mutating() || this.loading()) return;
      this.closeDetails(); this.openDetails(item);
      requestAnimationFrame(() => document.querySelector('.training-details')?.scrollIntoView({block:'start'}));
    } catch(e) { if (sequence===this.linkSequence) this.error.set(this.failure(e)); }
  }

  private request<T>(source: Observable<T>): Promise<T> { return firstValueFrom(source.pipe(takeUntilDestroyed(this.destroy))); }
  private failure(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status===409) return 'Dữ liệu hoặc trạng thái đã thay đổi, lượt học bị trùng hoặc tài khoản/khóa học không còn hợp lệ. Hãy tải lại.';
      if (error.status===400) return 'Thông tin không hợp lệ. Kiểm tra tiến độ, hạn học và lý do.';
      if (error.status===403 || error.status===404) return 'Không tìm thấy dữ liệu hoặc bạn không còn quyền truy cập.';
      if (error.status===0) return 'Không thể kết nối máy chủ.';
    }
    return 'Không thể xử lý dữ liệu đào tạo. Vui lòng thử lại.';
  }

  applyFilters(): void { this.appliedQ=this.q.trim(); this.appliedStatus=this.status; void this.load(0); }
  async load(page = this.data()?.page ?? 0): Promise<void> {
    if (this.loading()) return;
    this.viewRevision++; this.loading.set(true); this.error.set('');
    this.closeDetails();
    try {
      const params = new HttpParams().set('page',page).set('size',20).set('q',this.appliedQ);
      const [summary, data] = await Promise.all([
        this.request(this.http.get<Summary>('/api/training/summary')),
        this.role()==='ADMIN' ? Promise.resolve(null) : this.request(this.http.get<Page>('/api/training/enrollments', {params:this.appliedStatus ? params.set('status',this.appliedStatus):params}))
      ]);
      this.summary.set(summary); this.data.set(data); this.lastSync.set(new Date()); this.liveError.set('');
    } catch (e) { this.summary.set(null); this.data.set(null); this.error.set(this.failure(e)); }
    finally { this.loading.set(false); }
  }

  async assign(): Promise<void> {
    if (this.mutating() || !this.employeeId || !this.courseId || !this.canAssign() || !this.definitionsValid()) return;
    this.viewRevision++; this.mutating.set(true); this.error.set(''); this.notice.set('');
    try {
      await this.request(this.http.post<Enrollment>('/api/training/enrollments',{employeeId:this.employeeId,courseId:this.courseId,dueOn:this.dueOn||null,reason:this.assignReason.trim()||null,tasks:this.taskDefinitions.map(t=>({title:t.title.trim(),objective:t.objective.trim()}))}));
      this.notice.set('Đã phân công khóa học.'); this.assignReason=''; this.dueOn=''; this.selectCourse(null); this.selectEmployee(null); this.taskDefinitions=[{title:'',objective:''},{title:'',objective:''}];
      await this.load(0);
    } catch(e) { this.error.set(this.failure(e)); }
    finally { this.mutating.set(false); }
  }

  pageContains(id:number): boolean { return !!this.data()?.items.some(row=>row.id===id); }

  openDetails(item: Enrollment): void {
    if (this.mutating() || this.loading()) return;
    this.closeDetails(); this.error.set(''); this.notice.set(''); this.selected.set(item); this.syncAction();
    this.reason=''; this.returnTaskId=null; void this.loadTasks();
    requestAnimationFrame(()=>document.querySelector('.training-details')?.scrollIntoView({block:'start'}));
  }
  closeDetails(): void {
    this.viewRevision++; this.remoteChange.set(false); this.historyOpen.set(false); this.historyPage.set(0); this.historyRequest++; this.taskRequest++; this.taskEventsRequest++; this.taskPage.set(null); this.taskEditor.set(null); this.taskEventsId.set(null); this.taskEvents.set([]); this.tasksLoading.set(false); this.tasksError.set(''); this.selected.set(null); this.history.set([]); this.historyError.set(''); this.historyLoading.set(false); this.action='';
  }
  toggleHistory(): void {
    if (!this.selected()) return;
    if (this.historyOpen()) {
      this.historyOpen.set(false); this.historyRequest++; this.historyLoading.set(false);
      return;
    }
    this.historyOpen.set(true); void this.loadHistory(0);
  }
  async loadHistory(page: number): Promise<void> {
    const item=this.selected(); if (!item || !this.historyOpen() || page<0) return;
    const requestId=++this.historyRequest; this.historyLoading.set(true); this.historyError.set('');
    try {
      const result=await this.request(this.http.get<History[]>(`/api/training/enrollments/${item.id}/history`,{params:{page}}));
      if (requestId===this.historyRequest) { this.history.set(result); this.historyPage.set(page); }
    } catch (e) { if (requestId===this.historyRequest) { this.history.set([]); this.historyError.set(this.failure(e)); } }
    finally { if (requestId===this.historyRequest) this.historyLoading.set(false); }
  }
  async loadTasks(): Promise<void> {
    const item=this.selected(); if (!item) return;
    const requestId=++this.taskRequest; this.tasksLoading.set(true); this.tasksError.set('');
    try {
      const result=await this.request(this.http.get<TaskPage>(`/api/training/enrollments/${item.id}/tasks`));
      if(requestId===this.taskRequest) {
        this.taskPage.set(result);
        if (result.version!==item.version || result.enrollmentStatus!==item.status) {
          this.remoteChange.set(true);
          this.tasksError.set('Lượt học đã thay đổi. Dữ liệu sẽ được đồng bộ lại.');
        }
        this.syncAction();
      }
    } catch(e) { if(requestId===this.taskRequest) { this.taskPage.set(null); this.tasksError.set(this.failure(e)); } }
    finally { if(requestId===this.taskRequest) this.tasksLoading.set(false); }
  }
  toggleTaskEvents(task: LearningTask): void {
    if (this.taskEventsId()===task.id) {
      this.taskEventsRequest++; this.taskEventsId.set(null); this.taskEvents.set([]);
      this.taskEventsLoading.set(false); this.taskEventsError.set(''); return;
    }
    void this.loadTaskEvents(task);
  }
  async loadTaskEvents(task:LearningTask,page=0): Promise<void> {
    const item=this.selected(); if (!item) return;
    const requestId=++this.taskEventsRequest; this.taskEventsId.set(task.id); this.taskEvents.set([]); this.taskEventsLoading.set(true); this.taskEventsError.set('');
    try {
      const events=await this.request(this.http.get<TaskEvent[]>(`/api/training/enrollments/${item.id}/tasks/${task.id}/history`,{params:{page}}));
      if (requestId===this.taskEventsRequest) { this.taskEvents.set(events); this.taskEventsPage.set(page); }
    } catch(e) { if(requestId===this.taskEventsRequest) this.taskEventsError.set(this.failure(e)); }
    finally { if(requestId===this.taskEventsRequest) this.taskEventsLoading.set(false); }
  }
  editTask(task:LearningTask): void {
    if(this.mutating()||this.remoteChange()||!this.learningOpen()) return;
    this.taskEditor.set(task); this.taskResult=task.resultText??''; this.taskEvidence=task.evidenceUrl??''; this.taskReviewReason='';
  }
  async saveTask(): Promise<void> {
    const item=this.selected(), task=this.taskEditor();
    if(!item||!task||this.remoteChange()||this.role()!=='EMPLOYEE'||!this.learningOpen()||this.taskResult.trim().length<20||this.taskResult.trim().length>2000) return;
    await this.mutate(this.http.put<Enrollment>(`/api/training/enrollments/${item.id}/tasks/${task.id}/result`,
      {version:item.version,result:this.taskResult.trim(),evidenceUrl:this.taskEvidence.trim()||null}));
  }
  async reviewTask(accepted:boolean): Promise<void> {
    const item=this.selected(), task=this.taskEditor();
    if(!item||!task||this.remoteChange()||this.role()!=='MANAGER'||!this.learningOpen()||(!accepted&&!this.taskReviewReason.trim())) return;
    await this.mutate(this.http.post<Enrollment>(`/api/training/enrollments/${item.id}/tasks/${task.id}/review`,
      {version:item.version,accepted,reason:this.taskReviewReason.trim()||null}));
  }
  async perform(): Promise<void> {
    const item=this.selected(), action=this.action;
    if (!item || !action || this.mutating() || this.remoteChange() || !this.actions().includes(action)) return;
    if ((action==='return'||action==='cancel') && !this.reason.trim()) { this.error.set('Vui lòng nhập lý do.'); return; }
    if(action==='return'&&!this.returnTaskId) { this.error.set('Chọn nhiệm vụ cần bổ sung.'); return; }
    await this.mutate(this.http.post<Enrollment>(`/api/training/enrollments/${item.id}/${action}`,
      {version:item.version,reason:this.reason.trim()||null,taskId:action==='return'?this.returnTaskId:null}));
  }
  private async mutate(request:Observable<Enrollment>): Promise<void> {
    const item=this.selected(); if(!item||this.mutating()||this.remoteChange())return;
    this.viewRevision++; this.mutating.set(true); this.error.set(''); this.notice.set('');
    try {
      const updated=await this.request(request);
      const keepHistory = this.historyOpen();
      this.notice.set('Đã cập nhật kết quả đào tạo.'); await this.load();
      const refreshed=this.data()?.items.find(row=>row.id===item.id) ?? updated;
      if(refreshed){
        this.selected.set(refreshed); this.action=''; this.reason=''; this.returnTaskId=null;
        this.historyOpen.set(keepHistory);
        if (keepHistory) void this.loadHistory(0);
        void this.loadTasks();
      }
    } catch(e) { this.error.set(this.failure(e)); }
    finally { this.mutating.set(false); }
  }
}

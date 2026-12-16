import { DrillKind, DrillSelection, drillLabels, drillRows } from './analytics-drilldown';
import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { Subscription } from 'rxjs';
import { AnalyticsDonutComponent } from '../../shared/analytics-donut.component';
import { MotionNumberComponent } from '../../shared/motion-number.component';
import { analyticsWorkbook, ExcelSheet } from '../../shared/report-workbook';
import { displayDate } from './analytics-presentation';
import { DatePickerComponent } from '../../shared/date-picker/date-picker.component';
import { businessToday } from '../../shared/date-picker/date-only';
import { AuthService } from '../../core/services/auth.service';

interface Department {
  id: number; name: string; employees: number; employeesWithFramework: number;
  requirements: number; met: number; trainingAssigned: number; trainingCompleted: number;
  trainingCancelled: number; trainingPendingRecognition: number; trainingRecognized: number;
  unallocated: number; partiallyAllocated: number; fullyAllocated: number; allocation: number;
}
interface Gap { skillId: number; skill: string; requiredLevel: number; demand: number; missing: number; holders: number; }
interface Report { asOf: string; from: string; to: string; departmentId: number;
  departmentOptions: {id: number; name: string}[]; departments: Department[]; gaps: Gap[]; }
type Count = Exclude<keyof Department, 'id' | 'name'>;
@Component({
  selector: 'sp-talent-analytics', imports: [FormsModule, RouterLink, DecimalPipe, AnalyticsDonutComponent, DatePickerComponent, MotionNumberComponent],
  templateUrl: './talent-analytics.component.html', styleUrl: './talent-analytics.component.css'
})
export class TalentAnalyticsComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly destroy = inject(DestroyRef);
  readonly role = inject(AuthService).user()?.role;
  readonly report = signal<Report | null>(null);
  readonly options = signal<Report['departmentOptions']>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  private request?: Subscription;
  department = -1;
  from = ''; to = '';
  readonly today = businessToday();
  readonly totals = computed(() => {
    const rows = this.report()?.departments ?? [];
    const sum = (key: Count) => rows.reduce((acc, row) => acc + row[key], 0);
    return { employees: sum('employees'), framework: sum('employeesWithFramework'), requirements: sum('requirements'),
      met: sum('met'), assigned: sum('trainingAssigned'), completed: sum('trainingCompleted'), cancelled: sum('trainingCancelled'),
      pending: sum('trainingPendingRecognition'), recognized: sum('trainingRecognized'), free: sum('unallocated'),
      partial: sum('partiallyAllocated'), full: sum('fullyAllocated'), allocation: sum('allocation') };
  });
  readonly displayDate = displayDate;
  readonly drilldown = signal<DrillSelection | null>(null);
  readonly drillTitle = computed(() => { const s=this.drilldown();return s ? drillLabels[s.kind][s.index] : ''; });
  readonly drillData = computed(() => { const s=this.drilldown();const r=this.report();return s && r ? drillRows(r.departments,s) : []; });
  readonly drillUnit = computed(() => this.drilldown()?.kind==='competency' ? 'yêu cầu' : this.drilldown()?.kind==='training' ? 'lượt học' : 'nhân viên');
  selectDrill(kind:DrillKind,index:number|null):void {
    if (index===null) { if(this.drilldown()?.kind===kind)this.drilldown.set(null); return; }
    if(index>=0 && index<drillLabels[kind].length)this.drilldown.set({kind,index});
  }
  filterDepartment(id:number):void { if(this.options().some(d=>d.id===id)){this.department=id;this.load();} }

  readonly trainingSlices = computed(() => {
    const t = this.totals();
    return [ { label: 'Hoàn thành', count: t.completed, color: '#24855e' },
      { label: 'Đang xử lý', count: t.assigned-t.completed-t.cancelled, color: '#7951e8' },
      { label: 'Đã hủy', count: t.cancelled, color: '#858394' } ];
  });
  readonly capacitySlices = computed(() => {
    const t = this.totals();
    return [ { label: 'Chưa phân bổ', count: t.free, color: '#24855e' },
      { label: 'Phân bổ một phần', count: t.partial, color: '#7951e8' },
      { label: 'Đủ tải ≥100%', count: t.full, color: '#d97706' } ];
  });
  readonly competencySlices = computed(() => {
    const t = this.totals();
    return [ { label: 'Đạt yêu cầu', count: t.met, color: '#7951e8' },
      { label: 'Chưa đạt', count: t.requirements-t.met, color: '#d97706' } ];
  });
  ngOnInit(): void { this.load(); }
  percent(n: number, d: number): number { return d > 0 ? Math.max(0, Math.min(100, 100*n/d)) : 0; }
  rate(n: number, d: number): string { return d > 0 ? this.percent(n,d).toFixed(1).replace('.', ',')+'%' : '—'; }
  load(): void {
    this.request?.unsubscribe();
    this.loading.set(true); this.error.set(''); this.report.set(null); this.drilldown.set(null);
    const params: Record<string, string> = { departmentId: String(this.department) };
    if (this.from) params['from'] = this.from;
    if (this.to) params['to'] = this.to;
    this.request = this.http.get<Report>('/api/talent-analytics', {params}).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: data => { this.report.set(data); this.options.set(data.departmentOptions); this.from = data.from; this.to = data.to; this.loading.set(false); },
      error: error => { this.error.set(error.status === 404 ? 'Phòng ban không còn thuộc phạm vi quản lý. Hãy đặt lại bộ lọc.' : error.status === 400 ? 'Khoảng ngày không hợp lệ. Chọn tối đa 366 ngày và không vượt ngày hiện tại.' : 'Không thể tải báo cáo. Vui lòng thử lại.'); this.loading.set(false); }
    });
  }
  reset(): void { this.department = -1; this.from = ''; this.to = ''; this.load(); }
  exportExcel(kind: 'department' | 'gap'): void {
    const data = this.report(); if (!data || this.loading()) return;
    const scope = data.departmentId === -1 ? 'Tất cả trong phạm vi' : data.departmentOptions.find(x=>x.id===data.departmentId)?.name ?? 'Phòng ban đã chọn';
    const dept = {label:'Phòng ban', width:36};
    const pct = (n:number,d:number) => d>0 ? n/d : null;
    const sheets: ExcelSheet[] = kind==='department' ? [
      {name:'Năng lực',title:'SKILLPATH | ĐÁP ỨNG NĂNG LỰC',columns:[dept,
        {label:'Nhân viên hoạt động',width:19},{label:'Có khung yêu cầu',width:18},{label:'Yêu cầu kỹ năng',width:19},{label:'Đạt yêu cầu',width:16},{label:'Tỷ lệ đáp ứng',width:18,format:'percent'}],
        rows:data.departments.map(d=>[d.name,d.employees,d.employeesWithFramework,d.requirements,d.met,pct(d.met,d.requirements)])},
      {name:'Đào tạo',title:'SKILLPATH | KẾT QUẢ ĐÀO TẠO',columns:[dept,
        {label:'Lượt phân công',width:18},{label:'Hoàn thành',width:16},{label:'Đang xử lý',width:16},{label:'Đã hủy',width:13},{label:'Chờ công nhận',width:19},{label:'Đã công nhận',width:18},{label:'Tỷ lệ hoàn thành',width:19,format:'percent'}],
        rows:data.departments.map(d=>[d.name,d.trainingAssigned,d.trainingCompleted,d.trainingAssigned-d.trainingCompleted-d.trainingCancelled,d.trainingCancelled,d.trainingPendingRecognition,d.trainingRecognized,pct(d.trainingCompleted,d.trainingAssigned)])},
      {name:'Phân bổ nhân sự',title:'SKILLPATH | CÔNG SUẤT NHÂN SỰ',columns:[dept,
        {label:'Nhân viên hoạt động',width:19},{label:'Chưa phân bổ',width:17},{label:'Phân bổ một phần',width:19},{label:'Đủ tải ≥100%',width:16},{label:'Tổng phân bổ (% cộng dồn)',width:22},{label:'Phân bổ bình quân',width:21,format:'percent'}],
        rows:data.departments.map(d=>[d.name,d.employees,d.unallocated,d.partiallyAllocated,d.fullyAllocated,d.allocation,pct(d.allocation,100*d.employees)])}
    ] : [{name:'Khoảng trống kỹ năng',title:'SKILLPATH | 20 NHÓM KỸ NĂNG ƯU TIÊN',columns:[
      {label:'Kỹ năng',width:36},{label:'Cấp yêu cầu (1–5)',width:20},{label:'Nhu cầu',width:16},{label:'Còn thiếu',width:16},{label:'Nhân viên đạt cấp trong phạm vi',width:29}],
      rows:data.gaps.map(g=>[g.skill,g.requiredLevel,g.demand,g.missing,g.holders])}];
    try {
      const bytes=analyticsWorkbook({asOf:data.asOf,from:data.from,to:data.to,scope},sheets);
      const blob=new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
      this.download(blob,`skillpath-${kind}-${displayDate(data.asOf)}.xlsx`);
      this.exportError.set('');
    } catch {
      this.exportError.set('Không thể tạo báo cáo Excel. Vui lòng thử lại.');
    }
  }
  readonly exportError=signal('');
  private download(blob: Blob, filename: string): void {
    const url=URL.createObjectURL(blob); const link=document.createElement('a'); link.href=url; link.download=filename;
    document.body.appendChild(link); link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
}

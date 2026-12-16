import { DashboardDonutsComponent, DashboardChart } from '../../shared/dashboard-donuts.component';
import { MetricComponent } from '../../shared/metric.component';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { DashboardHubComponent } from '../dashboard/dashboard-hub.component';
import { SmartInsightsComponent } from '../../shared/smart-insights.component';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom, forkJoin, of } from 'rxjs';
import { downloadLegacyExcel } from '../../shared/legacy-report';
import { Position, hrParams } from '../hr/hr-api';

interface Metrics {
  confirmed: number;
  pendingManager: number;
  pendingHr: number;
  evidenceRequested?: number;
  approved: number;
  rejected: number;
  missing: number;
  roadmaps: number;
  completed: number;
  progress: number | null;
}

interface Summary extends Metrics { employees: number; active: number; }
interface Group { id: number | null; name: string | null; metrics: Summary; }
interface Employee extends Metrics { id: number; name: string; position: string | null; department: string | null; }
interface Report { summary: Summary; departments: Group[]; positions: Group[]; employees: Employee[]; }
interface Need {
  positionId: number;
  position: string;
  skillId: number;
  skill: string;
  requiredLevel: number;
  employees: number;
  courses: { id: number; title: string; resourceUrl: string | null }[];
}

@Component({
  selector: 'app-manager-report',
  imports: [DashboardDonutsComponent, SmartInsightsComponent, DashboardHubComponent, FormsModule, RouterLink, MetricComponent],
  templateUrl: './manager-report.component.html',
  styleUrl: '../hr/hr.css'
})
export class ManagerReportComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  readonly view = input<'dashboard' | 'report' | 'development'>(this.route.snapshot.data['mode'] ?? 'dashboard');
  readonly report = signal<Report | null>(null);
  readonly needs = signal<Need[]>([]);
  readonly dashboardCharts = computed((): DashboardChart[] => {
    const s=this.report()?.summary;
    if (!s) return [];
    return [
      {title:'Đề xuất đội ngũ đang xét duyệt',unit:'đề xuất',segments:[{label:'Chờ Manager',count:s.pendingManager,color:'#7951e8'},{label:'Chờ HR',count:s.pendingHr,color:'#1688a8'},{label:'Cần bổ sung minh chứng',count:s.evidenceRequested ?? 0,color:'#d97706'}]},
      {title:'Lộ trình phát triển đội ngũ',unit:'lộ trình',segments:[{label:'Hoàn thành',count:s.completed,color:'#24855e'},{label:'Chưa hoàn thành',count:Math.max(0,s.roadmaps-s.completed),color:'#7951e8'}]}
    ];
  });
  readonly positions = signal<Position[]>([]);
  readonly loading = signal(false);
  readonly exporting = signal(false);
  readonly error = signal('');
  readonly optionError = signal('');
  readonly exportMessage = signal('');
  readonly exportFailed = signal(false);
  readonly titles = {
    dashboard: 'Tổng quan Manager', development: 'Phát triển năng lực', report: 'Báo cáo năng lực nhân viên'
  };
  q = '';
  positionId: number | null = null;
  private applied = hrParams({});

  ngOnInit(): void {
    if (this.view() !== 'dashboard') void this.loadOptions();
    void this.load();
  }

  async loadOptions(): Promise<void> {
    this.optionError.set('');
    try { this.positions.set(await firstValueFrom(this.http.get<Position[]>('/api/positions'))); }
    catch { this.optionError.set('Không thể tải bộ lọc vị trí.'); }
  }

  async load(): Promise<void> {
    if (this.loading()) return;
    this.applied = hrParams({q: this.q.trim(), positionId: this.positionId});
    const params = this.applied;
    this.loading.set(true);
    this.error.set('');
    this.exportMessage.set('');
    try {
      const {report, needs} = await firstValueFrom(forkJoin({
        report: this.http.get<Report>('/api/manager/reports', {params}),
        needs: this.view() === 'dashboard' ? of([]) : this.http.get<Need[]>('/api/manager/training-needs', {params})
      }));
      this.report.set(report);
      this.needs.set(needs);
    } catch { this.error.set('Không thể tải dữ liệu năng lực của nhân viên.'); }
    finally { this.loading.set(false); }
  }

  async download(): Promise<void> {
    if (this.exporting()) return;
    this.exporting.set(true);
    this.exportMessage.set('');
    this.exportFailed.set(false);
    try {
      const csv = await firstValueFrom(this.http.get('/api/manager/reports.csv', {
        params: this.applied, responseType: 'blob'
      }));
      await downloadLegacyExcel(csv, 'manager');
      this.exportMessage.set('Đã xuất báo cáo Excel.');
    } catch {
      this.exportFailed.set(true);
      this.exportMessage.set('Không thể xuất báo cáo Excel.');
    } finally { this.exporting.set(false); }
  }
}

import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, input, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { AuthService } from '../core/services/auth.service';
import type { UserRole } from '../core/models/auth.model';
import { NAVIGATION_GROUPS } from '../layout/navigation-groups';
import { IconComponent } from './icon.component';
import { AnalyticsFacts, buildInsights, DashboardFacts, TrainingFacts } from './smart-insights';

@Component({
  selector: 'sp-smart-insights',
  imports: [RouterLink, IconComponent],
  templateUrl: './smart-insights.component.html',
  styleUrl: './smart-insights.component.css'
})
export class SmartInsightsComponent implements OnInit {
  readonly role = input.required<UserRole>();
  readonly facts = input<DashboardFacts | null>(null);
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly destroy = inject(DestroyRef);
  private readonly training = signal<TrainingFacts | null>(null);
  private readonly analytics = signal<AnalyticsFacts | null>(null);
  private readonly requestToken = signal<string | null>(null);
  readonly busy = signal(false);
  readonly failed = signal(false);
  readonly expanded = signal(false);
  readonly validSession = computed(() => !!this.requestToken() && this.auth.token() === this.requestToken() && this.auth.user()?.role === this.role());
  readonly items = computed(() => {
    if (!this.validSession()) return [];
    const role = this.role();
    const paths = new Set(NAVIGATION_GROUPS.flatMap(group => group.links.filter(link => link.roles.includes(role)).map(link=>link.path)));
    return buildInsights(role, this.facts(), this.training(), this.analytics()).filter(item=>paths.has(item.path));
  });
  readonly visible = computed(() => this.expanded() ? this.items() : this.items().slice(0,4));
  ngOnInit(): void { this.load(); }
  load(): void {
    const token = this.auth.token(), role = this.role();
    if (!token || this.auth.user()?.role !== role || this.busy()) return;
    this.requestToken.set(token); this.busy.set(true); this.failed.set(false);
    this.training.set(null); this.analytics.set(null); this.expanded.set(false);
    forkJoin({
      training: this.http.get<TrainingFacts>('/api/training/summary').pipe(catchError(()=>of(null))),
      analytics: role === 'EMPLOYEE' ? of(null) : this.http.get<AnalyticsFacts>('/api/talent-analytics', {params:{departmentId: -1}}).pipe(catchError(()=>of(null)))
    }).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: data => {
        if (this.auth.token() !== token || this.auth.user()?.role !== role) { this.busy.set(false); return; }
        this.training.set(data.training); this.analytics.set(data.analytics);
        this.failed.set(!data.training || (role !== 'EMPLOYEE' && !data.analytics));
        this.busy.set(false);
      },
      error: () => { this.failed.set(true); this.busy.set(false); }
    });
  }
}

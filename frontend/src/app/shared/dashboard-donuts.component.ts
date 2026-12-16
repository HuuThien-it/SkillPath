import { Component, input } from '@angular/core';
import { AnalyticsDonutComponent } from './analytics-donut.component';

export interface DashboardChart {
  title: string;
  unit: string;
  segments: readonly {label:string;count:number;color:string}[];
}
@Component({
  selector: 'sp-dashboard-donuts',
  imports: [AnalyticsDonutComponent],
  template: `
    <section class="overview-charts" aria-label="Biểu đồ tổng quan">
      @for (chart of charts(); track chart.title) {
        <article class="sp-card overview-chart">
          <h2>{{chart.title}}</h2>
          <sp-analytics-donut [segments]="chart.segments" [unit]="chart.unit" [description]="chart.title" [compact]="true" />
        </article>
      }
    </section>
  `,
  styles: [`
    :host{display:block;margin:0;min-width:0;container-type:inline-size}.overview-charts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:stretch}.overview-chart{min-width:0;margin:0;padding:14px 15px;border-radius:13px;display:flex;flex-direction:column;gap:8px}.overview-chart h2{margin:0;font-size:.95rem;line-height:1.35;min-height:2.6em}.overview-chart sp-analytics-donut{margin-block:auto}@container(max-width:480px){.overview-charts{grid-template-columns:minmax(0,1fr)}.overview-chart h2{min-height:0}}
  `]
})
export class DashboardDonutsComponent { readonly charts = input.required<readonly DashboardChart[]>(); }

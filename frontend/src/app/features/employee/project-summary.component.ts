import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { EmployeeProject, projectStatuses } from './employee.models';

@Component({
  selector: 'app-project-summary',
  imports: [DatePipe],
  styleUrl: './employee.css',
  template: `
    <h3>{{ project().name }}</h3>
    @if (project().source === 'STAFFING') {
      <p class="sp-status">Tham gia dự án nội bộ · SkillPath ghi nhận</p>
    }
    <p>{{ project().projectRole }} · {{ statuses[project().status] }}</p>
    <p>{{ project().startedOn | date:'dd/MM/yyyy' }}
      @if (project().endedOn; as end) { – {{ end | date:'dd/MM/yyyy' }} }
    </p>
    <p class="employee-preline">{{ project().description }}</p>
    @if (project().technologies) { <p>Công nghệ · {{ project().technologies }}</p> }
    @if (project().skills.length) {
      <p>Kỹ năng · @for (skill of project().skills; track skill.id; let last = $last) {
        {{ skill.name }}@if (!last) {, }
      }</p>
    }
    @if (project().outcome) { <p class="employee-preline">Kết quả · {{ project().outcome }}</p> }
  `
})
export class ProjectSummaryComponent {
  readonly project = input.required<EmployeeProject>();
  readonly statuses = projectStatuses;
}

import { Component, input } from '@angular/core';

export interface DepartmentCompetency {
  departmentId: number | null;
  code: string | null;
  name: string | null;
  active: boolean | null;
  employees: number;
  managers: number;
  confirmedSkills: number;
  employeesWithConfirmedSkills: number;
  pendingManager: number;
  pendingHr: number;
  gapsMissing: number;
  gapsMet: number;
  roadmaps: number;
  completedRoadmaps: number;
  averageProgress: number | null;
}

@Component({
  selector: 'app-department-competencies',
  template: `
    <section class="admin-panel" aria-labelledby="department-summary-title">
      <h2 id="department-summary-title">Năng lực theo phòng ban</h2>
      @if (loading()) {
        <p class="admin-state" role="status">Đang tải thống kê phòng ban…</p>
      } @else if (failed()) {
        <p class="admin-error" role="alert">Không tải được thống kê phòng ban.</p>
      } @else if (!rows().length) {
        <p class="admin-state">Chưa có dữ liệu phòng ban trong phạm vi của bạn.</p>
      } @else {
        <div class="admin-table" role="region" aria-label="Thống kê năng lực theo phòng ban" tabindex="0">
          <table>
            <thead>
              <tr>
                <th rowspan="2" scope="col">Phòng ban</th>
                <th rowspan="2" scope="col">Nhân viên</th>
                @if (showManagers()) { <th rowspan="2" scope="col">Manager phụ trách</th> }
                <th colspan="4" scope="colgroup">Dữ liệu chính thức</th>
                <th colspan="2" scope="colgroup">Đề xuất chờ duyệt</th>
              </tr>
              <tr>
                <th scope="col">Kỹ năng xác nhận</th>
                <th scope="col">Nhân viên có kỹ năng</th>
                <th scope="col">Skill Gap</th>
                <th scope="col">Tiến độ lộ trình</th>
                <th scope="col">Chờ Manager</th>
                <th scope="col">Chờ HR</th>
              </tr>
            </thead>
            <tbody>
              @for (row of rows(); track row.departmentId) {
                <tr>
                  <th scope="row">
                    {{ row.name || 'Chưa phân phòng' }}
                    @if (row.code) { <small>{{ row.code }}</small> }
                    @if (row.active === false) { <span class="admin-badge admin-inactive">Đã ngừng</span> }
                  </th>
                  <td>{{ row.employees }}</td>
                  @if (showManagers()) { <td>{{ row.managers }}</td> }
                  <td>{{ row.confirmedSkills }}</td>
                  <td>{{ row.employeesWithConfirmedSkills }}</td>
                  <td>
                    @if (row.gapsMet + row.gapsMissing) {
                      {{ row.gapsMet }} đạt · {{ row.gapsMissing }} thiếu
                    } @else { — }
                  </td>
                  <td>
                    @if (row.averageProgress !== null) {
                      {{ row.averageProgress }}% trung bình
                      <small>{{ row.completedRoadmaps }}/{{ row.roadmaps }} hoàn thành</small>
                    } @else { — }
                  </td>
                  <td>{{ row.pendingManager }}</td>
                  <td>{{ row.pendingHr }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
  styleUrls: ['../users/user-management.component.css', './admin-reporting.css']
})
export class DepartmentCompetenciesComponent {
  readonly rows = input<DepartmentCompetency[]>([]);
  readonly loading = input(false);
  readonly failed = input(false);
  readonly showManagers = input(false);
}

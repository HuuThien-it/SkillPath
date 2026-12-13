import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { CoverageBarComponent } from '../../shared/coverage-bar.component';
import { DetailedMatch, Eligibility } from './staffing.models';

@Component({
  selector: 'sp-advanced-breakdown',
  imports: [DatePipe, CoverageBarComponent],
  styleUrl: './staffing.css',
  template: `
    <div class="staffing-stack">
      <dl class="staffing-meta">
        <div><dt>Độ bao phủ theo trọng số</dt><dd>{{ percent(detail().weightedCoverage) }}</dd></div>
        <div><dt>Mức đáp ứng theo trọng số</dt><dd>{{ percent(detail().weightedAttainment) }}</dd></div>
        <div><dt>Kỹ năng bắt buộc còn thiếu</dt><dd>{{ detail().mandatoryGaps.length }}</dd></div>
        <div><dt>Phân công liên quan đã hoàn thành</dt><dd>{{ detail().relatedStaffingAssignments }} · SkillPath ghi nhận</dd></div>
      </dl>
      @if (detail().mandatoryGaps.length) {
        <p class="sp-status">Thiếu kỹ năng bắt buộc. HR cần ghi lý do ngoại lệ khi phân công.</p>
      }
      <p><strong>{{ eligibility[detail().eligibility] }}</strong></p>
      @if (detail().availability; as capacity) {
        <p>{{ capacity.from | date:'dd/MM/yyyy' }} – {{ capacity.to | date:'dd/MM/yyyy' }} · Yêu cầu {{ capacity.requestedAllocation }}%
          · Đỉnh phân bổ hiện tại {{ capacity.peakAllocation }}% · Còn {{ capacity.remainingCapacity }}%</p>
        <sp-coverage-bar [total]="100" [met]="capacity.peakAllocation" />
      }
      @if (detail().skills.length) {
        <ul class="matching-skills">
          @for (skill of detail().skills; track skill.skillId) {
            <li><strong>{{ skill.name }}</strong> · {{ skill.type === 'MANDATORY' ? 'Bắt buộc' : 'Ưu tiên' }}
              · trọng số {{ skill.weight }} · yêu cầu cấp {{ skill.minimumLevel }}
              @if (skill.officialLevel === null) { · Chưa xác nhận }
              @else { · Cấp {{ skill.officialLevel }} }
              @if (skill.deficit) { · Thiếu {{ skill.deficit }} cấp }
              @else { · Đạt }
            </li>
          }
        </ul>
      } @else { <p class="staffing-muted">Vai trò chưa có yêu cầu kỹ năng để tính điểm.</p> }
      <small class="staffing-muted">Chính sách phiên bản {{ detail().policyVersion }} · {{ detail().algorithmVersion }}
        · Phân bổ chỉ phản ánh assignment đã ghi nhận trong SkillPath.</small>
    </div>
  `
})
export class AdvancedBreakdown {
  readonly detail = input.required<DetailedMatch>();
  readonly eligibility: Record<Eligibility, string> = {
    AVAILABLE: 'Đủ khả năng tham gia trong khoảng đã chọn',
    INSUFFICIENT_CAPACITY: 'Không đủ khả năng phân bổ trong khoảng đã chọn',
    NOT_EVALUATED: 'Chưa đánh giá khả năng tham gia',
    ROLE_CLOSED: 'Vai trò hiện không tuyển chọn',
    ROLE_FULL: 'Vai trò đã đủ suất',
    ALREADY_ASSIGNED: 'Đã giữ suất ở vai trò này'
  };

  percent(value: number | null) {
    return value === null ? 'Chưa đủ căn cứ' : value.toLocaleString('vi-VN', {maximumFractionDigits: 2}) + '%';
  }
}

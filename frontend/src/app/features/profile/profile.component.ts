import { TrainingRecognitionComponent } from '../training/training-recognition.component';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { ConfirmedSkill, MySkillRequest } from '../../core/models/my-skill.model';
import { EmployeeProject, Employment } from '../employee/employee.models';
import { IconComponent } from '../../shared/icon.component';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { AvatarComponent } from '../../shared/avatar.component';
import { AvatarEditorComponent } from './avatar-editor.component';

interface UserProfile {
  id: number;
  username: string;
  fullName: string;
  role: string;
  active: boolean;
  email: string;
  phone: string;
  location: string;
  bio: string;
}

type EditableProfile = Pick<UserProfile, 'fullName' | 'email' | 'phone' | 'location' | 'bio'>;

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, IconComponent, AvatarComponent, AvatarEditorComponent, TrainingRecognitionComponent],
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css', '../employee/employee.css', './profile-bento.css']
})
export class ProfileComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  readonly employee = this.auth.user()?.role === 'EMPLOYEE';
  readonly employeeLoading = signal(false);
  readonly employeeError = signal(false);
  readonly completedTraining = signal<number | null>(null);
  readonly employment = signal<Employment | null>(null);
  readonly skills = signal<ConfirmedSkill[]>([]);
  readonly projects = signal<EmployeeProject[]>([]);
  readonly evidence = signal<{id: number; title: string}[]>([]);
  readonly experience = signal<MySkillRequest[]>([]);
  readonly profile = signal<UserProfile | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly editing = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  draft: EditableProfile = this.emptyDraft();
  emailPassword = '';

  ngOnInit(): void {
    this.load();
    if (this.employee) this.loadEmployee();
  }

  refresh(): void {
    this.load();
    if (this.employee) this.loadEmployee();
  }

  loadEmployee(): void {
    if (this.employeeLoading()) return;
    this.completedTraining.set(null);
    this.employeeLoading.set(true);
    this.employeeError.set(false);
    forkJoin({
      employment: this.http.get<Employment>('/api/my/employment'),
      projects: this.http.get<EmployeeProject[]>('/api/my/projects'),
      skills: this.http.get<ConfirmedSkill[]>('/api/my/skills'),
      evidence: this.http.get<{id: number; title: string}[]>('/api/evidence'),
      proposals: this.http.get<MySkillRequest[]>('/api/my/skill-requests'),
      training: this.http.get<{total: number}>('/api/training/recognition-history', {params: {page: 0, size: 1}})
        .pipe(catchError(() => of(null)))
    }).subscribe({
      next: data => {
        this.employment.set(data.employment);
        this.projects.set(data.projects);
        this.skills.set(data.skills);
        this.evidence.set(data.evidence);
        this.experience.set(data.proposals.filter(proposal => proposal.experience));
        this.completedTraining.set(data.training?.total ?? null);
        this.employeeLoading.set(false);
      },
      error: () => { this.employeeError.set(true); this.employeeLoading.set(false); }
    });
  }

  load(): void {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    this.http.get<UserProfile>('/api/profile/me').subscribe({
      next: profile => {
        this.profile.set(profile);
        this.draft = this.fromProfile(profile);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.error.set(this.messageFor(err));
      }
    });
  }

  beginEdit(): void {
    const existing = this.profile();
    if (!existing) return;
    this.draft = this.fromProfile(existing);
    this.emailPassword = '';
    this.editing.set(true);
    this.error.set('');
    this.notice.set('');
  }

  cancelEdit(): void {
    if (this.saving()) return;
    this.emailPassword = '';
    this.editing.set(false);
    const existing = this.profile();
    if (existing) this.draft = this.fromProfile(existing);
    this.error.set('');
  }

  save(): void {
    if (!this.editing() || this.saving()) return;
    const payload: EditableProfile = {
      fullName: this.draft.fullName.trim(),
      email: this.draft.email.trim(),
      phone: this.draft.phone.trim(),
      location: this.draft.location.trim(),
      bio: this.draft.bio.trim()
    };
    if (payload.fullName.length < 2 || payload.fullName.length > 120) {
      this.error.set('Họ tên phải có từ 2 đến 120 ký tự.');
      return;
    }
    if (payload.email.length > 160 || (payload.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email))) {
      this.error.set('Email liên hệ không hợp lệ.');
      return;
    }
    if (payload.phone.length > 32 || payload.location.length > 140 || payload.bio.length > 600) {
      this.error.set('Một trong các trường đã vượt quá độ dài cho phép.');
      return;
    }
    const emailChanged = payload.email.toLowerCase() !== (this.profile()?.email ?? '').trim().toLowerCase();
    if (emailChanged && !this.emailPassword) {
      this.error.set('Để đổi email đăng nhập Google, hãy nhập mật khẩu SkillPath hiện tại.');
      return;
    }
    const requestPayload = { ...payload, currentPassword: emailChanged ? this.emailPassword : '' };
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    this.http.put<UserProfile>('/api/profile/me', requestPayload).subscribe({
      next: updated => {
        this.profile.set(updated);
        this.draft = this.fromProfile(updated);
        this.saving.set(false);
        this.editing.set(false);
        this.emailPassword = '';
        this.notice.set('Lưu thay đổi thành công. Hồ sơ của bạn đã được cập nhật.');
        // Refresh the navbar's displayed name without changing the JWT or permissions.
        this.auth.verify().subscribe({ error: () => { /* Profile save already succeeded. */ } });
      },
      error: err => {
        this.saving.set(false);
        this.error.set(this.messageFor(err));
      }
    });
  }

  private fromProfile(profile: UserProfile): EditableProfile {
    return {
      fullName: profile.fullName,
      email: profile.email ?? '',
      phone: profile.phone ?? '',
      location: profile.location ?? '',
      bio: profile.bio ?? ''
    };
  }

  private emptyDraft(): EditableProfile {
    return { fullName: '', email: '', phone: '', location: '', bio: '' };
  }

  private messageFor(err: unknown): string {
    const error = err as HttpErrorResponse;
    if (error.status === 404) return 'API hồ sơ chưa sẵn sàng. Hãy kiểm tra backend và migration 12.';
    if (error.status === 401 || error.status === 403) return 'Phiên đăng nhập không hợp lệ hoặc tài khoản không có quyền.';
    if (error.status === 400) return 'Dữ liệu không hợp lệ. Vui lòng kiểm tra các trường đã nhập.';
    return 'Không thể kết nối hoặc lưu hồ sơ. Kiểm tra Spring Boot và MySQL.';
  }
}

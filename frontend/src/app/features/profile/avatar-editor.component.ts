import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { AvatarComponent } from '../../shared/avatar.component';
import { AvatarService } from '../../shared/avatar.service';

@Component({
  selector: 'app-avatar-editor',
  imports: [AvatarComponent],
  template: `
    <section class="sp-card avatar-editor" id="profile-avatar" aria-labelledby="avatar-title">
      <div>
        <h2 id="avatar-title">Ảnh đại diện</h2>
        <p id="avatar-help">JPEG hoặc PNG, tối đa 5 MiB. Ảnh được cắt vuông từ chính giữa.</p>
      </div>
      <div class="avatar-controls">
        <div class="avatar-preview">
          @if (preview(); as url) {
            <img [src]="url" alt="Xem trước ảnh đại diện" (error)="previewFailed()">
          } @else if (current(); as url) {
            <img [src]="url" [alt]="'Ảnh đại diện của ' + name()">
          } @else {
            <sp-avatar [name]="name()" [size]="88" [decorative]="false" />
          }
        </div>
        <div>
          <label class="avatar-file-label" for="avatar-file">Chọn tệp ảnh</label>
          <input id="avatar-file" type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png"
            aria-describedby="avatar-help" [disabled]="busy()" (change)="select($event)">
          <div class="avatar-actions">
            @if (file()) {
              <button type="button" class="sp-button sp-button--primary" (click)="save()" [disabled]="busy()">Lưu ảnh</button>
              <button type="button" class="sp-button" (click)="cancel()" [disabled]="busy()">Hủy xem trước</button>
            } @else if (current()) {
              <button type="button" class="sp-button sp-button--danger" (click)="remove()" [disabled]="busy()">Xóa ảnh</button>
            }
          </div>
        </div>
      </div>
      @if (busy()) { <p role="status">Đang xử lý ảnh đại diện…</p> }
      @if (error()) { <p role="alert">{{ error() }}</p> }
      @if (notice()) { <p role="status">{{ notice() }}</p> }
    </section>
  `,
  styles: [`
    .avatar-editor { display: grid; gap: 14px; }
    h2, p { margin: 0; }
    h2 { font-size: var(--sp-section-title); }
    p { color: var(--sp-muted); }
    [role="alert"] { color: var(--sp-danger); }
    .avatar-controls { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
    .avatar-controls > div:last-child { min-width: 0; flex: 1 1 180px; }
    .avatar-preview { inline-size: 88px; block-size: 88px; flex: none; }
    .avatar-preview img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
    .avatar-file-label { display: block; margin-bottom: 5px; font-weight: 700; }
    input { display: block; inline-size: 260px; max-inline-size: 100%; font: inherit; }
    input::file-selector-button {
      min-height: 36px; border: 1px solid var(--sp-control-border); border-radius: var(--sp-control-radius);
      background: white; color: var(--sp-text); margin-inline-end: 8px; padding-inline: 10px; cursor: pointer;
    }
    .avatar-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
  `]
})
export class AvatarEditorComponent {
  readonly name = input.required<string>();
  readonly current = signal<string | null>(null);
  readonly preview = signal<string | null>(null);
  readonly file = signal<File | null>(null);
  readonly busy = signal(false);
  readonly notice = signal('');
  readonly error = signal('');
  private readonly avatars = inject(AvatarService);
  private readonly destroy = inject(DestroyRef);

  constructor() {
    this.load();
    this.destroy.onDestroy(() => {
      this.replaceUrl(this.preview, null);
      this.replaceUrl(this.current, null);
    });
  }

  select(event: Event): void {
    const control = event.target as HTMLInputElement;
    const file = control.files?.item(0);
    control.value = '';
    this.cancel();
    this.error.set('');
    this.notice.set('');
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      this.error.set('Ảnh tối đa 5 MiB.');
      return;
    }
    this.file.set(file);
    this.replaceUrl(this.preview, file);
  }

  cancel(): void {
    this.file.set(null);
    this.replaceUrl(this.preview, null);
  }

  previewFailed(): void {
    this.cancel();
    this.error.set('Không thể xem trước ảnh này. Hãy chọn ảnh JPEG hoặc PNG hợp lệ.');
  }

  save(): void {
    const file = this.file();
    if (file) this.change(this.avatars.upload(file), 'Đã lưu ảnh đại diện.');
  }

  remove(): void {
    this.change(this.avatars.remove(), 'Đã xóa ảnh đại diện.');
  }

  private load(): void {
    this.busy.set(true);
    this.avatars.ownImage().pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: image => { this.replaceUrl(this.current, image); this.busy.set(false); },
      error: (failure: HttpErrorResponse) => {
        this.replaceUrl(this.current, null);
        if (failure.status !== 404) this.error.set('Không thể tải ảnh đại diện.');
        this.busy.set(false);
      }
    });
  }

  private change(request: Observable<void>, notice: string): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    request.pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: () => {
        this.cancel();
        this.avatars.refresh();
        this.notice.set(notice);
        this.load();
      },
      error: (failure: HttpErrorResponse) => {
        this.busy.set(false);
        this.error.set(failure.status === 413 ? 'Ảnh tối đa 5 MiB.'
          : failure.status === 400 ? 'Ảnh không hợp lệ hoặc kích thước pixel vượt giới hạn.'
          : 'Không thể cập nhật ảnh đại diện. Vui lòng thử lại.');
      }
    });
  }

  private replaceUrl(target: typeof this.current, blob: Blob | null): void {
    const previous = target();
    if (previous) URL.revokeObjectURL(previous);
    target.set(blob ? URL.createObjectURL(blob) : null);
  }
}

import {
  Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, signal
} from '@angular/core';
import { AuthService } from '../core/services/auth.service';
import { AvatarService } from './avatar.service';

export function avatarInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const last = words.at(-1);
  return (words.length > 1
    ? (Array.from(words[0])[0] ?? '') + (Array.from(last ?? '')[0] ?? '')
    : Array.from(last ?? '').slice(0, 2).join('')
  ).toLocaleUpperCase('vi') || 'SP';
}

@Component({
  selector: 'sp-avatar',
  template: `
    <span class="avatar-circle" [class.avatar-circle--pending]="loading()"
      [style.--avatar-size.px]="size()" [attr.aria-hidden]="decorative() ? 'true' : null"
      [attr.role]="decorative() ? null : 'img'" [attr.aria-label]="decorative() ? null : 'Ảnh đại diện của ' + name()"
      [attr.aria-busy]="!decorative() && loading() ? 'true' : null">
      @if (src(); as url) {
        <img [src]="url" alt="" decoding="async" (error)="src.set(null)">
      } @else { {{ initials() }} }
    </span>
  `,
  styles: [`
    :host { display: inline-flex; flex: none; vertical-align: middle; }
    .avatar-circle {
      display: inline-grid; place-items: center; flex: none; overflow: hidden;
      inline-size: var(--avatar-size, 36px); block-size: var(--avatar-size, 36px);
      border-radius: 50%; border: 1px solid #ded2fb; background: #eee7fc; color: #4c2c90;
      font-size: max(10px, calc(var(--avatar-size, 36px) * .32)); font-weight: 700; line-height: 1;
    }
    .avatar-circle--pending { outline: 1px solid #b7a4e7; outline-offset: 1px; }
    img { width: 100%; height: 100%; object-fit: cover; }
  `]
})
export class AvatarComponent {
  readonly userId = input<number | null>();
  readonly name = input.required<string>();
  readonly size = input(36);
  readonly decorative = input(true);
  readonly initials = computed(() => avatarInitials(this.name()));
  readonly src = signal<string | null>(null);
  readonly loading = signal(false);

  private readonly auth = inject(AuthService);
  private readonly avatars = inject(AvatarService);
  private readonly element = inject(ElementRef<HTMLElement>);
  private readonly destroy = inject(DestroyRef);
  private readonly visible = signal(false);

  constructor() {
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') {
        this.visible.set(true);
        return;
      }
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        this.visible.set(true);
        observer.disconnect();
      }, {
        rootMargin: '120px'
      });
      observer.observe(this.element.nativeElement);
      this.destroy.onDestroy(() => observer.disconnect());
    });

    effect(cleanup => {
      this.avatars.revision();
      const token = this.auth.token();
      const id = this.userId();
      this.src.set(null);
      this.loading.set(false);
      if (!this.visible() || !token || !id) return;
      this.loading.set(true);
      let url: string | null = null;
      const request = this.avatars.thumbnail(id, token).subscribe(image => {
        this.loading.set(false);
        if (!image || this.auth.token() !== token) return;
        const bytes = Uint8Array.from(atob(image), character => character.charCodeAt(0));
        url = URL.createObjectURL(new Blob([bytes], {type: 'image/jpeg'}));
        this.src.set(url);
      });
      cleanup(() => {
        request.unsubscribe();
        if (url) URL.revokeObjectURL(url);
      });
    });
  }
}

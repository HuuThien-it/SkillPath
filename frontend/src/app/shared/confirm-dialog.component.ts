import { Component, Injectable, inject, signal } from '@angular/core';
import { ModalDirective } from './modal.directive';

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel: string;
  danger?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
  private readonly request = signal<ConfirmOptions | null>(null);
  readonly active = this.request.asReadonly();
  private resolve?: (confirmed: boolean) => void;

  ask(options: ConfirmOptions): Promise<boolean> {
    if (this.resolve) return Promise.resolve(false);
    return new Promise(resolve => {
      this.resolve = resolve;
      this.request.set(options);
    });
  }

  finish(confirmed: boolean): void {
    const resolve = this.resolve;
    this.resolve = undefined;
    this.request.set(null);
    resolve?.(confirmed);
  }
}

@Component({
  selector: 'sp-confirm-dialog',
  imports: [ModalDirective],
  template: `
    @if (service.active(); as dialog) {
      <dialog spModal class="sp-dialog" role="alertdialog" aria-labelledby="sp-confirm-title"
        [attr.aria-describedby]="dialog.message ? 'sp-confirm-message' : null" (dismissed)="service.finish(false)">
        <h2 id="sp-confirm-title">{{ dialog.title }}</h2>
        @if (dialog.message) { <p id="sp-confirm-message">{{ dialog.message }}</p> }
        <div class="sp-dialog-actions">
          <button type="button" class="sp-button" autofocus (click)="service.finish(false)">Hủy</button>
          <button type="button" class="sp-button" [class.sp-button--danger]="dialog.danger"
            [class.sp-button--primary]="!dialog.danger" (click)="service.finish(true)">{{ dialog.confirmLabel }}</button>
        </div>
      </dialog>
    }
  `
})
export class ConfirmDialogComponent {
  readonly service = inject(ConfirmDialogService);
}

import { Directive, ElementRef, afterNextRender, inject, OnDestroy, output } from '@angular/core';

@Directive({
  selector: 'dialog[spModal]',
  host: {
    '(cancel)': 'cancel($event)',
    '(click)': 'dismissFromBackdrop($event)'
  }
})
export class ModalDirective implements OnDestroy {
  private readonly dialog = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement;
  readonly dismissed = output<void>();
  private opener?: HTMLElement;

  constructor() {
    this.opener = this.dialog.ownerDocument.activeElement as HTMLElement | undefined;
    afterNextRender(() => {
      if (this.dialog.isConnected && !this.dialog.open) this.dialog.showModal();
    });
  }

  cancel(event: Event): void {
    event.preventDefault();
    this.dismissed.emit();
  }

  dismissFromBackdrop(event: MouseEvent): void {
    if (event.target !== this.dialog) return;
    const { top, right, bottom, left } = this.dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
      this.dismissed.emit();
    }
  }

  ngOnDestroy(): void {
    if (this.dialog.open) this.dialog.close();
    if (this.opener?.isConnected) this.opener.focus();
  }
}

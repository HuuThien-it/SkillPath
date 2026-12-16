import { Component, ElementRef, HostListener, ViewChild, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { IconComponent } from '../shared/icon.component';
import { NAVIGATION_GROUPS } from './navigation-groups';
import { CommandEntry, commandsFor, searchCommands } from './command-search';

@Component({
  selector: 'sp-command-palette',
  imports: [IconComponent],
  templateUrl: './command-palette.component.html',
  styleUrl: './command-palette.component.css'
})
export class CommandPaletteComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly blocked = input(false);
  readonly opened = signal(false);
  readonly query = signal('');
  readonly requestedIndex = signal(0);
  readonly entries = computed(() => commandsFor(NAVIGATION_GROUPS, this.auth.user()?.role));
  readonly results = computed(() => searchCommands(this.entries(), this.query()));
  readonly index = computed(() => Math.max(0, Math.min(this.requestedIndex(), this.results().length - 1)));
  @ViewChild('palette', {static:true}) private palette!: ElementRef<HTMLDialogElement>;
  @ViewChild('search', {static:true}) private search!: ElementRef<HTMLInputElement>;

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event instanceof NavigationStart) this.close();
    });
  }

  open(): void {
    if (!this.auth.user() || this.blocked() || this.opened() || document.querySelector('dialog[open]')) return;
    this.query.set(''); this.requestedIndex.set(0);
    this.palette.nativeElement.showModal();
    this.opened.set(true);
    this.search.nativeElement.focus({preventScroll:true});
    this.palette.nativeElement.querySelector('.sp-command-results')?.scrollTo({top:0});
  }

  close(): void {
    if (this.palette?.nativeElement.open) this.palette.nativeElement.close();
    this.opened.set(false);
  }

  syncClosed(): void { this.opened.set(this.palette.nativeElement.open); }

  @HostListener('document:keydown', ['$event'])
  shortcut(event: KeyboardEvent): void {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== 'k' || event.repeat || event.isComposing || event.defaultPrevented) return;
    if (this.opened()) { event.preventDefault(); event.stopPropagation(); this.search.nativeElement.focus({preventScroll:true}); return; }
    if (this.blocked() || document.querySelector('dialog[open]')) return;
    if (event.target instanceof HTMLElement && event.target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"])')) return;
    if (!this.auth.user()) return;
    event.preventDefault();
    event.stopPropagation();
    this.open();
  }

  change(value: string): void {
    this.query.set(value); this.requestedIndex.set(0);
    this.palette.nativeElement.querySelector('.sp-command-results')?.scrollTo({top:0});
  }

  navigate(entry: CommandEntry): void {
    // Recheck current role; the existing router guards and API remain authoritative.
    if (!this.entries().some(item => item.path === entry.path)) return;
    this.close();
    void this.router.navigateByUrl(entry.path);
  }

  keys(event: KeyboardEvent): void {
    if (event.isComposing) return;
    if (event.key === 'Escape') { event.stopPropagation(); return; }
    if (event.target !== this.search.nativeElement) return;
    const results = this.results();
    if (!results.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      const index = (this.index() + delta + results.length) % results.length;
      this.requestedIndex.set(index);
      this.palette.nativeElement.querySelector('#sp-command-option-' + index)?.scrollIntoView({block:'nearest'});
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const entry = results[this.index()];
      if (entry) this.navigate(entry);
    }
  }

  backdrop(event: MouseEvent): void { if (event.target === this.palette.nativeElement) this.close(); }
}

import { Component, DestroyRef, ElementRef, HostListener, inject, input, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, map, of, switchMap, timer } from 'rxjs';

export interface SearchOption {
  id: number;
  fullName: string;
  username: string;
  departmentName: string | null;
}
type SearchPage = {items: SearchOption[]; more: boolean};
let nextId = 0;

@Component({
  selector: 'sp-searchable-combobox',
  templateUrl: './searchable-combobox.component.html',
  styleUrl: './searchable-combobox.component.css'
})
export class SearchableComboboxComponent {
  readonly label = input.required<string>();
  readonly itemKind = input<'person' | 'course'>('person');
  readonly showDepartment = input(true);
  readonly search = input.required<(query: string, page: number) => Observable<SearchPage>>();
  readonly selected = input<SearchOption | null>(null);
  readonly disabled = input(false);
  readonly selectedChange = output<SearchOption | null>();
  readonly uid = 'person-picker-' + ++nextId;
  readonly open = signal(false);
  readonly term = signal('');
  readonly busy = signal(false);
  readonly failed = signal(false);
  readonly options = signal<SearchOption[]>([]);
  readonly more = signal(false);
  readonly active = signal(-1);
  private page = 0;
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly requests = new Subject<{query: string; page: number; delay: number} | null>();

  constructor() {
    this.requests.pipe(
      switchMap(request => request ? timer(request.delay).pipe(
        switchMap(() => this.search()(request.query, request.page)),
        map(page => ({page, index: request.page})),
        catchError(() => of({page: null, index: request.page}))
      ) : of(null)),
      takeUntilDestroyed(inject(DestroyRef))
    ).subscribe(result => {
      if (!result) return;
      this.busy.set(false);
      if (!result.page) { this.failed.set(true); return; }
      this.page = result.index;
      const rows = result.page.items;
      this.options.update(previous => this.page ? [...previous, ...rows] : rows);
      this.more.set(result.page.more);
    });
  }

  begin() {
    if (this.open() || this.disabled()) return;
    this.open.set(true);
    this.query('');
  }

  query(value: string) {
    this.open.set(true);
    this.term.set(value);
    this.options.set([]);
    this.active.set(-1);
    this.more.set(false);
    this.page = 0;
    this.load(0, 240);
  }

  load(page: number, delay = 0) {
    this.failed.set(false);
    this.busy.set(true);
    this.requests.next({query: this.term().trim(), page, delay});
  }

  nextPage() { this.load(this.options().length ? this.page + 1 : 0); }

  select(option: SearchOption) {
    if (this.disabled()) return;
    this.selectedChange.emit(option);
    this.field().nativeElement.focus();
    this.close();
  }

  clear() {
    this.selectedChange.emit(null);
    this.field().nativeElement.focus();
    this.begin();
  }

  close() {
    this.open.set(false);
    this.active.set(-1);
    this.requests.next(null);
  }

  key(event: KeyboardEvent) {
    if (event.key === 'Tab') return;
    if (event.key === 'Escape' && this.open()) {
      event.preventDefault();
      event.stopPropagation();
      this.close();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.open()) this.begin();
      const count = this.options().length;
      if (!count) return;
      const index = this.active();
      if (event.key === 'ArrowDown' && index === count - 1 && this.more() && !this.busy()) {
        this.nextPage();
        return;
      }
      const next = event.key === 'ArrowDown' ? Math.min(index + 1, count - 1) : index < 0 ? count - 1 : Math.max(0, index - 1);
      this.active.set(next);
      requestAnimationFrame(() => document.getElementById(this.optionId(next))?.scrollIntoView({block: 'nearest'}));
    } else if (event.key === 'Enter' && this.open()) {
      event.preventDefault();
      const option = this.options()[this.active()];
      if (option) this.select(option);
      else if (this.failed() || (this.more() && !this.busy())) this.nextPage();
    }
  }

  @HostListener('document:pointerdown', ['$event'])
  outside(event: PointerEvent) {
    if (this.open() && !event.composedPath().includes(this.host.nativeElement)) this.close();
  }

  @HostListener('keydown.escape', ['$event'])
  escape(event: Event) {
    if (!this.open()) return;
    event.preventDefault();
    event.stopPropagation();
    this.field().nativeElement.focus();
    this.close();
  }

  @HostListener('focusout', ['$event'])
  blur(event: FocusEvent) {
    if (!(event.relatedTarget instanceof Node) || !this.host.nativeElement.contains(event.relatedTarget)) this.close();
  }

  optionId(index: number) { return this.uid + '-option-' + index; }

  initials(name: string) {
    const words = name.trim().split(/\s+/);
    return (words[0].charAt(0) + (words.length > 1 ? words.at(-1)?.charAt(0) : '')).toLocaleUpperCase('vi');
  }
}

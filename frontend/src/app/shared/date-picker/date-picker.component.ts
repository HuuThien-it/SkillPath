import { Component, ElementRef, forwardRef, HostListener, input, signal, computed, ViewChild, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { businessToday, calendarDays, dateDisplay, dateIso, parseIso } from './date-only';

@Component({
  selector:'sp-date-picker',
  providers:[{provide:NG_VALUE_ACCESSOR,useExisting:forwardRef(()=>DatePickerComponent),multi:true}],
  template:`
    <button #trigger class="date-trigger" type="button" [disabled]="disabled()" [attr.aria-label]="label()+': '+(display()||'Chọn ngày')" [attr.aria-expanded]="opened()" (click)="toggle()" (keydown.escape)="close(true)">
      <span [class.placeholder]="!value()">{{display() || 'dd.MM.yyyy'}}</span>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>
    </button>
    @if(opened()) {
      <section class="calendar" role="group" [attr.aria-label]="'Lịch '+label()" (keydown.escape)="close(true);$event.stopPropagation()">
        <div class="calendar-head">
          <button type="button" class="nav" aria-label="Tháng trước" [disabled]="!canMove(-1)" (click)="move(-1)">‹</button>
          <select aria-label="Tháng" [value]="month()" (change)="setMonth(+$any($event.target).value)">
            @for(m of months;track m) {<option [value]="m" [disabled]="!monthAllowed(year(),m)">Tháng {{m}}</option>}
          </select>
          <select aria-label="Năm" [value]="year()" (change)="setYear(+$any($event.target).value)">
            @for(y of years();track y) {<option [value]="y">{{y}}</option>}
          </select>
          <button type="button" class="nav" aria-label="Tháng sau" [disabled]="!canMove(1)" (click)="move(1)">›</button>
        </div>
        <div class="days">
          @for(w of weekdays;track w){<span class="weekday">{{w}}</span>}
          @for(day of days();track $index){
            @if(day){<button type="button" class="day" [class.chosen]="day===value()" [class.today]="day===today" [disabled]="!allowed(day)" [attr.aria-label]="format(day)" [attr.aria-pressed]="day===value()" (click)="choose(day)">{{+day.slice(-2)}}</button>}
            @else{<span aria-hidden="true"></span>}
          }
        </div>
        <div class="calendar-footer">
          @if(allowClear()){<button type="button" (click)="choose('')">Xóa ngày</button>}
          <button type="button" [disabled]="!allowed(today)" (click)="choose(today)">Hôm nay</button>
        </div>
      </section>
    }
  `,
  styles:[`
    :host{display:block;position:relative;min-width:0;font:inherit;color:inherit}
    button,select{font:inherit;color:inherit;box-sizing:border-box}
    button{cursor:pointer}button:disabled{cursor:default;opacity:.4}button:focus-visible,select:focus-visible{outline:2px solid #7951e8;outline-offset:2px}
    .date-trigger{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-height:40px;padding:8px 10px;background:var(--sp-surface,#fff);border:1px solid var(--sp-border,#d6d3e4);border-radius:9px;text-align:left;font-weight:500;font-variant-numeric:tabular-nums}
    .date-trigger svg{height:17px;width:17px;flex-shrink:0}.placeholder{color:var(--sp-text-muted,#667085)}
    .calendar{position:absolute;z-index:100;top:calc(100% + 6px);left:0;width:min(306px,calc(100vw - 40px));padding:12px;background:var(--sp-surface,#fff);border:1px solid var(--sp-border,#d6d3e4);border-radius:12px;box-shadow:0 12px 32px #24164c26;box-sizing:border-box}
    .calendar-head{display:grid;grid-template-columns:28px minmax(0,1fr) 72px 28px;gap:5px;align-items:center;margin-bottom:8px}
    .calendar-head select,.nav{min-width:0;height:32px;padding:2px 3px;border:1px solid var(--sp-border,#d6d3e4);background:var(--sp-surface,#fff);border-radius:6px}.nav{font-size:21px;line-height:1}
    .days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px;text-align:center}.weekday{font-size:11px;color:var(--sp-text-muted,#667085);padding:5px 0}.day{height:33px;border:1px solid transparent;background:transparent;border-radius:6px;font-size:13px;font-weight:500}.day:not(:disabled):hover{background:#eee8fc}.day.today{border-color:#b6a2fa}.day.chosen,.day.chosen:hover{background:#7951e8;color:#fff}.calendar-footer{display:flex;justify-content:flex-end;gap:12px;border-top:1px solid var(--sp-border,#e5e1ee);margin-top:8px;padding-top:8px}.calendar-footer button{background:none;border:0;color:#7951e8;font-size:12px;font-weight:650;padding:6px}
    @media(max-width:600px){.calendar{width:min(100%,306px);min-width:min(265px,calc(100vw - 40px))}}
  `]
})
export class DatePickerComponent implements ControlValueAccessor {
  readonly label=input('Ngày');
  readonly min=input('1900-01-01');
  readonly max=input('2100-12-31');
  readonly allowClear=input(true);
  readonly today=businessToday();
  readonly value=signal('');
  readonly disabled=signal(false);
  readonly opened=signal(false);
  readonly year=signal(Number(this.today.slice(0,4)));
  readonly month=signal(Number(this.today.slice(5,7)));
  readonly display=computed(()=>dateDisplay(this.value()));
  readonly days=computed(()=>calendarDays(this.year(),this.month()));
  readonly months=Array.from({length:12},(_,i)=>i+1);
  readonly weekdays=['T2','T3','T4','T5','T6','T7','CN'];
  readonly years=computed(()=>{
    const first=parseIso(this.min())?.year??1900;
    const last=parseIso(this.max())?.year??2100;
    return Array.from({length:Math.max(0,last-first+1)},(_,i)=>first+i);
  });
  readonly format=dateDisplay;
  private readonly host=inject(ElementRef<HTMLElement>);
  @ViewChild('trigger') private trigger?:ElementRef<HTMLButtonElement>;
  private onChange:(value:string)=>void=()=>{};
  private onTouched:()=>void=()=>{};
  writeValue(value:string|null):void {this.value.set(parseIso(value??'')?value!:'');}
  registerOnChange(fn:(value:string)=>void):void {this.onChange=fn;}
  registerOnTouched(fn:()=>void):void {this.onTouched=fn;}
  setDisabledState(disabled:boolean):void {this.disabled.set(disabled);if(disabled)this.opened.set(false);}
  allowed(day:string):boolean {return !!parseIso(day)&&(!this.min()||day>=this.min())&&(!this.max()||day<=this.max());}
  monthAllowed(y:number,m:number):boolean {return (!this.min()||dateIso(y,m,31)>=this.min())&&(!this.max()||dateIso(y,m,1)<=this.max());}
  setMonth(m:number):void {if(this.monthAllowed(this.year(),m))this.month.set(m);}
  setYear(y:number):void {const available=this.months.filter(m=>this.monthAllowed(y,m));if(!available.length)return;this.year.set(y);if(!available.includes(this.month()))this.month.set(available[0]);}
  private next(delta:number):{year:number;month:number}{const d=new Date(Date.UTC(this.year(),this.month()-1+delta,1));return {year:d.getUTCFullYear(),month:d.getUTCMonth()+1};}
  canMove(delta:number):boolean {const d=this.next(delta);return this.monthAllowed(d.year,d.month);}
  move(delta:number):void {const d=this.next(delta);if(this.monthAllowed(d.year,d.month)){this.year.set(d.year);this.month.set(d.month);}}
  toggle():void {
    if(this.disabled())return;
    if(this.opened()){this.close(false);return;}
    let v=this.value()||this.today;
    if(this.min()&&v<this.min())v=this.min();if(this.max()&&v>this.max())v=this.max();
    const date=parseIso(v);if(date){this.year.set(date.year);this.month.set(date.month);}
    this.opened.set(true);
  }
  choose(day:string):void {if(this.disabled()||(day?!this.allowed(day):!this.allowClear()))return;this.value.set(day);this.onChange(day);this.close(true);}
  close(focus:boolean):void {if(!this.opened())return;this.opened.set(false);this.onTouched();if(focus)this.trigger?.nativeElement.focus();}
  @HostListener('document:click',['$event']) outside(event:MouseEvent):void {if(this.opened()&&!this.host.nativeElement.contains(event.target as Node))this.close(false);}
  @HostListener('focusout',['$event']) focusOut(event:FocusEvent):void {if(event.relatedTarget&&!this.host.nativeElement.contains(event.relatedTarget as Node))this.close(false);}
}

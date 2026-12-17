import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription, timeout } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { CareerPosition, Coach, parseCoach, parsePositions } from './career-coach';

@Component({selector:'sp-career-coach',standalone:true,imports:[RouterLink],templateUrl:'./career-coach.component.html',styleUrl:'./career-coach.component.css'})
export class CareerCoachComponent {
  private readonly http=inject(HttpClient);
  private readonly auth=inject(AuthService);
  private readonly destroy=inject(DestroyRef);
  private readonly owner=signal<string|null>(null);
  private listRequest?: Subscription;
  private coachRequest?: Subscription;
  private generation=0;
  readonly allowed=computed(()=>!!this.auth.token() && this.owner()===this.auth.token() && this.auth.user()?.role==='EMPLOYEE');
  readonly positions=signal<CareerPosition[]>([]);
  readonly selected=signal<number|null>(null);
  readonly result=signal<Coach|null>(null);
  readonly loadingList=signal(false);
  readonly loading=signal(false);
  readonly error=signal('');
  readonly listError=signal('');
  constructor(){
    this.destroy.onDestroy(()=>this.cancelAll());
    effect(()=>{const token=this.auth.token(); const role=this.auth.user()?.role;
      untracked(()=>{if(this.owner()===token && role==='EMPLOYEE') return; this.cancelAll(); this.owner.set(role==='EMPLOYEE'?token:null); this.positions.set([]); this.selected.set(null); this.result.set(null); this.error.set(''); this.listError.set(''); this.loading.set(false); this.loadingList.set(false); if(this.allowed()) this.loadPositions();});
    });
  }
  private cancelAll():void {this.generation++; this.listRequest?.unsubscribe(); this.coachRequest?.unsubscribe();}
  private active(token:string|null):boolean {return this.allowed() && token===this.auth.token();}
  loadPositions():void {
    if(!this.allowed()||this.loadingList()) return;
    this.cancelAll(); this.selected.set(null); this.result.set(null); this.loading.set(false); this.error.set(''); this.listError.set(''); this.positions.set([]); this.loadingList.set(true);
    const token=this.auth.token(); const seq=this.generation;
    this.listRequest=this.http.get<unknown>('/api/positions').pipe(timeout(15000)).subscribe({next:raw=>{if(!this.active(token)||seq!==this.generation)return; this.loadingList.set(false);try{this.positions.set(parsePositions(raw));}catch{this.listError.set('Dữ liệu vị trí không hợp lệ.');}},error:()=>{if(!this.active(token)||seq!==this.generation)return;this.loadingList.set(false);this.listError.set('Không tải được danh sách vị trí. Hãy thử lại.');}});
  }
  select(value:string):void {
    const id=Number(value); this.clear(); this.selected.set(this.positions().some(p=>p.id===id)?id:null);
  }
  clear():void {this.generation++;this.coachRequest?.unsubscribe();this.loading.set(false);this.result.set(null);this.error.set('');}
  analyze():void {
    const id=this.selected(); if(!this.allowed()||this.loadingList()||id===null||!this.positions().some(p=>p.id===id))return;
    this.clear(); this.loading.set(true); const token=this.auth.token(); const seq=this.generation;
    this.coachRequest=this.http.get<unknown>(`/api/ai/career/positions/${id}/coach`).pipe(timeout(20000)).subscribe({next:raw=>{if(!this.active(token)||seq!==this.generation)return;this.loading.set(false);try{this.result.set(parseCoach(raw,id));}catch{this.error.set('Dữ liệu phân tích chưa nhất quán. Vui lòng tải lại.');}},error:(e:unknown)=>{if(!this.active(token)||seq!==this.generation)return;this.loading.set(false); const status=e instanceof HttpErrorResponse?e.status:0;this.error.set(status===401||status===403?'Phiên đăng nhập hoặc quyền truy cập không hợp lệ.':status===404?'Vị trí không còn hoạt động. Hãy tải lại danh sách.':status===409?'Vị trí chưa có khung năng lực hoặc dữ liệu chưa nhất quán.':'Không tải được phân tích. Hãy thử lại.');}});
  }
}

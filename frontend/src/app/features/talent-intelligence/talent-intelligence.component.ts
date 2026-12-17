import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription, timeout } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { DepartmentOption, Snapshot, View, parseTeam, parseTraining } from './talent-intelligence';

@Component({selector:'sp-talent-intelligence',standalone:true,imports:[RouterLink],templateUrl:'./talent-intelligence.component.html',styleUrl:'./talent-intelligence.component.css'})
export class TalentIntelligenceComponent {
 private readonly http=inject(HttpClient); private readonly auth=inject(AuthService); private readonly destroy=inject(DestroyRef);
 private readonly owner=signal<{token:string;role:string}|null>(null);
 private request?:Subscription; private generation=0;
 readonly allowed=computed(()=>{const a=this.owner();return !!a&&a.token===this.auth.token()&&a.role===this.auth.user()?.role&&['ADMIN','HR','MANAGER'].includes(a.role)});
 readonly view=signal<View>('team'); readonly department=signal(-1); readonly options=signal<DepartmentOption[]>([]);
 readonly result=signal<Snapshot|null>(null); readonly loading=signal(false); readonly error=signal('');
 readonly team=computed(()=>{const r=this.result();return r?.kind==='team'?r:null});
 readonly training=computed(()=>{const r=this.result();return r?.kind==='training'?r:null});
 constructor(){this.destroy.onDestroy(()=>this.cancel());effect(()=>{const token=this.auth.token(),role=this.auth.user()?.role;untracked(()=>{const a=this.owner();if(a?.token===token&&a?.role===role)return;this.reset();this.owner.set(token&&role&&['ADMIN','HR','MANAGER'].includes(role)?{token,role}:null);if(this.allowed())this.load()})})}
 private cancel():void{this.generation++;this.request?.unsubscribe();this.loading.set(false)}
 private reset():void{this.cancel();this.result.set(null);this.error.set('');this.options.set([]);this.department.set(-1);this.view.set('team')}
 clear():void{this.cancel();this.result.set(null);this.error.set('')}
 setView(view:View):void{if(!this.allowed()||view===this.view())return;this.view.set(view);this.load()}
 select(value:string):void{const id=Number(value);if(!this.allowed()||(id!==-1&&!this.options().some(o=>o.id===id)))return;this.department.set(id);this.load()}
 resetFilter():void{this.department.set(-1);this.options.set([]);this.load()}
 load():void{
  if(!this.allowed())return;this.clear();this.loading.set(true);const seq=this.generation,owner=this.owner(),view=this.view(),department=this.department();
  const active=()=>this.allowed()&&this.owner()===owner&&this.generation===seq;
  this.request=this.http.get<unknown>(`/api/talent-analytics/${view==='team'?'team-intelligence':'training-needs'}`,{params:{departmentId:String(department)}}).pipe(timeout(20000)).subscribe({next:raw=>{if(!active())return;this.loading.set(false);try{const r=view==='team'?parseTeam(raw,department):parseTraining(raw,department);this.options.set(r.departmentOptions);this.result.set(r)}catch{this.error.set('Dữ liệu báo cáo không nhất quán. Vui lòng tải lại.')}},error:(e:unknown)=>{if(!active())return;this.loading.set(false);const code=e instanceof HttpErrorResponse?e.status:0;if(code===401||code===403||code===404){this.options.set([]);this.department.set(-1)}this.error.set(code===401||code===403?'Phiên đăng nhập hoặc quyền truy cập không hợp lệ.':code===404?'Phòng ban không còn thuộc phạm vi truy cập. Hãy tải lại.':code===409?'Dữ liệu năng lực chưa nhất quán.':'Không tải được báo cáo. Hãy thử lại.')}})
 }
 percent(n:number|null):string{return n===null?'—':`${n}%`}
 statusText(s:string):string{return ({NO_EMPLOYEES:'Không có nhân viên trong phạm vi',NO_FRAMEWORK:'Chưa có khung năng lực',PARTIAL_FRAMEWORK:'Một phần hồ sơ chưa có khung năng lực',ALL_FRAMEWORKS:'Đã có khung năng lực cho toàn bộ nhân viên'} as Record<string,string>)[s]??'Chưa đủ dữ liệu'}
}

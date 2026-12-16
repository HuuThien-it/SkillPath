import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, computed, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Observable, catchError, exhaustMap, filter, finalize, map, merge, fromEvent, timer } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
interface Recognition { enrollmentId:number; employeeId:number; courseTitle:string; skillName:string; targetLevel:number; currentLevel:number; completedAt:string; managerName:string|null; requestId:number|null; recognitionStatus:string; }
interface RecognitionPage {items:Recognition[];total:number;page:number;size:number;}
@Component({selector:'sp-training-recognition', standalone:true, imports:[CommonModule,RouterLink],
 template: `
 <section class="recognition" aria-label="Quá trình đào tạo và công nhận kỹ năng">
   @if (!enrollmentId()) { <button type="button" class="sp-button toggle" (click)="opened.set(!opened())" [attr.aria-expanded]="opened()"><strong>Quá trình đào tạo</strong><span>{{ opened()?'Thu gọn':'Xem khóa học đã hoàn thành' }}</span></button> }
   @if (visible()) {
     @if (enrollmentId()) { <h3>Công nhận kỹ năng sau đào tạo</h3> }
     @if (error()) { <p role="alert">{{error()}}</p> }
     @if (!loaded() && !error()) { <p role="status">Đang tải kết quả đào tạo…</p> }
     @for (row of rows(); track row.enrollmentId) {
       <article class="recognition-row">
         @if (!enrollmentId()) { <a [routerLink]="['/training']" [queryParams]="{enrollmentId:row.enrollmentId}"><strong>{{row.courseTitle}}</strong></a> }
         <div class="recognition-meta"><strong>{{row.skillName}} · Mục tiêu {{row.targetLevel}}/5</strong><span class="sp-status">{{ labels[row.recognitionStatus] || row.recognitionStatus }}</span></div>
         <p>Cấp chính thức hiện tại: {{row.currentLevel ? row.currentLevel + '/5' : 'Chưa có'}} · {{row.completedAt | date:'dd.MM.yyyy'}} @if (row.managerName) { · Manager: {{row.managerName}} }</p>
         @if (row.requestId) { <a [routerLink]="role==='EMPLOYEE'?'/my-skills':'/approvals'" [queryParams]="{requestId:row.requestId}">Xem đề xuất kỹ năng #{{row.requestId}}</a> }
         @if (row.recognitionStatus==='BLOCKED') { <p>Đã có đề xuất kỹ năng đang xử lý. Sau khi kết thúc đề xuất đó, Manager có thể gửi đề xuất từ lượt học nếu vẫn cần.</p> }
         @if (row.recognitionStatus==='READY') { <p>Chưa gửi đề xuất công nhận. Manager trực tiếp có thể gửi từ lượt học này.</p>
           @if (role==='MANAGER' && enrollmentId() && version()!==null) { <button type="button" class="sp-button sp-button--primary" [disabled]="saving()" (click)="propose(row)">Đề xuất công nhận cấp {{row.targetLevel}}/5</button> }
         }
         @if (row.recognitionStatus==='LEGACY') { <p>Lượt học cũ không có đủ nhiệm vụ được đánh giá; không tự tạo đề xuất.</p> }
       </article>
     } @empty { @if (loaded() && !error()) { <p>Chưa có khóa học hoàn thành.</p> } }
     @if (!enrollmentId() && total()>10) { <nav aria-label="Phân trang đào tạo"><button class="sp-button" type="button" [disabled]="page()===0" (click)="page.set(page()-1)">Trước</button><span>Trang {{page()+1}} · {{total()}} lượt</span><button class="sp-button" type="button" [disabled]="(page()+1)*10>=total()" (click)="page.set(page()+1)">Sau</button></nav> }
   }
 </section>`,
 styles:[`:host{display:block;min-width:0}.recognition{border:1px solid #e4d9f7;border-radius:12px;padding:16px;margin-block:12px;background:#faf8ff;overflow-wrap:anywhere}.recognition h3{margin:0 0 10px}.toggle{width:100%;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}.toggle span{font-size:.85rem;color:#665a80}.recognition-row{padding:12px 0;border-top:1px solid #e7e0ef}.recognition-meta{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}.recognition-row p{margin:6px 0;font-size:.9rem;color:#5d5370}.recognition-row a{color:#5831a8;font-weight:600}.recognition nav{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}`]})
export class TrainingRecognitionComponent {
 private http=inject(HttpClient); private destroy=inject(DestroyRef);
 readonly role=inject(AuthService).user()?.role;
 readonly enrollmentId=input<number|null>(null); readonly employeeId=input<number|null>(null); readonly version=input<number|null>(null);
 readonly opened=signal(false); readonly visible=computed(()=>!!this.enrollmentId()||this.opened());
 readonly page=signal(0); readonly rows=signal<Recognition[]>([]); readonly total=signal(0); readonly loaded=signal(false); readonly error=signal(''); readonly saving=signal(false);
 private refresh=signal(0);
 readonly labels:Record<string,string>={APPROVED_MANAGER:'Chờ HR công nhận',PENDING_MANAGER:'Chờ Manager đánh giá',EVIDENCE_HR:'Cần bổ sung cho HR',EVIDENCE_MANAGER:'Cần bổ sung cho Manager',CONFIRMED_HR:'HR đã công nhận',REJECTED:'Đề xuất bị từ chối',NOT_NEEDED:'Cấp hiện tại đã đạt mục tiêu',BLOCKED:'Có đề xuất đang xử lý',READY:'Chưa gửi đề xuất',LEGACY:'Lượt học cũ',INELIGIBLE:'Không đủ điều kiện'};
 constructor(){effect(onCleanup=>{
   const id=this.enrollmentId(), employee=this.employeeId(), page=this.page(), visible=this.visible(); this.refresh();
   this.rows.set([]);this.total.set(0);this.loaded.set(false);this.error.set('');
   if(!visible) return;
   const url=id?`/api/training/enrollments/${id}/recognition`:'/api/training/recognition-history';
   const request=():Observable<RecognitionPage>=>id?this.http.get<Recognition>(url).pipe(map(row=>({items:[row],total:1,page:0,size:1}))):this.http.get<RecognitionPage>(url,{params:{page,size:10,...(employee?{employeeId:employee}:{})}});
   const sub=merge(timer(0,5000),fromEvent(window,'focus')).pipe(filter(()=>!document.hidden),exhaustMap(()=>request().pipe(catchError(()=>{this.error.set('Không tải được trạng thái công nhận.');return EMPTY;})))).subscribe(data=>{this.rows.set(data.items);this.total.set(data.total);this.loaded.set(true);this.error.set('');});
   onCleanup(()=>sub.unsubscribe());
 });}
 propose(row:Recognition){const version=this.version(); if(version===null||this.saving())return;this.saving.set(true);this.error.set('');this.http.post<Recognition>(`/api/training/enrollments/${row.enrollmentId}/recognition`,{version}).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.saving.set(false))).subscribe({next:()=>this.refresh.update(v=>v+1),error:()=>this.error.set('Không thể gửi đề xuất. Kiểm tra trạng thái và quyền quản lý hiện tại.')});}
}

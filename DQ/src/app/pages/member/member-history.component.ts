import { Component, DestroyRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HistoryRow, MemberSession } from '../../core/member-session';
import { PaginationComponent } from '../../shared/ui';
@Component({selector:'app-member-history',imports:[FormsModule,RouterLink,PaginationComponent],template:`
<div class="container"><div class="page-heading"><div><span class="eyebrow">你的回答，留在這裡</span><h1>我的填寫紀錄</h1><p class="lead">只顯示你登入後送出的問卷，答案可隨時回顧。</p></div><a class="button secondary" routerLink="/">前往填寫問卷</a></div>
<section class="card search-card"><label><span class="field-label">搜尋問卷名稱</span><input type="search" aria-label="搜尋我的填寫紀錄" maxlength="120" [(ngModel)]="keyword" (ngModelChange)="search()" placeholder="輸入問卷名稱…"></label></section>
@if(error){<p class="alert" role="alert">{{error}} <button class="text-link" (click)="load()">重試載入</button></p>}
<section class="card table-card"><div class="table-toolbar"><h2>填寫紀錄 / {{total}}</h2><select aria-label="每頁筆數" [(ngModel)]="size" (ngModelChange)="change(1)"><option [ngValue]="5">每頁 5 筆</option><option [ngValue]="10">每頁 10 筆</option><option [ngValue]="20">每頁 20 筆</option></select></div>
@if(loading){<p class="empty" role="status">正在載入填寫紀錄…</p>}@else if(!error){<div class="table-scroll"><table><thead><tr><th>作答編號</th><th>問卷名稱</th><th>填寫時間</th><th>詳情</th></tr></thead><tbody>@for(row of rows;track row.id){<tr><td>#{{row.id}}</td><td>{{row.title}}</td><td>{{time(row.submittedAt)}}</td><td><a [routerLink]="['/member/history',row.id]">查看我的作答 ↗</a></td></tr>}@empty{<tr><td colspan="4" class="empty"><h2>{{keyword?'沒有符合的填寫紀錄':'還沒有會員填寫紀錄'}}</h2><p>登入後填寫問卷，就能在這裡回顧答案。既有匿名作答不會自動歸入帳號。</p></td></tr>}</tbody></table></div><app-pagination [page]="page" [size]="size" [total]="total" (change)="change($event)"></app-pagination>}</section></div>`})
export class MemberHistoryComponent {
  private readonly member=inject(MemberSession);rows:HistoryRow[]=[];keyword='';page=1;size=10;total=0;loading=false;error='';private request=0;private timer?:ReturnType<typeof setTimeout>;
  constructor(){inject(DestroyRef).onDestroy(()=>{this.request++;clearTimeout(this.timer);});void this.load();}
  time(value:string):string{return new Date(value).toLocaleString('zh-TW',{hour12:false});}
  search():void{this.page=1;this.request++;clearTimeout(this.timer);this.rows=[];this.loading=true;this.timer=setTimeout(()=>void this.load(),250);}
  change(page:number):void{this.page=page;clearTimeout(this.timer);void this.load();}
  async load():Promise<void>{const request=++this.request;this.loading=true;this.error='';this.rows=[];try{const result=await this.member.history(this.keyword,this.page-1,this.size);if(request!==this.request)return;this.total=result.totalElements;const last=Math.max(1,result.totalPages);if(this.page>last){this.page=last;void this.load();return;}this.rows=result.content;}catch(error){if(request===this.request)this.error=(error as Error).message;}finally{if(request===this.request)this.loading=false;}}
}

import {Component,inject} from '@angular/core';
import {RouterLink} from '@angular/router';
import {FormsModule} from '@angular/forms';
import {SurveyApi,writeError,queryError} from '../../core/survey-api';
import {Survey,editable,statusOf,resultsAvailable} from '../../core/models';
import {Feedback} from '../../shared/ui';
@Component({selector:'app-member-quizzes',imports:[RouterLink,FormsModule],template:`
<div class="container"><div class="page-heading"><div><h1>我的問卷</h1><p class="lead">建立自己的問卷，選擇公開發布或只與持有連結的人分享。</p></div><a class="button" routerLink="/member/quizzes/new">＋ 建立我的問卷</a></div>
<nav class="member-section-nav" aria-label="會員中心"><a routerLink="/member/quizzes" aria-current="page">我的問卷</a><a routerLink="/member/history">填寫紀錄</a><a routerLink="/member/profile">會員資料</a></nav>
@if(error){<p class="alert" role="alert">{{error}} <button class="text-link" (click)="load()">重新載入</button></p>}
@if(loading){<p role="status">正在載入你的問卷…</p>}
@for(s of surveys;track s.id){<article class="card own-quiz"><div class="search-top"><div><h2>{{s.name}}</h2><p class="muted">{{s.questions.length}} 道題目 · {{s.startDate}} — {{s.endDate}}</p></div><span class="badge" [attr.data-status]="status(s)">{{status(s)}}</span></div>@if(s.closedAt){<p class="field-hint">已於 {{closedTime(s.closedAt)}} 提前關閉，既有作答與統計已保留。</p>}<p class="field-hint">{{s.unlisted?'僅限連結：不出現在探索列表。':'公開問卷：發布後會出現在探索列表。'}}</p><div class="actions"><a class="button secondary" [routerLink]="['/member/quizzes',s.id,'copy']">複製為新草稿</a><a class="button secondary" [routerLink]="['/member/quizzes',s.id,'edit']">{{editable(s)?'編輯問卷':'檢視問卷'}}</a>@if(!s.published){<button class="button" [disabled]="busy" (click)="publish(s)">發布問卷</button>}@else if(status(s)!=='已結束'){<button class="button" (click)="share(s)">取得填寫連結</button><a class="button secondary" [routerLink]="['/surveys',s.id,'fill']" [queryParams]="s.unlisted?{access:s.shareToken}:{}">開啟填寫頁</a>@if(s.closedAt!==undefined){<button class="button secondary" [disabled]="busy" (click)="close(s)">提前關閉</button>}}@else{<button class="button completed-action" disabled>已停止填寫</button>}@if(resultsAvailable(s)){<a class="button secondary" [routerLink]="['/member/quizzes',s.id,'results']">查看統計</a>}</div>
@if(sharedId===s.id){<div class="share-panel"><label [for]="'own-link-'+s.id">問卷填寫連結</label><input [id]="'own-link-'+s.id" readonly [value]="shareUrl" (focus)="$any($event.target).select()"><p class="field-hint">{{s.unlisted?'持有此連結的人可以填寫，請只分享給預定的填答者。':'可以將此連結分享給填答者。'}} 開放期間外無法填寫。</p></div>}</article>}
@if(!loading&&!error&&!surveys.length){<section class="card empty"><h2>開始建立你的第一份問卷</h2><p>先儲存為草稿，準備好後再決定如何發布。</p><a class="button" routerLink="/member/quizzes/new">建立問卷</a></section>}
</div>`,styles:[`.own-quiz h2{font-size:22px;overflow-wrap:anywhere;margin-bottom:8px}.own-quiz .search-top{align-items:flex-start}.own-quiz p{margin-bottom:16px}.share-panel{margin-top:24px;padding:20px;background:var(--mint);border-radius:16px}.share-panel label{font-weight:700;margin-bottom:12px}@media(max-width:600px){.own-quiz .actions{display:grid;grid-template-columns:minmax(0,1fr)}.own-quiz .search-top{flex-wrap:wrap}.own-quiz h2{font-size:20px}}`]})
export class MemberQuizzesComponent{
 private readonly api=inject(SurveyApi);private readonly ui=inject(Feedback);readonly status=statusOf;readonly editable=editable;readonly resultsAvailable=resultsAvailable;
 surveys:Survey[]=[];loading=false;busy=false;error='';sharedId=0;shareUrl='';
 constructor(){void this.load();}
 async load():Promise<void>{this.loading=true;this.error='';try{this.surveys=await this.api.ownList();}catch(e){this.error=queryError(e);}finally{this.loading=false;}}
 async publish(s:Survey):Promise<void>{if(this.busy||!await this.ui.ask('發布你的問卷？',s.unlisted?'發布後僅持有專屬連結的人能填寫，仍依問卷日期開放。':'發布後會出現在公開問卷探索，並依日期開放填寫。','確認發布'))return;this.busy=true;try{await this.api.ownPublish(s);await this.load();this.ui.toast('問卷已發布。');}catch(e){this.error=writeError(e).message;}finally{this.busy=false;}}
 closedTime(value:string):string{return new Date(value).toLocaleString('zh-TW',{hour12:false});}
 async close(s:Survey):Promise<void>{
  if(this.busy||!await this.ui.ask('提前關閉這份問卷？','關閉後立即停止接受作答，且無法重新開放。已收到的作答、原定日期與統計都會保留。','確認提前關閉',true))return;
  this.busy=true;this.error='';try{await this.api.ownClose(s);this.sharedId=0;await this.load();this.ui.toast('問卷已提前關閉，既有作答與統計已保留。');}catch(error){this.error=writeError(error).message;}finally{this.busy=false;}
 }
 async share(s:Survey):Promise<void>{this.sharedId=s.id;this.shareUrl=location.origin+'/surveys/'+s.id+'/fill'+(s.unlisted?'?access='+s.shareToken:'');try{await navigator.clipboard.writeText(this.shareUrl);this.ui.toast('填寫連結已複製。');}catch{this.ui.toast('連結已顯示，可選取後複製。');}}
}

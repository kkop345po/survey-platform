import { Component, DestroyRef, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SurveyStore } from '../../core/survey-store';
import { AnswerSummaryComponent } from '../../shared/answer-summary';
import { SurveyResponse } from '../../core/models';
import { SurveyApi, queryError } from '../../core/survey-api';
@Component({ selector: 'app-response-detail', imports: [RouterLink, AnswerSummaryComponent], template: `
<div class="container narrow"><a class="back-link" [routerLink]="['/admin/surveys',id,'responses']">← 返回填寫回饋</a>
@if(loading){<p class="card empty" role="status">正在載入作答詳情…</p>}
@else if(error){<section class="card notice-box"><h1>無法載入作答</h1><p role="alert">{{error}}</p><button class="button" (click)="load()">重試載入</button></section>}
@else if(survey && response && store.canViewResults(id)) { <div class="page-heading"><div><span class="eyebrow">作答詳情・每一份回饋</span><h1>每一份回饋，都有它的溫度。</h1><p class="lead">{{ survey.name }}</p></div><span class="readonly-label">唯讀紀錄</span></div>
<p class="alert info">作答編號 #{{ response.id }} · {{ time }} @if(response.demo) { · 此為示範作答 }</p><app-answer-summary [survey]="survey" [respondent]="response.respondent" [answers]="response.answers"></app-answer-summary>
} @else { <section class="card notice-box"><h1>找不到這筆作答</h1><p>紀錄不存在，或這份問卷尚未開放查看回饋。</p><a class="button" routerLink="/admin">返回管理工作台</a></section> }
</div>` })
export class ResponseDetailComponent {
  readonly store = inject(SurveyStore); id = 0; responseId = 0;
  private readonly api=inject(SurveyApi);private request=0;
  loading=false;error='';private serverResponse?:SurveyResponse;
  constructor() { inject(DestroyRef).onDestroy(()=>this.request++);inject(ActivatedRoute).paramMap.pipe(takeUntilDestroyed()).subscribe(params => { this.id = Number(params.get('id')); this.responseId = Number(params.get('responseId'));void this.load(); }); }
  get survey() { return this.store.survey(this.id); }
  get response() { if (this.store.isServer) return this.serverResponse; return this.store.responses(this.id).find(r => r.id === this.responseId); }
  async load():Promise<void>{
    const request=++this.request;this.error='';this.serverResponse=undefined;
    if(!this.store.isServer || !this.store.canViewResults(this.id)){this.loading=false;return;}
    this.loading=true;
    try{const response=await this.api.submissionDetail(this.id,this.responseId);if(request===this.request && this.store.isServer)this.serverResponse=response;}
    catch(error){if(request===this.request)this.error=queryError(error);}
    finally{if(request===this.request)this.loading=false;}
  }
  get time(): string { return this.response ? new Date(this.response.submittedAt).toLocaleString('zh-TW', { hour12: false }) : ''; }
}

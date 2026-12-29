import { Component, DestroyRef, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MemberSession } from '../../core/member-session';
import { Survey, SurveyResponse } from '../../core/models';
import { AnswerSummaryComponent } from '../../shared/answer-summary';
@Component({selector:'app-member-detail',imports:[RouterLink,AnswerSummaryComponent],template:`
<div class="container narrow"><a class="back-link" routerLink="/member/history">← 返回我的填寫紀錄</a>@if(loading){<p class="card empty" role="status">正在載入你的作答…</p>}@else if(error){<section class="card notice-box"><h1>無法載入這筆作答</h1><p role="alert">{{error}}</p><button class="button" (click)="load()">重試載入</button></section>}@else if(survey && response){<div class="page-heading"><div><span class="eyebrow">我的問卷回答</span><h1>{{survey.name}}</h1><p class="lead">作答 #{{response.id}} · {{time(response.submittedAt)}}</p></div><span class="readonly-label">唯讀紀錄</span></div><app-answer-summary [survey]="survey" [respondent]="response.respondent" [answers]="response.answers"></app-answer-summary>}</div>`})
export class MemberDetailComponent {
  private readonly member=inject(MemberSession);id=0;survey?:Survey;response?:SurveyResponse;loading=false;error='';private request=0;
  constructor(){inject(DestroyRef).onDestroy(()=>this.request++);inject(ActivatedRoute).paramMap.pipe(takeUntilDestroyed()).subscribe(params=>{this.id=Number(params.get('id'));void this.load();});}
  time(value:string):string{return new Date(value).toLocaleString('zh-TW',{hour12:false});}
  async load():Promise<void>{const request=++this.request;this.loading=true;this.error='';this.response=undefined;this.survey=undefined;try{const result=await this.member.detail(this.id);if(request===this.request){this.survey=result.survey;this.response=result.response;}}catch(error){if(request===this.request)this.error=(error as Error).message;}finally{if(request===this.request)this.loading=false;}}
}

import { Component, DestroyRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SurveyStore } from '../../core/survey-store';
import { AdminTabsComponent, PaginationComponent, Feedback } from '../../shared/ui';
import { SurveyApi, SubmissionSummary, queryError } from '../../core/survey-api';
import {downloadFile} from '../../core/survey-template';
import {responseCsv} from '../../core/response-export';
@Component({ selector: 'app-survey-responses', imports: [FormsModule, RouterLink, AdminTabsComponent, PaginationComponent], templateUrl: './survey-responses.component.html' })
export class SurveyResponsesComponent {
  readonly store = inject(SurveyStore); id = 0; page = 1; size = 10; keyword = '';
  private readonly api=inject(SurveyApi);
  private readonly ui=inject(Feedback);
  includeIdentity=false;exporting=false;exportError='';private destroyed=false;
  loading=false;error='';serverRows:SubmissionSummary[]=[];serverTotal=0;
  private request=0;private timer?:ReturnType<typeof setTimeout>;
  constructor() {
    inject(DestroyRef).onDestroy(()=>{clearTimeout(this.timer);this.request++;this.destroyed=true;});
    inject(ActivatedRoute).paramMap.pipe(takeUntilDestroyed()).subscribe(params => { this.id = Number(params.get('id')); this.page = 1;this.keyword='';void this.load(); });
  }
  async exportCsv():Promise<void>{
    const survey=this.survey;if(this.exporting || !survey || !this.total)return;
    const id=this.id,source=this.store.source(),keyword=this.keyword.trim(),identity=this.includeIdentity;
    this.exporting=true;this.exportError='';
    try{
      if(identity&&!await this.ui.ask('匯出包含基本資料的作答？','檔案會包含姓名、手機、電子郵件與年齡，以及所有符合搜尋條件的回答。','確認匯出'))return;
      if(this.destroyed||source!==this.store.source()||id!==this.id)return;
      const content=this.store.isServer?await this.api.exportSubmissions(id,keyword,identity):new Blob([responseCsv(survey,this.responses,identity)],{type:'text/csv;charset=utf-8'});
      if(this.destroyed||source!==this.store.source()||id!==this.id)return;
      downloadFile(content,survey.name+'-作答紀錄.csv');this.ui.toast('作答紀錄 CSV 已匯出。');
    }catch(error){this.exportError=queryError(error);}finally{this.exporting=false;}
  }
  get survey() { return this.store.survey(this.id); }
  get responses() { const k = this.keyword.trim().toLowerCase(); return this.store.responses(this.id).filter(r => !k || r.respondent.name.toLowerCase().includes(k) || r.respondent.email.toLowerCase().includes(k)); }
  get total():number {return this.store.isServer?this.serverTotal:this.responses.length;}
  get rows():SubmissionSummary[] { return this.store.isServer?this.serverRows:this.responses.slice((this.page - 1) * this.size, this.page * this.size).map(r=>({id:r.id,name:r.respondent.name,email:r.respondent.email,submittedAt:r.submittedAt,demo:r.demo})); }
  search():void {
    this.page=1;clearTimeout(this.timer);this.request++;
    if(!this.store.isServer)return;
    this.serverRows=[];this.loading=true;this.error='';this.timer=setTimeout(()=>void this.load(),250);
  }
  changePage(page:number):void {this.page=page;clearTimeout(this.timer);void this.load();}
  changeSize():void {this.page=1;clearTimeout(this.timer);void this.load();}
  async load():Promise<void> {
    const request=++this.request;this.error='';this.serverRows=[];
    if(!this.store.isServer || !this.store.canViewResults(this.id)){this.loading=false;return;}
    this.loading=true;
    try{
      const result=await this.api.submissions(this.id,this.keyword.trim(),this.page-1,this.size);
      if(request!==this.request || !this.store.isServer)return;
      this.serverTotal=result.totalElements;
      const last=Math.max(1,result.totalPages);
      if(this.page>last){this.page=last;void this.load();return;}
      this.serverRows=result.content;
    }catch(error){if(request===this.request){this.serverTotal=0;this.error=queryError(error);}}
    finally{if(request===this.request)this.loading=false;}
  }
  formatTime(value: string): string { return new Date(value).toLocaleString('zh-TW', { hour12: false }); }
}

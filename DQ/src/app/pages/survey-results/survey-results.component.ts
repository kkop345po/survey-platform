import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SurveyStore } from '../../core/survey-store';
import { Question, resultsAvailable, statusOf } from '../../core/models';
import { AdminTabsComponent, Feedback } from '../../shared/ui';
import { statisticsCsv } from '../../core/statistics-export';
@Component({ selector: 'app-survey-results', imports: [RouterLink, AdminTabsComponent], templateUrl: './survey-results.component.html', styles: [`
  .segment-control { flex-shrink: 0; }
  .segment-control button { white-space: nowrap; }
  @media (max-width: 600px) {
    .search-top { flex-direction: column; align-items: stretch; gap: 14px; }
    .segment-control { align-self: flex-end; }
  }
`] })
export class SurveyResultsComponent {
  private readonly ui=inject(Feedback);shareUrl='';
  exportStatistics():void{
    const survey=this.survey;if(!survey || !this.statisticsReady)return;
    const stats={quizId:this.id,submissionCount:this.responseCount,questions:survey.questions.map(q=>({questionId:Number(q.id),answeredCount:this.answered(q),options:q.options.map(o=>({optionId:Number(o.id),selectCount:this.count(q,o.id)})),textAnswers:this.texts(q)}))};
    // 本機示範題目使用文字 ID，先轉為穩定的暫時編號再匯出。
    const normalized={...survey,questions:survey.questions.map((q,index)=>({...q,id:String(index+1),options:q.options.map((o,j)=>({...o,id:String(j+1)}))}))};
    const converted={...stats,questions:stats.questions.map((q,index)=>({...q,questionId:index+1,options:q.options.map((o,j)=>({...o,optionId:j+1}))}))};
    const csv=statisticsCsv(normalized,converted);const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download=survey.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_').slice(0,80)+'-統計.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);this.ui.toast('統計 CSV 已匯出，不包含填答者基本資料。');
  }
  async share():Promise<void>{this.shareUrl=`${location.origin}/surveys/${this.id}/${this.survey && this.status(this.survey)==='進行中'?'fill':'results'}`;try{await navigator.clipboard.writeText(this.shareUrl);this.ui.toast('問卷連結已複製。');}catch{this.ui.toast('連結已顯示，可選取後複製。');}}
  readonly store = inject(SurveyStore); readonly status = statusOf; readonly colors = ['#315c78','#567c94','#7597aa','#94afbd','#b1c5cf','#cddce3','#456b83','#849fac'];
  readonly admin = !!inject(ActivatedRoute).snapshot.data['admin']; id = 0; chartTypes: Record<string, string> = {};
  constructor() { inject(ActivatedRoute).paramMap.pipe(takeUntilDestroyed()).subscribe(params => this.id = Number(params.get('id'))); }
  get survey() { const s = this.store.survey(this.id); return s && (this.admin || s.published) ? s : undefined; }
  get available(): boolean { return !!this.survey && resultsAvailable(this.survey); }
  get responses() { return this.store.responses(this.id); }
  get statisticsReady(): boolean { return !this.store.isServer || !!this.store.statistics(this.id); }
  get responseCount(): number { return this.store.isServer ? this.store.statistics(this.id)?.submissionCount ?? 0 : this.responses.length; }
  answered(q: Question): number { if (this.store.isServer) return this.store.statistics(this.id)?.questions.find(item => String(item.questionId) === q.id)?.answeredCount ?? 0; return this.responses.filter(r => !!r.answers[q.id]?.trim()).length; }
  count(q: Question, option: string): number { if (this.store.isServer) return this.store.statistics(this.id)?.questions.find(item => String(item.questionId) === q.id)?.options.find(item => String(item.optionId) === option)?.selectCount ?? 0; return this.responses.filter(r => r.answers[q.id]?.split(';').includes(option)).length; }
  percent(q: Question, option: string): number { return this.answered(q) ? Math.round(this.count(q,option) / this.answered(q) * 1000) / 10 : 0; }
  color(index: number, question?: Question): string {
    if (!question) return this.colors[index % this.colors.length];
    const counts = question.options.map(o => this.count(question,o.id));
    const leading = counts.indexOf(Math.max(...counts));
    if (index === leading) return 'var(--teal)';
    const neutral = ['#698899','#91a9b6','#b4c7d1','#d3dfe5','#4e7186','#7f9baa'];
    return neutral[index % neutral.length];
  }
  gradient(q: Question): string {
    let start = 0; const stops = q.options.map((o,i) => { const end = start + this.count(q,o.id) / this.answered(q) * 100; const stop = `${this.color(i,q)} ${start}% ${end}%`; start = end; return stop; });
    return this.answered(q) ? `conic-gradient(${stops.join(',')})` : '#e3ebee';
  }
  texts(q: Question): string[] { if (this.store.isServer) return this.store.statistics(this.id)?.questions.find(item => String(item.questionId) === q.id)?.textAnswers ?? []; return this.responses.map(r => r.answers[q.id]).filter(v => typeof v === 'string' && !!v.trim()); }
  get demoCount(): number { return this.responses.filter(r => r.demo).length; }
}

import { inject } from '@angular/core';
import { SurveyStore } from '../core/survey-store';
import { Survey, statusOf, editable, resultsAvailable } from '../core/models';
export class ListState {
  readonly store = inject(SurveyStore);
  readonly status = statusOf; readonly editable = editable; readonly resultsAvailable = resultsAvailable;
  searchName = ''; startDate = ''; endDate = ''; statusFilter = ''; page = 1; pageSize = 10;
  dateNotice='';
  protected admin = false;
  get all(): Survey[] { return this.store.db().surveys.filter(s => this.admin || (s.published && !s.unlisted)).sort((a, b) => b.id - a.id); }
  get dateError(): string { return this.startDate && this.endDate && this.startDate > this.endDate ? '開始日期不可晚於結束日期。' : ''; }
  get filtered(): Survey[] { if (this.dateError) return []; const keyword = this.searchName.trim().toLowerCase(); return this.all.filter(s => s.name.toLowerCase().includes(keyword) && (!this.startDate || s.startDate >= this.startDate) && (!this.endDate || s.endDate <= this.endDate) && (!this.statusFilter || statusOf(s) === this.statusFilter)); }
  get rows(): Survey[] { return this.filtered.slice((this.page - 1) * this.pageSize, this.page * this.pageSize); }
  get activeCount(): number { return this.all.filter(s => statusOf(s) === '進行中').length; }
  get responseCount(): number { return this.store.isServer ? this.all.reduce((sum,s) => sum + (s.responseCount ?? 0),0) : this.store.db().responses.filter(r => this.all.some(s => s.id === r.surveyId)).length; }
  search(): void {
    this.page = 1;
    if(this.startDate && this.endDate && this.endDate<this.startDate){this.endDate='';this.dateNotice='原結束日期早於新的開始日期，已清除；請重新選擇結束日期。';}
    else if(this.endDate || !this.startDate)this.dateNotice='';
  }
  statusCount(status:string):number{return this.all.filter(s=>statusOf(s)===status).length;}
  selectStatus(status:string):void{this.statusFilter=status;this.search();}
  clearSearch(): void { this.searchName = ''; this.startDate = ''; this.endDate = ''; this.statusFilter = ''; this.search(); }
}

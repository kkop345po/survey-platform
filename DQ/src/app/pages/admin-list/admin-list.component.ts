import { NgTemplateOutlet } from '@angular/common';
import { MetricIconComponent } from '../../shared/metric-icon';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
import { DateInputComponent } from '../../shared/date-input';
import { Feedback, PaginationComponent } from '../../shared/ui';
import { ListState } from '../../shared/list-state';
import { Survey } from '../../core/models';
import { SurveyApi, queryError } from '../../core/survey-api';
import { downloadFile, parseTemplate, templateJson, TEMPLATE_MAX_BYTES } from '../../core/survey-template';
@Component({ selector: 'app-admin-list', imports: [NgTemplateOutlet, MetricIconComponent, FormsModule, RouterLink, DateInputComponent, PaginationComponent], templateUrl: './admin-list.component.html', styleUrl: './admin-list.component.scss' })
export class AdminListComponent extends ListState {
  private readonly api = inject(SurveyApi); private readonly router = inject(Router);
  transferring = false;
  async exportTemplate(survey: Survey): Promise<void> {
    if (this.transferring) return; this.transferring = true; this.error = '';
    const source = this.store.source();
    try {
      const full = this.store.isServer ? await this.api.detail(survey.id,true) : survey;
      if (source !== this.store.source()) throw Error('資料來源已切換，請重新匯出。');
      downloadFile(templateJson(full), full.name + '-問卷範本.json'); this.ui.toast('範本已匯出，只包含問卷說明與題目，不包含作答資料。');
    } catch (error) { this.error = queryError(error); } finally { this.transferring = false; }
  }
  async importTemplate(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement; const file = input.files?.[0];
    if (!file || this.transferring) { input.value = ''; return; }
    this.transferring = true; this.error = ''; const source = this.store.source();
    try {
      if (file.size > TEMPLATE_MAX_BYTES) throw Error('範本檔案不可超過 1 MB。');
      const model = parseTemplate(await file.text());
      const draftKey = this.store.isServer ? 'dq.editor.mysql.import' : 'dq.editor.import';
      const replacing = sessionStorage.getItem(draftKey) ? '目前尚未儲存的匯入草稿會被本次範本取代。' : '';
      if (!await this.ui.ask('匯入為新問卷草稿？', `將帶入「${model.name}」的 ${model.questions.length} 道題目，日期重設為今天起 30 天。既有問卷與作答不會變動；最後確認儲存才會新增資料。${replacing}`, '匯入範本')) return;
      if (source !== this.store.source()) throw Error('資料來源已切換，請重新匯入。');
      sessionStorage.setItem(draftKey,JSON.stringify({model,originalVersion:null,step:0}));
      await this.router.navigate(['/admin/surveys/import']);
    } catch (error) { this.error = (error as Error).message; } finally { this.transferring = false; input.value = ''; }
  }
  async logout():Promise<void> { await this.store.logout(); location.assign('/admin/login'); }
  publishing=false;
  async publish(id:number):Promise<void>{
    if(this.publishing || !await this.ui.ask('發布這份問卷？','發布後會出現在前台；開始日期到達後將無法修改。','確認發布'))return;
    this.publishing=true;this.error='';try{await this.store.publishSurvey(id);this.ui.toast('問卷已發布。');}catch(error){this.error=(error as Error).message;}finally{this.publishing=false;}
  }
  protected override admin = true; readonly ui = inject(Feedback); selected = new Set<number>(); error = '';
  deleting=false;
  canDelete(survey:Survey):boolean {return this.editable(survey) && (!this.store.isServer || !(survey.responseCount??0));}
  get deletableOnPage():Survey[] {return this.rows.filter(s=>this.canDelete(s));}
  get partiallySelected():boolean {const eligible=this.deletableOnPage;return eligible.some(s=>this.selected.has(s.id)) && !this.allSelected;}
  deleteReason(survey:Survey):string {
    if(this.store.isServer && (survey.responseCount??0)>0)return `已有 ${survey.responseCount} 份作答，為保留回饋無法刪除。`;
    if(!this.editable(survey))return '問卷已開始或已結束，依規則無法刪除。';
    return '勾選後可刪除這份問卷。';
  }
  get draftCount(): number { return this.all.filter(s => !s.published).length; }
  get validSelected(): number[] { return [...this.selected].filter(id => { const s = this.store.survey(id); return !!s && this.canDelete(s); }); }
  get allSelected(): boolean { const eligible = this.deletableOnPage; return eligible.length > 0 && eligible.every(s => this.selected.has(s.id)); }
  toggle(id: number): void { const survey=this.store.survey(id);if(this.deleting || !survey || !this.canDelete(survey))return;this.selected.has(id) ? this.selected.delete(id) : this.selected.add(id); }
  toggleAll(): void { const clear = this.allSelected; this.rows.filter(s => this.canDelete(s)).forEach(s => clear ? this.selected.delete(s.id) : this.selected.add(s.id)); }
  async deleteSelected(): Promise<void> {
    const ids = this.validSelected; if (!ids.length || this.deleting) return;
    if (!await this.ui.ask('刪除選取的問卷？', `將刪除 ${ids.length} 份問卷。此操作無法復原。`, '確認刪除', true)) return;
    this.deleting=true;
    try { await this.store.deleteSurveys(ids); this.selected.clear(); this.page = 1; this.error = ''; this.ui.toast('已刪除選取的問卷。'); } catch (e) { this.error = (e as Error).message; } finally {this.deleting=false;}
  }
}

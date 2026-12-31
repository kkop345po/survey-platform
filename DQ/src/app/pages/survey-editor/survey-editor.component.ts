import { Component, ElementRef, Injector, afterNextRender, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SurveyStore } from '../../core/survey-store';
import { Survey, Question, QuestionType, dateKey, editable, statusOf, validSurvey } from '../../core/models';
import { Feedback, AdminTabsComponent } from '../../shared/ui';
import { DateInputComponent } from '../../shared/date-input';
import { SurveyPreviewComponent } from '../../shared/survey-preview';
@Component({ selector: 'app-survey-editor', imports: [FormsModule, RouterLink, AdminTabsComponent, DateInputComponent, SurveyPreviewComponent], templateUrl: './survey-editor.component.html', styleUrl: './survey-editor.component.scss', styles: [`
  .question-selection { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; margin: 22px 0 10px; }
  .question-selection .button { margin-left: auto; }
  .question-row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 14px; }
  .question-row > input { margin-top: 6px; }
  @media (max-width: 600px) {
    .question-selection { gap: 10px; } .question-selection .button { width: 100%; margin-left: 0; }
    .question-row { grid-template-columns: auto minmax(0, 1fr); gap: 10px; }
    .question-row > .actions { grid-column: 2 / -1; justify-content: flex-end; }
  }
`] })
export class SurveyEditorComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private errorText = '';
  get error(): string { return this.errorText; }
  set error(value: string) {
    this.errorText = value;
    if(value)this.focusAfterRender('#editor-error-summary');
  }
  private focusAfterRender(selector: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {injector:this.injector});
  }
  focusField(event: Event, selector: string): void {event.preventDefault();this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus();}
  readonly owner=!!inject(ActivatedRoute).snapshot.data['owner'];
  get listRoute():string{return this.owner?'/member/quizzes':'/admin';}
  readonly store = inject(SurveyStore); readonly ui = inject(Feedback); readonly router = inject(Router); readonly today = dateKey(); readonly status = statusOf;
  id = 0; step = 0; notice = ''; saving = false; questionEditor: Question | null = null; editingIndex: number | null = null;
  model: Survey = this.newSurvey(); originalVersion: string | null = null;
  sourceId = 0; private sourceRevision = '';
  imported = false; private importLoaded = false;
  selectedQuestions = new Set<string>();
  dateNotice = '';
  constructor() {
    const route = inject(ActivatedRoute);
    route.paramMap.pipe(takeUntilDestroyed()).subscribe(params => {
      this.imported = !!route.snapshot.data['imported']; this.importLoaded = false;
      this.sourceId = route.snapshot.data['copy'] ? Number(params.get('id')) : 0;
      this.id = this.sourceId ? 0 : Number(params.get('id')); this.step = 0; this.error = ''; this.notice = ''; this.dateNotice = ''; this.questionEditor = null; this.editingIndex = null; this.selectedQuestions.clear();
      const existing = this.store.survey(this.id); this.model = existing ? structuredClone(existing) : this.newSurvey(); this.originalVersion = existing?.updatedAt ?? null;
      const source = this.sourceId ? this.store.survey(this.sourceId) : undefined;
      this.sourceRevision = source?.updatedAt ?? '';
      if (source) {
        const end = new Date(); end.setDate(end.getDate() + 30);
        this.model = { ...this.newSurvey(), name: source.name.slice(0, 115) + '（副本）', description: source.description,
          endDate: dateKey(end), questions: source.questions.map(q => ({ ...structuredClone(q), id: crypto.randomUUID(),
            options: q.options.map(o => ({ ...o, id: crypto.randomUUID() })) })) };
        this.notice = '已帶入原問卷的題目與選項，日期重設為今天起 30 天。請確認後儲存為新草稿；原問卷及作答不會變動。';
      }
      if(this.owner){this.model.owned=true;this.model.unlisted=this.model.unlisted!==false;}
      if (this.locked) return;
      try {
        const raw = JSON.parse(sessionStorage.getItem(this.draftKey) ?? 'null');
        if (raw && raw.originalVersion === this.originalVersion && (!this.sourceId || raw.sourceRevision === this.sourceRevision) && raw.model?.id === this.model.id && validSurvey({ ...raw.model, id: raw.model.id || 1 })) {
          this.importLoaded = true;
          this.model = raw.model;
          this.step = Number.isInteger(raw.step) && raw.step >= 0 && raw.step <= 2 ? raw.step : 0;
          if (raw.questionEditor && validSurvey({ ...this.model, id: 1, questions: [raw.questionEditor] }) &&
            (raw.editingIndex === null || (Number.isInteger(raw.editingIndex) && raw.editingIndex >= 0 && raw.editingIndex < this.model.questions.length && this.model.questions[raw.editingIndex].id === raw.questionEditor.id))) {
            this.questionEditor = raw.questionEditor; this.editingIndex = raw.editingIndex;
            if (this.step === 2) this.step = 1;
          }
          if (this.step > 0 && this.metadataError()) this.step = 0;
          this.notice = '已恢復這個分頁中尚未儲存的問卷草稿。';
        }
      } catch { this.notice = '無法讀取暫存草稿，已載入目前儲存的問卷。'; }
    });
  }
  private newSurvey(): Survey { return { id: 0, name: '', description: '', startDate: dateKey(), endDate: dateKey(), published: false, questions: [], updatedAt: '' }; }
  get existing(): Survey | undefined { return this.store.survey(this.id); }
  get notFound(): boolean { return this.imported ? !this.importLoaded : this.sourceId ? !this.store.survey(this.sourceId) : this.id !== 0 && !this.existing; }
  get locked(): boolean { return !!this.existing && !editable(this.existing); }
  get draftKey(): string { const target = this.imported ? 'import' : this.sourceId ? `copy.${this.sourceId}` : this.id || 'new'; return this.store.isServer ? `dq.editor.mysql.${this.owner?'owner.'+this.store.member.profile()?.id+'.':''}${target}` : `dq.editor.${target}`; }
  cache(): void {
    if (this.locked || this.notFound) return;
    try { sessionStorage.setItem(this.draftKey, JSON.stringify({ model: this.model, originalVersion: this.originalVersion, sourceRevision: this.sourceRevision, step: this.step, questionEditor: this.questionEditor, editingIndex: this.editingIndex })); }
    catch { this.error = '草稿暫存失敗，請確認瀏覽器允許工作階段儲存。'; }
  }
  metadataError(): string {
    if (!this.model.name.trim()) return '請填寫問卷標題。';
    if (this.model.name.length > 120) return '問卷標題最多 120 字。';
    if (!this.model.description.trim()) return '請填寫問卷說明。';
    if (this.model.description.length > 3000) return '問卷說明最多 3,000 字。';
    if (!this.model.startDate || !this.model.endDate) return '請選擇開始與結束日期。';
    if (this.model.startDate < this.today || this.model.endDate < this.today) return '問卷日期不能早於今天。';
    if (this.model.endDate < this.model.startDate) return '結束日期不能早於開始日期。';
    return '';
  }
  datesChanged(): void {
    this.error = '';
    if (this.model.startDate && this.model.endDate && this.model.endDate < this.model.startDate) {
      this.model.endDate = ''; this.dateNotice = '結束日期早於新的開始日期，已清除；請重新選擇結束日期。';
    } else if (this.model.endDate) this.dateNotice = '';
    this.cache();
  }
  goStep(step: number): void {
    this.error = '';
    if (!this.locked && step > 0) { this.error = this.metadataError(); if (this.error) return; }
    if (step === 2 && !this.locked && (!this.model.questions.length || this.questionEditor)) { this.error = this.questionEditor ? '請先加入或取消目前正在編輯的題目。' : '至少加入一道題目後，才能預覽發布。'; return; }
    this.step = step; this.cache(); window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  newQuestion(type: QuestionType = 'single'): void { if (this.locked || this.questionEditor) return; if (this.model.questions.length >= 100) { this.error = '每份問卷最多 100 題，請先移除不需要的題目。'; return; } this.editingIndex = null; this.questionEditor = { id: crypto.randomUUID(), title: '', type, required: true, options: [this.newOption(), this.newOption()] }; this.error = ''; this.cache(); this.focusAfterRender('#question-title'); }
  newOption(): { id: string; label: string } { return { id: crypto.randomUUID(), label: '' }; }
  addOption(): void { if (this.questionEditor && this.questionEditor.options.length < 20) { this.questionEditor.options.push(this.newOption()); this.cache(); } }
  removeOption(index: number): void { if (this.questionEditor && this.questionEditor.options.length > 2) { this.questionEditor.options.splice(index, 1); this.cache(); } }
  editQuestion(index: number): void { if (this.locked || this.questionEditor) return; this.editingIndex = index; this.questionEditor = structuredClone(this.model.questions[index]); if (!this.questionEditor.options.length) this.questionEditor.options = [this.newOption(), this.newOption()]; this.error = ''; this.cache(); this.focusAfterRender('#question-title'); }
  cancelQuestion(): void { this.questionEditor = null; this.editingIndex = null; this.error = ''; this.cache(); this.focusAfterRender('#add-question'); }
  commitQuestion(): void {
    const q = this.questionEditor; if (!q || this.locked) return;
    if (!q.title.trim()) { this.error = '請填寫題目內容。'; return; }
    if (q.title.length > 300) { this.error = '題目內容最多 300 字。'; return; }
    if (this.editingIndex === null && this.model.questions.length >= 100) { this.error = '每份問卷最多 100 題。'; return; }
    if (q.type !== 'text' && (q.options.length < 2 || q.options.length > 20 || q.options.some(o => o.label.length > 200))) { this.error = '選擇題需有 2 至 20 個選項，每個選項最多 200 字。'; return; }
    if (q.type !== 'text' && (q.options.some(o => !o.label.trim()) || new Set(q.options.map(o => o.label.trim())).size !== q.options.length)) { this.error = '選項不能空白或重複。'; return; }
    const saved = structuredClone(q); saved.title = saved.title.trim(); saved.options = saved.type === 'text' ? [] : saved.options.map(o => ({ ...o, label: o.label.trim() }));
    if (this.editingIndex === null) this.model.questions.push(saved); else this.model.questions[this.editingIndex] = saved;
    this.questionEditor = null; this.editingIndex = null; this.error = ''; this.cache(); this.focusAfterRender('#add-question');
  }
  async removeQuestion(index: number): Promise<void> {
    if (this.locked || this.questionEditor || !await this.ui.ask('移除這道題目？', '只會從目前的編輯草稿移除，儲存問卷後才會正式生效。', '移除題目', true)) return;
    this.selectedQuestions.delete(this.model.questions[index].id); this.model.questions.splice(index, 1); this.cache();
  }
  get allQuestionsSelected(): boolean { return this.model.questions.length > 0 && this.model.questions.every(q => this.selectedQuestions.has(q.id)); }
  get someQuestionsSelected(): boolean { return this.model.questions.some(q => this.selectedQuestions.has(q.id)) && !this.allQuestionsSelected; }
  toggleQuestion(id: string): void { if (this.locked || this.questionEditor) return; this.selectedQuestions.has(id) ? this.selectedQuestions.delete(id) : this.selectedQuestions.add(id); }
  toggleAllQuestions(): void { if (this.locked || this.questionEditor) return; this.selectedQuestions = this.allQuestionsSelected ? new Set() : new Set(this.model.questions.map(q => q.id)); }
  async removeSelectedQuestions(): Promise<void> {
    if (this.locked || this.questionEditor || !this.selectedQuestions.size || !await this.ui.ask('移除選取的題目？', `將從編輯草稿移除 ${this.selectedQuestions.size} 題。儲存問卷後才會正式生效，原資料目前不會刪除。`, '移除選取題目', true)) return;
    this.model.questions = this.model.questions.filter(q => !this.selectedQuestions.has(q.id)); this.selectedQuestions.clear(); this.error = ''; this.cache();
  }
  move(index: number, direction: number): void { if (this.locked || this.questionEditor) return; const target = index + direction; if (target < 0 || target >= this.model.questions.length) return; [this.model.questions[index], this.model.questions[target]] = [this.model.questions[target], this.model.questions[index]]; this.cache(); }
  async save(published: boolean): Promise<void> {
    if (this.locked || this.notFound || this.saving) return;
    if (this.questionEditor) { this.error = '請先加入或取消目前正在編輯的題目。'; return; }
    if (this.model.questions.length > 100) { this.error = '每份問卷最多 100 題。'; return; }
    this.error = this.metadataError(); if (this.error || !this.model.questions.length) { this.error ||= '請先加入至少一道題目。'; return; }
    if (!await this.ui.ask(published ? '儲存並發布問卷？' : '儲存為草稿？', published ? '發布後會顯示在前台；開始日期到達後，問卷將無法編輯。' : '草稿只會顯示在管理工作台，不會顯示於前台。', published ? '儲存並發布' : '儲存草稿')) return;
    this.saving = true;
    try { await (this.owner?this.store.saveOwnSurvey({...this.model,published},this.originalVersion):this.store.saveSurvey({ ...this.model, published }, this.originalVersion)); try { sessionStorage.removeItem(this.draftKey); } catch { /* 已完成正式儲存 */ } await this.router.navigate([this.listRoute]); this.ui.toast(published ? this.owner&&this.model.unlisted?'問卷已發布，請從我的問卷取得填寫連結。':'問卷已發布，前台可以看到這份問卷。' : '問卷已儲存為草稿。'); }
    catch (e) { this.error = (e as Error).message; this.saving = false; }
  }
  async cancel(): Promise<void> {
    if (this.locked) { void this.router.navigate([this.listRoute]); return; }
    if (!await this.ui.ask('放棄這次編輯？', '此分頁中尚未儲存的變更會清除，原本已儲存的問卷不受影響。', '放棄編輯')) return;
    try { sessionStorage.removeItem(this.draftKey); } catch { /* 返回列表仍可操作 */ } void this.router.navigate([this.listRoute]);
  }
}

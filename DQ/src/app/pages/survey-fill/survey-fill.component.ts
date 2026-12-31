import { Component, ElementRef, Injector, afterNextRender, inject } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SurveyStore } from '../../core/survey-store';
import { Answers, Respondent, Survey, emptyRespondent, statusOf, validateAnswers } from '../../core/models';
import { Feedback } from '../../shared/ui';
@Component({ selector: 'app-survey-fill', imports: [FormsModule, RouterLink], templateUrl: './survey-fill.component.html' })
export class SurveyFillComponent {
  get completedQuestions(): number {
    return this.survey?.questions.filter(q => {
      const value=this.answers[q.id];
      return Array.isArray(value)?value.length>0:typeof value==='string'&&value.trim().length>0;
    }).length??0;
  }
  private readonly element: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly injector = inject(Injector);
  validationIssues: {label:string;target:string}[] = [];
  focusIssue(event: Event, target: string): void {
    event.preventDefault();
    const field = this.element.nativeElement.querySelector('#'+CSS.escape(target)) as HTMLElement | null;
    field?.focus(); field?.scrollIntoView({block:'center',behavior:'auto'});
  }
  private focusValidation(form: NgForm): void {
    const fields = [['respondentName','姓名','respondent-name'],['respondentPhone','手機','respondent-phone'],['respondentEmail','電子郵件','respondent-email'],['respondentAge','年齡','respondent-age']];
    this.validationIssues = fields.filter(([name])=>form.controls[name]?.invalid).map(([,label,target])=>({label,target}));
    for(const q of this.survey?.questions??[])if(q.required&&this.missing(q.id))this.validationIssues.push({label:q.title,target:'answer-'+q.id});
    afterNextRender(()=>{
      const summary = this.element.nativeElement.querySelector('#fill-error-summary') as HTMLElement | null;
      summary?.focus();
    },{injector:this.injector});
  }
  readonly store = inject(SurveyStore); readonly ui = inject(Feedback); private readonly router = inject(Router); private readonly route = inject(ActivatedRoute);
  surveyId = 0; respondent: Respondent = emptyRespondent(); answers: Answers = {}; error = ''; notice = ''; attempted = false; loadedVersion = '';
  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(params => {
      this.surveyId = Number(params.get('id')); this.respondent = emptyRespondent(); this.answers = {}; this.error = ''; this.notice = ''; this.attempted = false;
      const member=this.store.isServer?this.store.member.profile():null;
      if(member)this.respondent={name:member.name,phone:member.phone,email:member.email,age:null};
      const draft = this.store.draft(this.surveyId); const survey = this.survey; this.loadedVersion = survey?.updatedAt ?? '';if(member)void this.store.member.checkParticipation([this.surveyId],true);
      if (draft && survey && draft.version === survey.updatedAt) { this.respondent = structuredClone(draft.respondent); this.answers = structuredClone(draft.answers); this.notice = '已恢復這個分頁中尚未送出的填寫內容。'; }
      else if (draft) { this.notice = '問卷已更新，請依最新內容重新填寫。'; this.store.clearDraft(this.surveyId); }
      if(member)this.respondent.email=member.email;
    });
  }
  get survey(): Survey | undefined { const s = this.store.survey(this.surveyId); return s?.published ? s : undefined; }
  get blocked(): string { const s = this.survey; if (!s) return '找不到這份問卷，或問卷尚未發布。'; if (statusOf(s) === '尚未開始') return '這份問卷尚未開始，請在開放期間再來填寫。'; if (statusOf(s) === '已結束') return s.unlisted?'這份問卷已停止接受作答。':'這份問卷已結束，現在可以查看統計結果。'; if(this.store.isServer&&this.store.member.profile()){if(this.store.member.submittedQuizIds().has(this.surveyId))return '你已經填寫過這份問卷，無法重複填寫。';if(!this.store.member.checkedQuizIds().has(this.surveyId))return this.store.member.participationError() || '正在確認你的填寫紀錄，請稍候。';} if (s.updatedAt !== this.loadedVersion) return '問卷內容已更新，請重新整理後再填寫。'; return ''; }
  cache(): void {
    this.error = ''; this.validationIssues = []; const survey = this.survey; if (!survey || this.blocked) return;
    try { this.store.saveDraft({ surveyId: survey.id, version: survey.updatedAt, respondent: this.respondent, answers: this.answers }); }
    catch (e) { this.error = (e as Error).message; }
  }
  setAnswer(id: string, value: string): void { this.answers[id] = value; this.cache(); }
  selected(id: string, option: string): boolean { const value = this.answers[id]; return Array.isArray(value) && value.includes(option); }
  toggle(id: string, option: string, event: Event): void {
    const values = Array.isArray(this.answers[id]) ? [...this.answers[id] as string[]] : [];
    this.answers[id] = (event.target as HTMLInputElement).checked ? [...values, option] : values.filter(v => v !== option); this.cache();
  }
  missing(id: string): boolean { const value = this.answers[id]; return this.attempted && (!value || (Array.isArray(value) ? !value.length : !value.trim())); }
  next(form: NgForm): void {
    this.attempted = true; form.control.markAllAsTouched(); const survey = this.survey; if (!survey || this.blocked) { this.error = this.blocked; return; }
    this.respondent.name = this.respondent.name.trim(); this.respondent.email = this.respondent.email.trim();
    this.error = validateAnswers(survey, this.respondent, this.answers);
    if (form.invalid || this.error) { this.error ||= '請修正基本資料的格式。'; this.focusValidation(form); return; }
    if (!this.store.isServer) this.store.refresh();
    if (this.store.duplicate(survey.id, this.respondent.email)) { this.error = '這個 Email 已經填寫過這份問卷，請勿重複填寫。'; return; }
    try { this.store.saveDraft({ surveyId: survey.id, version: survey.updatedAt, respondent: this.respondent, answers: this.answers }); void this.router.navigate(['/surveys', survey.id, 'confirm'],{queryParamsHandling:'preserve'}); }
    catch (e) { this.error = (e as Error).message; }
  }
  async cancel(): Promise<void> {
    if (!await this.ui.ask('離開這份問卷？', '尚未送出的填寫內容將會清除。', '離開問卷')) return;
    this.store.clearDraft(this.surveyId); void this.router.navigate(['/']);
  }
}

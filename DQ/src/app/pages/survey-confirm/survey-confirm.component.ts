import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SurveyStore } from '../../core/survey-store';
import { FillDraft, Survey, statusOf, validateAnswers } from '../../core/models';
import { Feedback } from '../../shared/ui';
import { AnswerSummaryComponent } from '../../shared/answer-summary';
@Component({ selector: 'app-survey-confirm', imports: [RouterLink, AnswerSummaryComponent], templateUrl: './survey-confirm.component.html' })
export class SurveyConfirmComponent {
  readonly store = inject(SurveyStore); readonly ui = inject(Feedback); readonly router = inject(Router);
  id = 0; draft: FillDraft | null = null; error = ''; busy = false;
  constructor() { inject(ActivatedRoute).paramMap.pipe(takeUntilDestroyed()).subscribe(params => { this.id = Number(params.get('id')); this.draft = this.store.draft(this.id); this.error = '';if(this.draft&&this.store.member.profile())this.draft.respondent.email=this.store.member.profile()!.email;if(this.draft&&this.store.isServer&&this.store.member.profile())void this.store.member.checkParticipation([this.id],true); }); }
  get confirmationUrl():string{return '/surveys/'+this.id+'/confirm'+location.search;}
  get survey(): Survey | undefined { const s = this.store.survey(this.id); return s?.published ? s : undefined; }
  get blocked(): string {
    const s = this.survey; if (!s || statusOf(s) !== '進行中') return '問卷不存在或目前不開放填寫。';
    if(this.store.member.profile()?.emailVerified===false)return '請先至會員資料完成 Email 驗證後再送出。';
    if (!this.draft) return '還沒有可確認的填寫內容，請先完成問卷。';
    if(this.store.isServer&&this.store.member.profile()){if(this.store.member.submittedQuizIds().has(this.id))return '你已經填寫過這份問卷，不需再次送出。';if(!this.store.member.checkedQuizIds().has(this.id))return this.store.member.participationError() || '正在確認你的填寫紀錄，請稍候。';}
    if (this.draft.version !== s.updatedAt) return '問卷內容已更新，請回到填寫頁重新確認。';
    return validateAnswers(s, this.draft.respondent, this.draft.answers);
  }
  async edit(): Promise<void> { if (await this.ui.ask('返回修改內容？', '剛才填寫的內容會完整保留。', '返回修改')) void this.router.navigate(['/surveys', this.id, 'fill'],{queryParamsHandling:'preserve'}); }
  async submit(): Promise<void> {
    if (this.busy || this.blocked || !this.draft) return;
    if (!await this.ui.ask('確認送出這份問卷？', '送出後將無法修改，同一個 Email 也不能再次填寫這份問卷。', '送出問卷')) return;
    this.busy = true;
    try { await this.store.submit(this.draft); await this.router.navigate(['/']); this.ui.toast('問卷已成功送出。'); }
    catch (e) { this.error = (e as Error).message; this.busy = false; }
  }
}

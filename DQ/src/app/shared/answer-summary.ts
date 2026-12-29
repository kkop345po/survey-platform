import { Component, Input } from '@angular/core';
import { Survey, Respondent, Answers, answerText } from '../core/models';
@Component({ selector: 'app-answer-summary', template: `
  <section class="card respondent-summary"><h2 class="section-title">基本資料</h2><dl class="detail-grid">
    <div><dt>姓名</dt><dd>{{ respondent.name }}</dd></div><div><dt>手機</dt><dd>{{ respondent.phone }}</dd></div>
    <div><dt>電子郵件</dt><dd>{{ respondent.email }}</dd></div><div><dt>年齡</dt><dd>{{ respondent.age === null ? '未填寫' : respondent.age + ' 歲' }}</dd></div>
  </dl></section>
  <section class="card"><h2 class="section-title">問卷回答</h2>
  @for (q of survey.questions; track q.id; let i = $index) { <div class="answer-block"><span class="question-number">{{ i + 1 < 10 ? '0' : '' }}{{ i + 1 }}</span><div><h3>{{ q.title }} @if (q.required) { <span class="required">必填</span> }</h3><p class="answer-text">{{ text(q, answers[q.id]) }}</p></div></div> }
  </section>` })
export class AnswerSummaryComponent { @Input({ required: true }) survey!: Survey; @Input({ required: true }) respondent!: Respondent; @Input({ required: true }) answers!: Answers; readonly text = answerText; }

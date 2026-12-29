import { Component, Input } from '@angular/core';
import { Survey } from '../core/models';
@Component({ selector: 'app-survey-preview', template: `
  <section class="card"><span class="section-kicker">問卷預覽</span><h2 style="margin:14px 0">{{ survey.name }}</h2><p class="muted" style="font-size:12px">{{ survey.startDate }} — {{ survey.endDate }}</p><p class="survey-description">{{ survey.description }}</p></section>
  <section class="card"><h2 class="section-title">基本資料</h2><p class="muted" style="font-size:13px;margin-bottom:0">固定收集姓名、手機、電子郵件（必填）與年齡（選填）。</p></section>
  @for (q of survey.questions; track q.id; let i = $index) { <section class="card question-card"><div class="question-heading"><span class="question-number">{{ i + 1 < 10 ? '0' : '' }}{{ i + 1 }}</span><div><h3>{{ q.title }} @if(q.required) { <span class="required">必填</span> } @else { <span class="optional">選填</span> }</h3><p class="question-kind">{{ q.type === 'single' ? '單選題' : q.type === 'multiple' ? '複選題' : '文字題' }}</p></div></div>
    @if (q.type === 'text') { <div class="text-response">填答者的文字回答將顯示於此。</div> } @else { <div class="option-list">@for (o of q.options; track o.id) { <div class="option-item" style="cursor:default"><span class="muted">{{ q.type === 'single' ? '○' : '□' }}</span>{{ o.label }}</div> }</div> }</section> }
  @empty { <section class="card empty"><p>尚未加入題目。</p></section> }
  ` })
export class SurveyPreviewComponent { @Input({ required: true }) survey!: Survey; }

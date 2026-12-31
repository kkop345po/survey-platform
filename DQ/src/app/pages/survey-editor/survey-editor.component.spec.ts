import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { SurveyEditorComponent } from './survey-editor.component';
import { SurveyStore } from '../../core/survey-store';
import { Feedback } from '../../shared/ui';
import { Question } from '../../core/models';

describe('Question editor draft safety', () => {
  const key = 'dq.editor.new';
  const question = (id: string): Question => ({ id, title: '選擇題', type: 'single', required: true,
    options: [{ id: id + '-1', label: '甲' }, { id: id + '-2', label: '乙' }] });
  const create = () => TestBed.createComponent(SurveyEditorComponent).componentInstance;
  beforeEach(() => {
    sessionStorage.removeItem(key);
    TestBed.configureTestingModule({imports:[SurveyEditorComponent],providers: [provideRouter([]),
      {provide: ActivatedRoute, useValue: {paramMap: of(convertToParamMap({})), snapshot: {data: {}}}},
      {provide: SurveyStore, useValue: {isServer: false, survey: () => undefined}},
      {provide: Feedback, useValue: {ask: jasmine.createSpy().and.resolveTo(true)}}]}).overrideComponent(SurveyEditorComponent,{set:{template:'',imports:[]}});
  });
  afterEach(() => sessionStorage.removeItem(key));
  it('restores unfinished question edits without mutating the committed question', () => {
    const editor = create(); editor.model.name = '問卷'; editor.model.description = '說明';
    editor.model.questions = [question('q1')]; editor.step = 1; editor.editQuestion(0);
    editor.questionEditor!.title = '編輯尚未完成'; editor.questionEditor!.options[0].label = '新選項'; editor.cache();
    const restored = create();
    expect(restored.step).toBe(1); expect(restored.editingIndex).toBe(0);
    expect(restored.questionEditor!.title).toBe('編輯尚未完成');
    expect(restored.questionEditor!.options[0].label).toBe('新選項');
    expect(restored.model.questions[0].title).toBe('選擇題');
  });
  it('does not resurrect cancelled unfinished questions', () => {
    const editor = create(); editor.newQuestion(); editor.questionEditor!.title = '取消的題目'; editor.cache(); editor.cancelQuestion();
    expect(create().questionEditor).toBeNull();
  });
  it('ignores malformed cached question edits instead of crashing', () => {
    const editor = create(); editor.newQuestion();
    const raw = JSON.parse(sessionStorage.getItem(key)!); raw.questionEditor.options = null;
    sessionStorage.setItem(key, JSON.stringify(raw));
    expect(create().questionEditor).toBeNull();
  });
  it('clears an inverted end date but preserves a same-day interval', () => {
    const editor = create(); editor.model.startDate = '2099-02-02'; editor.model.endDate = '2099-02-01'; editor.datesChanged();
    expect(editor.model.endDate).toBe('');
    expect(editor.dateNotice).toContain('已清除');
    editor.model.endDate = editor.model.startDate; editor.datesChanged();
    expect(editor.model.endDate).toBe('2099-02-02');
    expect(editor.dateNotice).toBe('');
  });
  it('removes selected question identities even after reordering', async () => {
    const editor = create(); editor.model.questions = [question('q1'), question('q2'), question('q3')];
    editor.toggleQuestion('q1'); editor.move(0, 1); await editor.removeSelectedQuestions();
    expect(editor.model.questions.map(q => q.id)).toEqual(['q2', 'q3']);
    expect(editor.selectedQuestions.size).toBe(0);
  });
  it('enforces the same 100-question cap as the write API', () => {
    const editor = create(); editor.model.questions = Array.from({length: 100}, (_, i) => question(String(i)));
    editor.newQuestion(); expect(editor.questionEditor).toBeNull(); expect(editor.error).toContain('100');
    editor.editQuestion(0); editor.questionEditor!.title = '仍可編輯'; editor.commitQuestion();
    expect(editor.model.questions.length).toBe(100); expect(editor.model.questions[0].title).toBe('仍可編輯');
  });
});

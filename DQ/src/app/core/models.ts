export type QuestionType = 'single' | 'multiple' | 'text';
export interface QuestionOption { id: string; label: string; }
export interface Question { id: string; title: string; type: QuestionType; required: boolean; options: QuestionOption[]; }
export interface Survey { closedAt?: string | null; owned?: boolean; unlisted?: boolean; shareToken?: string; id: number; name: string; description: string; startDate: string; endDate: string; published: boolean; questions: Question[]; updatedAt: string; questionCount?: number; responseCount?: number; serverStatus?: SurveyStatus; }
export interface Respondent { name: string; phone: string; email: string; age: number | null; }
export type Answers = Record<string, string | string[]>;
export interface FillDraft { surveyId: number; version: string; respondent: Respondent; answers: Answers; }
export interface SurveyResponse { id: number; surveyId: number; respondent: Respondent; answers: Record<string, string>; submittedAt: string; demo?: boolean; }
export interface Database { version: 1; surveys: Survey[]; responses: SurveyResponse[]; nextSurveyId: number; nextResponseId: number; }
export type SurveyStatus = '未發佈' | '尚未開始' | '進行中' | '已結束';

export function dateKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function offsetDate(days: number): string { const d = new Date(); d.setDate(d.getDate() + days); return dateKey(d); }
export function statusOf(survey: Survey): SurveyStatus {
  if (survey.serverStatus) return survey.serverStatus;
  if (!survey.published) return '未發佈';
  const today = dateKey();
  if (today < survey.startDate) return '尚未開始';
  if (today > survey.endDate) return '已結束';
  return '進行中';
}
export function editable(survey: Survey): boolean { return !survey.published || statusOf(survey) === '尚未開始'; }
export function resultsAvailable(survey: Survey): boolean { return ['進行中', '已結束'].includes(statusOf(survey)); }
export function emptyRespondent(): Respondent { return { name: '', phone: '', email: '', age: null }; }
export function validAnswers(value: unknown): value is Answers {
  return !!value && typeof value === 'object' && !Array.isArray(value) && Object.values(value).every(answer => typeof answer === 'string' || (Array.isArray(answer) && answer.every(item => typeof item === 'string')));
}
export function validRespondent(value: unknown): value is Respondent {
  if (!value || typeof value !== 'object') return false;
  const r = value as Respondent;
  return typeof r.name === 'string' && typeof r.phone === 'string' && typeof r.email === 'string' && (r.age === null || (typeof r.age === 'number' && Number.isFinite(r.age)));
}
export function validSurvey(value: unknown): value is Survey {
  if (!value || typeof value !== 'object') return false;
  const s = value as Survey;
  return Number.isInteger(s.id) && s.id > 0 && typeof s.name === 'string' && typeof s.description === 'string' && typeof s.updatedAt === 'string' && typeof s.startDate === 'string' && typeof s.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.startDate) && /^\d{4}-\d{2}-\d{2}$/.test(s.endDate) && typeof s.published === 'boolean' && Array.isArray(s.questions) && s.questions.every(q => q && typeof q.id === 'string' && typeof q.title === 'string' && typeof q.required === 'boolean' && ['single','multiple','text'].includes(q.type) && Array.isArray(q.options) && q.options.every(o => o && typeof o.id === 'string' && !o.id.includes(';') && typeof o.label === 'string'));
}
export function answerText(question: Question, value: string | string[] | undefined): string {
  if (!value || !value.length) return '未填寫';
  if (question.type === 'text') return String(value);
  const ids = Array.isArray(value) ? value : value.split(';');
  return question.options.filter(o => ids.includes(o.id)).map(o => o.label).join('、') || '未填寫';
}
export function validateAnswers(survey: Survey, respondent: Respondent, answers: Answers): string {
  if (!respondent.name.trim()) return '請填寫姓名。';
  if (!/^09\d{8}$/.test(respondent.phone)) return '手機請輸入 09 開頭的 10 碼號碼。';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(respondent.email.trim())) return '請填寫有效的電子郵件地址。';
  if (respondent.age !== null && (!Number.isInteger(respondent.age) || respondent.age < 0 || respondent.age > 150)) return '年齡請填寫 0 至 150 的整數，或留空。';
  for (const q of survey.questions) {
    const value = answers[q.id];
    const present = Array.isArray(value) ? value.length > 0 : typeof value === 'string' && value.trim().length > 0;
    if (q.required && !present) return `請回答「${q.title}」。`;
    if (q.type === 'text' && value && (typeof value !== 'string' || value.length > 2000)) return `「${q.title}」最多可填寫 2,000 字。`;
    if (q.type !== 'text' && present) {
      const values = Array.isArray(value) ? value : [value];
      if ((q.type === 'single' && values.length !== 1) || values.some(v => !q.options.some(o => o.id === v))) return `「${q.title}」的選項已變更，請重新選擇。`;
    }
  }
  return '';
}

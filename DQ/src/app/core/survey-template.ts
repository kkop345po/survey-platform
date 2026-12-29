import { Survey, dateKey } from './models';

export const TEMPLATE_MAX_BYTES = 1024 * 1024;
export function templateJson(survey: Survey): string {
  return JSON.stringify({format: 'survey-platform-template', version: 1, survey: {
    title: survey.name, description: survey.description, questions: survey.questions.map(q => ({
      title: q.title, type: q.type, required: q.required, options: q.options.map(o => o.label)
    }))
  }}, null, 2);
}

export function parseTemplate(text: string): Survey {
  if (new TextEncoder().encode(text).length > TEMPLATE_MAX_BYTES) throw Error('範本檔案不可超過 1 MB。');
  let input: any;
  try { input = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { throw Error('檔案不是有效的 JSON 問卷範本。'); }
  if (input?.format !== 'survey-platform-template' || input.version !== 1) throw Error('不支援的問卷範本格式或版本，請使用本平台匯出的 JSON。');
  const source = input.survey;
  const validText = (value: unknown, max: number): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
  if (!source || !validText(source.title,120) || !validText(source.description,3000) || !Array.isArray(source.questions) || source.questions.length < 1 || source.questions.length > 100) throw Error('範本需有標題、說明與 1 至 100 題，且不可超過欄位字數限制。');
  const questions = source.questions.map((q: any) => {
    if (!q || !validText(q.title,300) || !['single','multiple','text'].includes(q.type) || typeof q.required !== 'boolean' || !Array.isArray(q.options)) throw Error('範本題目格式不正確，僅支援單選、複選與文字題。');
    if (q.type === 'text' ? q.options.length !== 0 : (q.options.length < 2 || q.options.length > 20 || q.options.some((o: unknown) => !validText(o,200)) || new Set(q.options.map((o: string) => o.trim())).size !== q.options.length)) throw Error('選擇題需要 2 至 20 個非空白、不重複的選項；文字題不可帶入選項。');
    return {id: crypto.randomUUID(), title: q.title.trim(), type: q.type, required: q.required,
      options: q.options.map((label: string) => ({id: crypto.randomUUID(), label: label.trim()}))};
  });
  const end = new Date(); end.setDate(end.getDate()+30);
  return {id: 0, name: source.title.trim(), description: source.description.trim(), questions,
    startDate: dateKey(), endDate: dateKey(end), published: false, updatedAt: ''};
}

export function downloadFile(content: string | Blob, name: string, mime = 'application/json;charset=utf-8'): void {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], {type: mime}));
  const link = document.createElement('a'); link.href = url;
  link.download = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').slice(0,150);
  link.click(); setTimeout(() => URL.revokeObjectURL(url),1000);
}

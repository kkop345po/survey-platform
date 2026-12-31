import { Injectable, signal, inject } from '@angular/core';
import { Database, FillDraft, Survey, SurveyResponse, editable, resultsAvailable, statusOf, validateAnswers, dateKey, validAnswers, validRespondent, validSurvey } from './models';
import { createSeed } from './seed';
import { SurveyApi, QuizStatisticsDto, summaryToSurvey, queryError, writeError } from './survey-api';
import { HttpErrorResponse } from '@angular/common/http';
import { MemberSession } from './member-session';

export const DATABASE_KEY = 'dq.frontend.v1';
export const SOURCE_KEY = 'dq.datasource';
export type DataSource = 'mysql' | 'demo';
@Injectable({ providedIn: 'root' })
export class SurveyStore {
  readonly warning = signal('');
  readonly loading = signal(false);
  readonly error = signal('');
  readonly source = signal<DataSource>(this.preferredSource());
  readonly authenticated = signal(false);
  readonly member=inject(MemberSession);
  private adminMode = false;
  private sourceGeneration = 0;
  private listRequest = 0;
  private readonly api = inject(SurveyApi);
  private readonly aggregates = signal<Record<number, QuizStatisticsDto>>({});
  private readonly state = signal<Database>(this.isServer ? this.emptyDatabase() : this.load());
  readonly db = this.state.asReadonly();

  constructor() {
    window.addEventListener('storage', event => { if (!this.isServer && event.key === DATABASE_KEY) this.state.set(this.load()); });
  }
  get isServer(): boolean { return this.source() === 'mysql'; }
  private preferredSource(): DataSource { try { return localStorage.getItem(SOURCE_KEY) === 'demo' ? 'demo' : 'mysql'; } catch { return 'mysql'; } }
  private emptyDatabase(): Database { return { version: 1, surveys: [], responses: [], nextSurveyId: 1, nextResponseId: 1 }; }
  async initialize(admin = this.adminMode): Promise<void> {
    this.adminMode=admin;
    const generation = this.sourceGeneration; const request = ++this.listRequest;
    this.error.set(''); this.warning.set('');
    if (!this.isServer) { this.state.set(this.load()); this.loading.set(false); return; }
    this.loading.set(true);
    try {
      const summaries = await this.api.all(admin);
      if (generation !== this.sourceGeneration || request !== this.listRequest || !this.isServer) return;
      const previous = this.db().surveys;
      this.state.set({ ...this.emptyDatabase(), surveys: summaries.map(dto => summaryToSurvey(dto, previous.find(s => s.id === dto.id))) });
    } catch (error) { if (generation === this.sourceGeneration && request === this.listRequest && this.isServer) { this.state.set(this.emptyDatabase()); this.error.set(queryError(error)); } }
    finally { if (generation === this.sourceGeneration && request === this.listRequest) this.loading.set(false); }
  }
  async useSource(source: DataSource): Promise<void> {
    this.adminMode=false;this.authenticated.set(false);
    this.sourceGeneration++; this.source.set(source); this.aggregates.set({}); this.state.set(this.emptyDatabase());
    try { localStorage.setItem(SOURCE_KEY, source); } catch { this.warning.set('無法記住資料來源選擇，重新開啟時會使用 MySQL。'); }
    await this.initialize();
  }
  async ensureSurvey(id: number,admin = false,accessToken?:string): Promise<boolean> {
    if (!this.isServer) return !!this.survey(id);
    const generation = this.sourceGeneration;
    this.error.set('');
    try {
      const detail = await this.api.detail(id,admin,accessToken); if (generation !== this.sourceGeneration || !this.isServer) return false; const previous = this.survey(id);
      this.state.update(db => ({ ...db, surveys: [...db.surveys.filter(s => s.id !== id), { ...detail, responseCount: previous?.responseCount ?? 0 }] }));
      return true;
    } catch (error) {
      if (generation !== this.sourceGeneration || !this.isServer) return false;
      this.state.update(db => ({ ...db, surveys: db.surveys.filter(s => s.id !== id) }));
      if (!(error instanceof HttpErrorResponse && error.status === 404)) this.error.set(queryError(error));
      return false;
    }
  }
  async ensureOwnSurvey(id:number):Promise<boolean>{
    try{const saved=await this.api.ownDetail(id);this.state.update(db=>({...db,surveys:[saved,...db.surveys.filter(s=>s.id!==id)]}));return true;}
    catch(error){this.error.set(queryError(error));this.state.update(db=>({...db,surveys:db.surveys.filter(s=>s.id!==id)}));return false;}
  }
  async saveOwnSurvey(input:Survey,version:string|null):Promise<Survey>{try{return await this.api.ownSave(input,version);}catch(error){throw writeError(error);}}
  async ensureStatistics(id: number,mode:'public'|'admin'|'owner'='public'): Promise<boolean> {
    if (!this.isServer) return this.canViewResults(id);
    const generation = this.sourceGeneration;
    try { const value = await this.api.statistics(id,mode); if (generation !== this.sourceGeneration || !this.isServer) return false; this.aggregates.update(all => ({ ...all, [id]: value })); return true; }
    catch (error) { if (generation !== this.sourceGeneration || !this.isServer) return false; this.aggregates.update(all => { const copy = { ...all }; delete copy[id]; return copy; }); this.error.set(queryError(error)); return false; }
  }
  statistics(id: number): QuizStatisticsDto | undefined { return this.aggregates()[id]; }
  async checkAdmin():Promise<boolean> {
    if (!this.isServer) return true;
    try { const status=await this.api.session();this.authenticated.set(status.authenticated);return status.authenticated; }
    catch(error) {this.authenticated.set(false);this.error.set(queryError(error));return false;}
  }
  async login(key:string):Promise<void> { try { await this.api.login(key);this.authenticated.set(true); } catch(error){throw writeError(error);} }
  async logout():Promise<void> { await this.api.logout();this.authenticated.set(false);await this.initialize(false); }
  private draftKey(id: number): string { return this.isServer ? `dq.fill.mysql.${id}${this.member.profile() ? '.member.'+this.member.profile()!.id : ''}` : `dq.fill.${id}`; }
  private load(): Database {
    try {
      const raw = localStorage.getItem(DATABASE_KEY);
      if (!raw) { const seed = createSeed(); localStorage.setItem(DATABASE_KEY, JSON.stringify(seed)); return seed; }
      const data = JSON.parse(raw) as Database;
      if (data.version !== 1 || !Array.isArray(data.surveys) || !Array.isArray(data.responses) || !Number.isInteger(data.nextSurveyId) || !Number.isInteger(data.nextResponseId) || !data.surveys.every(validSurvey) || !data.responses.every(r => r && Number.isInteger(r.id) && Number.isInteger(r.surveyId) && typeof r.submittedAt === 'string' && validRespondent(r.respondent) && validAnswers(r.answers) && Object.values(r.answers).every(v => typeof v === 'string'))) throw new Error();
      if (data.nextSurveyId <= Math.max(0,...data.surveys.map(s => s.id)) || data.nextResponseId <= Math.max(0,...data.responses.map(r => r.id))) throw new Error();
      return data;
    } catch {
      this.warning.set('瀏覽器儲存空間無法讀取，暫時顯示示範資料。請確認儲存權限，並先備份需要保留的資料。');
      return createSeed();
    }
  }
  private commit(data: Database): void {
    try { localStorage.setItem(DATABASE_KEY, JSON.stringify(data)); }
    catch { throw new Error('資料無法儲存，可能是瀏覽器儲存空間已滿或被停用。請釋出空間後重試。'); }
    this.state.set(data);
  }
  refresh(): void { if (this.isServer) { void this.initialize(); } else this.state.set(this.load()); }
  survey(id: number): Survey | undefined { return this.db().surveys.find(s => s.id === id); }
  responses(id: number): SurveyResponse[] { return this.db().responses.filter(r => r.surveyId === id).sort((a, b) => b.id - a.id); }
  canViewResults(id: number): boolean { const survey = this.survey(id); return !!survey && !survey.unlisted && resultsAvailable(survey); }
  duplicate(id: number, email: string): boolean { return this.responses(id).some(r => r.respondent.email.trim().toLowerCase() === email.trim().toLowerCase()); }

  private async writeLock<T>(action: () => T): Promise<T> {
    // 同一瀏覽器的多個分頁共用一把鎖，避免同時讀寫覆蓋作答。
    return navigator.locks ? navigator.locks.request('dq.frontend.write', action) : action();
  }
  async saveSurvey(input: Survey, expectedVersion: string | null): Promise<Survey> {
    if (!this.isServer) return this.writeLock(() => this.saveSurveyNow(input, expectedVersion));
    const generation=this.sourceGeneration;
    try {
      const saved=await this.api.save(input,expectedVersion);
      if(generation!==this.sourceGeneration || !this.isServer) throw new Error('資料來源已切換，請回到 MySQL 確認儲存結果。');
      this.state.update(db=>({...db,surveys:[saved,...db.surveys.filter(s=>s.id!==saved.id)]}));return saved;
    } catch(error){throw writeError(error);}
  }
  async publishSurvey(id:number):Promise<void> {
    const survey=this.survey(id);if(!survey)throw new Error('找不到這份問卷。');
    if(!this.isServer){await this.saveSurvey({...survey,published:true},survey.updatedAt);return;}
    const generation=this.sourceGeneration;
    try {const saved=await this.api.publish(id,survey.updatedAt);
      if(generation!==this.sourceGeneration || !this.isServer)throw new Error('資料來源已切換，請回到 MySQL 確認發布結果。');
      this.state.update(db=>({...db,surveys:db.surveys.map(s=>s.id===id?saved:s)}));
    }catch(error){throw writeError(error);}
  }
  private saveSurveyNow(input: Survey, expectedVersion: string | null): Survey {
    this.refresh();
    const data = structuredClone(this.db());
    const existing = input.id ? data.surveys.find(s => s.id === input.id) : undefined;
    if (input.id && !existing) throw new Error('問卷已被刪除，請返回列表。');
    if (existing && (!editable(existing) || existing.updatedAt !== expectedVersion)) throw new Error('問卷已開始或已被其他頁面修改，請重新開啟後確認。');
    if (!input.name.trim() || !input.description.trim() || input.name.length > 120 || input.description.length > 3000 || !/^\d{4}-\d{2}-\d{2}$/.test(input.startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(input.endDate) || input.startDate < dateKey() || input.endDate < input.startDate) throw new Error('請檢查標題、說明與日期；日期不可早於今天，結束日期不可早於開始日期。');
    if (!input.questions.length || input.questions.some(q => !q.title.trim() || (q.type !== 'text' && (q.options.length < 2 || q.options.some(o => !o.label.trim()) || new Set(q.options.map(o => o.label.trim())).size !== q.options.length)))) throw new Error('至少需要一個題目；選擇題需要兩個以上、不重複且非空白的選項。');
    const saved = structuredClone(input);
    saved.id = existing?.id ?? data.nextSurveyId++;
    saved.name = saved.name.trim(); saved.description = saved.description.trim();
    saved.updatedAt = new Date().toISOString();
    saved.questions.forEach(q => { q.title = q.title.trim(); q.options.forEach(o => o.label = o.label.trim()); });
    data.surveys = existing ? data.surveys.map(s => s.id === saved.id ? saved : s) : [saved, ...data.surveys];
    this.commit(data); return saved;
  }
  async deleteSurveys(ids: number[]): Promise<void> {
    if(!this.isServer)return this.writeLock(()=>this.deleteSurveysNow(ids));
    const generation=this.sourceGeneration;
    const surveys=ids.map(id=>this.survey(id));
    if(!ids.length || surveys.some(s=>!s))throw new Error('請重新載入並確認要刪除的問卷。');
    try {
      const result=await this.api.delete(surveys as Survey[]);
      if(generation!==this.sourceGeneration || !this.isServer)throw new Error('資料來源已切換，請回到 MySQL 確認刪除結果。');
      this.listRequest++;
      const removed=new Set(result.deletedIds);
      this.state.update(db=>({...db,surveys:db.surveys.filter(s=>!removed.has(s.id)),responses:db.responses.filter(r=>!removed.has(r.surveyId))}));
      this.aggregates.update(all=>Object.fromEntries(Object.entries(all).filter(([id])=>!removed.has(Number(id)))));
      result.deletedIds.forEach(id=>this.clearDraft(id));
    } catch(error){throw writeError(error);}
  }
  private deleteSurveysNow(ids: number[]): void {
    this.refresh(); const data = structuredClone(this.db());
    if (!ids.length || ids.some(id => { const s = data.surveys.find(item => item.id === id); return !s || !editable(s); })) throw new Error('只能刪除未發佈或尚未開始的問卷，請重新確認選取項目。');
    data.surveys = data.surveys.filter(s => !ids.includes(s.id));
    data.responses = data.responses.filter(r => !ids.includes(r.surveyId));
    this.commit(data);
  }
  saveDraft(draft: FillDraft): void {
    try { sessionStorage.setItem(this.draftKey(draft.surveyId), JSON.stringify(draft)); }
    catch { throw new Error('暫存失敗，請確認瀏覽器允許使用工作階段儲存空間。'); }
  }
  draft(id: number): FillDraft | null {
    try {
      const value = JSON.parse(sessionStorage.getItem(this.draftKey(id)) ?? 'null');
      if (!value) return null;
      if (value.surveyId === id && typeof value.version === 'string' && validRespondent(value.respondent) && validAnswers(value.answers)) return value;
      this.clearDraft(id); this.warning.set('已忽略格式不正確的填寫暫存，請重新填寫這份問卷。'); return null;
    } catch { return null; }
  }
  clearDraft(id: number): void { try { sessionStorage.removeItem(this.draftKey(id)); } catch { /* 資料已送出時，不影響成功結果。 */ } }
  async submit(draft: FillDraft): Promise<SurveyResponse> {
    if (!this.isServer) return this.writeLock(() => this.submitNow(draft));
    const survey=this.survey(draft.surveyId);if(!survey)throw new Error('找不到這份問卷。');
    const error=validateAnswers(survey,draft.respondent,draft.answers);if(error)throw new Error(error);
    const generation=this.sourceGeneration;
    try {
      const receipt=await this.api.submit(draft,survey,this.member.profile()?.id);
      if(generation!==this.sourceGeneration || !this.isServer)throw new Error('資料來源已切換，請回到 MySQL 確認送出結果。');
      this.clearDraft(draft.surveyId);this.aggregates.update(all=>{const next={...all};delete next[draft.surveyId];return next;});
        this.member.markSubmitted(draft.surveyId);
      this.state.update(db=>({...db,surveys:db.surveys.map(s=>s.id===draft.surveyId?{...s,responseCount:(s.responseCount??0)+1}:s)}));
      return {id:receipt.submissionId,surveyId:receipt.quizId,submittedAt:receipt.submittedAt,respondent:draft.respondent,answers:{}};
    } catch(error){throw writeError(error);}
  }
  private submitNow(draft: FillDraft): SurveyResponse {
    this.refresh();
    const survey = this.survey(draft.surveyId);
    if (!survey || statusOf(survey) !== '進行中') throw new Error('這份問卷目前不開放填寫。');
    if (survey.updatedAt !== draft.version) throw new Error('問卷內容已更新，請返回填寫頁重新確認。');
    const error = validateAnswers(survey, draft.respondent, draft.answers);
    if (error) throw new Error(error);
    if (this.duplicate(survey.id, draft.respondent.email)) throw new Error('這個 Email 已經填寫過這份問卷，請勿重複送出。');
    const data = structuredClone(this.db());
    const answers: Record<string, string> = {};
    survey.questions.forEach(q => { const value = draft.answers[q.id]; answers[q.id] = Array.isArray(value) ? value.join(';') : value?.trim() ?? ''; });
    const response: SurveyResponse = { id: data.nextResponseId++, surveyId: survey.id, respondent: { ...draft.respondent, name: draft.respondent.name.trim(), email: draft.respondent.email.trim().toLowerCase() }, answers, submittedAt: new Date().toISOString() };
    data.responses.push(response); this.commit(data); this.clearDraft(survey.id); return response;
  }
}

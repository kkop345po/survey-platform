import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { Survey, SurveyStatus, FillDraft, SurveyResponse } from './models';

export interface OwnQuizDto {survey:QuizDetailDto;visibility:'PUBLIC'|'UNLISTED';shareToken:string;closedAt?:string|null;}
interface Envelope<T> { success: boolean; message: string; data: T; }
export interface QuizSummaryDto {
  id: number; title: string; description: string; startDate: string; endDate: string;
  isPublished: boolean; version: number; updatedAt: string; status: SurveyStatus;
  questionCount: number; submissionCount: number;
}
export interface QuizDetailDto extends Omit<QuizSummaryDto, 'questionCount' | 'submissionCount'> {
  questions: { id: number; questionNo: number; title: string; type: 'SINGLE' | 'MULTIPLE' | 'TEXT'; isRequired: boolean;
    options: { id: number; optionNo: number; optionText: string }[] }[];
}
export interface QuizPageDto { content: QuizSummaryDto[]; page: number; size: number; totalElements: number; totalPages: number; }
export interface SubmissionSummary { id:number;name:string;email:string;submittedAt:string;demo?:boolean; }
export interface SubmissionPage { content:SubmissionSummary[];page:number;size:number;totalElements:number;totalPages:number; }
export interface QuizStatisticsDto {
  quizId: number; submissionCount: number;
  questions: { questionId: number; answeredCount: number; options: { optionId: number; selectCount: number }[]; textAnswers: string[] }[];
}
export function summaryToSurvey(dto: QuizSummaryDto, previous?: Survey): Survey {
  const revision = `${dto.updatedAt}#${dto.version}`;
  return { id: dto.id, name: dto.title, description: dto.description, startDate: dto.startDate, endDate: dto.endDate,
    published: dto.isPublished, updatedAt: revision, serverStatus: dto.status,
    questionCount: dto.questionCount, responseCount: dto.submissionCount,
    questions: previous?.updatedAt === revision ? previous.questions : [] };
}
@Injectable({ providedIn: 'root' })
export class SurveyApi {
  private readonly http = inject(HttpClient, { optional: true });
  private async get<T>(url: string, params?: HttpParams): Promise<T> {
    if (!this.http) throw new Error('尚未設定 HTTP 連線服務。');
    const response = await firstValueFrom(this.http.get<Envelope<T>>(url, { params }).pipe(timeout(8000)));
    if (!response.success) throw new Error(response.message);
    return response.data;
  }
  page(page = 0, size = 100, admin = false): Promise<QuizPageDto> {
    return this.get(admin ? '/api/admin/quizzes' : '/api/quizzes', new HttpParams().set('page', page).set('size', size));
  }
  async all(admin = false): Promise<QuizSummaryDto[]> {
    const first = await this.page(0,100,admin); const result = [...first.content];
    for (let page = 1; page < first.totalPages; page++) result.push(...(await this.page(page,100,admin)).content);
    return result;
  }
  async detail(id: number, admin = false, accessToken?:string): Promise<Survey> {
    const access=admin||!accessToken?'':'?access='+encodeURIComponent(accessToken);
    const result=this.toSurvey(await this.get<QuizDetailDto>(`${admin ? '/api/admin/quizzes' : '/api/quizzes'}/${id}${access}`));
    return {...result,unlisted:!!access};
  }
  toSurvey(dto: QuizDetailDto): Survey {
    return { ...summaryToSurvey({ ...dto, questionCount: dto.questions.length, submissionCount: 0 }),
      questions: dto.questions.map(q => ({ id: String(q.id), title: q.title, type: q.type.toLowerCase() as 'single' | 'multiple' | 'text', required: q.isRequired,
        options: q.options.map(o => ({ id: String(o.id), label: o.optionText })) })) };
  }
  statistics(id: number,mode:'public'|'admin'|'owner'='public'): Promise<QuizStatisticsDto> { return this.get(`${mode==='owner'?'/api/member/quizzes':mode==='admin'?'/api/admin/quizzes':'/api/quizzes'}/${id}/statistics`); }
  private accessQuery():string {const token=new URLSearchParams(location.search).get('access');return token&&/^[a-f0-9]{32}$/.test(token)?'?access='+token:'';}
  private ownSurvey(dto:OwnQuizDto):Survey{return {...this.toSurvey(dto.survey),owned:true,closedAt:dto.closedAt,unlisted:dto.visibility==='UNLISTED',shareToken:dto.shareToken};}
  async ownList():Promise<Survey[]>{return (await this.get<OwnQuizDto[]>('/api/member/quizzes')).map(dto=>this.ownSurvey(dto));}
  async ownDetail(id:number):Promise<Survey>{return this.ownSurvey(await this.get<OwnQuizDto>('/api/member/quizzes/'+id));}
  async ownSave(input:Survey,expectedVersion:string|null):Promise<Survey>{
    const survey={title:input.name,description:input.description,startDate:input.startDate,endDate:input.endDate,published:input.published,version:expectedVersion===null?null:this.version(expectedVersion),questions:input.questions.map(q=>({title:q.title,type:q.type.toUpperCase(),required:q.required,options:q.options.map(o=>o.label)}))};
    return this.ownSurvey(await this.mutate<OwnQuizDto>(input.id?'PUT':'POST','/api/member/quizzes'+(input.id?'/'+input.id:''),{survey,visibility:input.unlisted===false?'PUBLIC':'UNLISTED'}));
  }
  async ownClose(survey:Survey):Promise<Survey>{return this.ownSurvey(await this.mutate<OwnQuizDto>('POST','/api/member/quizzes/'+survey.id+'/close',{version:this.version(survey.updatedAt)}));}
  async ownPublish(survey:Survey):Promise<Survey>{return this.ownSurvey(await this.mutate<OwnQuizDto>('POST','/api/member/quizzes/'+survey.id+'/publish',{version:this.version(survey.updatedAt)}));}
  private async mutate<T>(method: 'POST' | 'PUT' | 'DELETE', url: string, body?: unknown): Promise<T> {
    if (!this.http) throw new Error('尚未設定 HTTP 連線服務。');
    // 寫入不自動重試，避免網路逾時後重複建立資料。
    const response=await firstValueFrom(this.http.request<Envelope<T>>(method,url,{body,headers:{'X-Survey-Request':'1'}}).pipe(timeout(15000)));
    if (!response.success) throw new Error(response.message);
    return response.data;
  }
  session(): Promise<{authenticated:boolean}> { return this.get('/api/admin/session'); }
  login(key:string): Promise<{authenticated:boolean}> { return this.mutate('POST','/api/admin/session',{key}); }
  logout(): Promise<{authenticated:boolean}> { return this.mutate('DELETE','/api/admin/session'); }
  async save(input:Survey, expectedVersion:string|null): Promise<Survey> {
    const body={title:input.name,description:input.description,startDate:input.startDate,endDate:input.endDate,published:input.published,
      version:expectedVersion===null?null:this.version(expectedVersion),
      questions:input.questions.map(q=>({title:q.title,type:q.type.toUpperCase(),required:q.required,options:q.options.map(o=>o.label)}))};
    return this.toSurvey(await this.mutate<QuizDetailDto>(input.id?'PUT':'POST',input.id?`/api/admin/quizzes/${input.id}`:'/api/admin/quizzes',body));
  }
  async publish(id:number,revision:string):Promise<Survey> { return this.toSurvey(await this.mutate<QuizDetailDto>('POST',`/api/admin/quizzes/${id}/publish`,{version:this.version(revision)})); }
  delete(surveys:Survey[]):Promise<{deletedIds:number[]}> {
    return this.mutate('DELETE','/api/admin/quizzes',{quizzes:surveys.map(s=>({id:s.id,version:this.version(s.updatedAt)}))});
  }
  submissions(id:number,keyword='',page=0,size=10):Promise<SubmissionPage> {
    return this.get(`/api/admin/quizzes/${id}/submissions`,new HttpParams().set('keyword',keyword).set('page',page).set('size',size));
  }
  submissionDetail(id:number,responseId:number):Promise<SurveyResponse> { return this.get(`/api/admin/quizzes/${id}/submissions/${responseId}`); }
  async exportSubmissions(id:number,keyword:string,includeIdentity:boolean):Promise<Blob> {
    if(!this.http)throw Error('尚未設定 HTTP 連線服務。');
    try{return await firstValueFrom(this.http.get(`/api/admin/quizzes/${id}/submissions/export`,{
      params:new HttpParams().set('keyword',keyword).set('includeIdentity',includeIdentity),responseType:'blob'
    }).pipe(timeout(30000)));}
    catch(error){
      if(error instanceof HttpErrorResponse && error.error instanceof Blob){
        let message='';try{message=JSON.parse(await error.error.text()).message;}catch{/* 保留一般連線錯誤 */}
        if(typeof message==='string'&&message)throw Error(message);
      }
      throw Error(queryError(error));
    }
  }
  submit(draft:FillDraft,survey:Survey,memberId?:number): Promise<{submissionId:number;quizId:number;submittedAt:string}> {
    return this.mutate('POST',`/api/quizzes/${draft.surveyId}/submissions${this.accessQuery()}`,{
      version:this.version(draft.version),memberId,...draft.respondent,
      answers:survey.questions.map(q=>{
        const value=draft.answers[q.id];return q.type==='text'?{questionId:Number(q.id),text:typeof value==='string'?value:''}:
          {questionId:Number(q.id),optionIds:(Array.isArray(value)?value:value?[value]:[]).map(Number)};
      })});
  }
  private version(revision:string):number {
    const value=Number(revision.split('#').at(-1));
    if (!Number.isSafeInteger(value) || value<0 || !revision.includes('#')) throw new Error('問卷版本不正確，請重新載入。');
    return value;
  }
}
export function queryError(error: unknown): string {
  if (error instanceof Error && !(error instanceof HttpErrorResponse) && error.name!=='TimeoutError') return error.message;
  if (error instanceof HttpErrorResponse) {
    if (typeof error.error?.message === 'string') return error.error.message;
    if (error.status === 404) return '找不到這份問卷，或問卷尚未發布。';
  }
  return '無法讀取 MySQL 問卷資料，請確認後端已啟動，再按重新載入。';
}
export function writeError(error:unknown):Error {
  if (error instanceof HttpErrorResponse && typeof error.error?.message==='string') return new Error(error.error.message);
  if (error instanceof Error && !(error instanceof HttpErrorResponse) && error.name!=='TimeoutError') return error;
  return new Error('未能確認儲存結果，請先重新載入確認是否已成功；填寫草稿仍會保留。');
}

import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { Survey, SurveyResponse } from './models';
import { SurveyApi, QuizDetailDto, writeError } from './survey-api';
export interface MemberProfile {id:number;name:string;email:string;phone:string;role:'MEMBER'|'ADMIN';version:number;emailVerified?:boolean;}
export interface HistoryRow {id:number;quizId:number;title:string;submittedAt:string;}
export interface HistoryPage {content:HistoryRow[];page:number;size:number;totalElements:number;totalPages:number;}
export interface EmailStatus {verified:boolean;email:string;verification:{email:string;expiresAt:string;resendAfterSeconds:number}|null;change:{email:string;expiresAt:string;resendAfterSeconds:number}|null;localInboxUrl:string|null;}
@Injectable({providedIn:'root'})
export class MemberSession {
  readonly profile=signal<MemberProfile|null>(null);
  readonly submittedQuizIds=signal<ReadonlySet<number>>(new Set());
  readonly checkedQuizIds=signal<ReadonlySet<number>>(new Set());
  readonly participationError=signal('');
  private participationGeneration=0;
  private participationKey='';
  clearParticipation():void{this.participationGeneration++;this.participationKey='';this.submittedQuizIds.set(new Set());this.checkedQuizIds.set(new Set());this.participationError.set('');}
  markSubmitted(id:number):void{if(!this.profile())return;this.participationGeneration++;this.participationKey='';this.submittedQuizIds.update(ids=>new Set([...ids,id]));this.checkedQuizIds.update(ids=>new Set([...ids,id]));}
  async checkParticipation(ids:number[],force=false):Promise<void>{
    const account=this.profile();if(!account){this.clearParticipation();return;}
    const distinct=[...new Set(ids)].filter(id=>Number.isSafeInteger(id)&&id>0).sort((a,b)=>a-b);
    const key=account.id+':'+account.version+':'+distinct.join(',');if(!force&&key===this.participationKey)return;
    this.participationKey=key;const generation=++this.participationGeneration;this.participationError.set('');this.checkedQuizIds.set(new Set());this.submittedQuizIds.set(new Set());
    try{const results:number[]=[];for(let start=0;start<distinct.length;start+=100){let params=new HttpParams();for(const id of distinct.slice(start,start+100))params=params.append('ids',id);results.push(...await this.request<number[]>('GET','/api/member/participation',undefined,params));}
      if(generation===this.participationGeneration&&account.id===this.profile()?.id){this.submittedQuizIds.set(new Set(results));this.checkedQuizIds.set(new Set(distinct));}
    }catch{if(generation===this.participationGeneration){this.participationKey='';this.participationError.set('暫時無法確認填寫紀錄，請重試。');}}
  }
  private generation=0;
  private readonly http=inject(HttpClient,{optional:true});private readonly surveys=inject(SurveyApi);
  private async request<T>(method:string,url:string,body?:unknown,params?:HttpParams):Promise<T>{
    if(!this.http)throw new Error('尚未設定 HTTP 連線。');
    try{const result=await firstValueFrom(this.http.request<{success:boolean;message:string;data:T}>(method,url,{body,params,headers:{'X-Survey-Request':'1'}}).pipe(timeout(15000)));if(!result.success)throw new Error(result.message);return result.data;}
    catch(error){throw writeError(error);}
  }
  async refresh():Promise<boolean>{const generation=this.generation;try{const result=await this.request<{authenticated:boolean;account:MemberProfile|null}>('GET','/api/member/session');if(generation===this.generation)this.profile.set(result.account);return !!this.profile();}catch{if(generation===this.generation)this.profile.set(null);return !!this.profile();}}
  async login(email:string,password:string,admin=false):Promise<void>{const generation=++this.generation;const result=await this.request<MemberProfile>('POST',admin?'/api/admin/session/password':'/api/member/session',{email,password});if(generation===this.generation)this.profile.set(result);}
  async register(input:{name:string;email:string;phone:string;password:string},admin=false):Promise<void>{const generation=++this.generation;const result=await this.request<MemberProfile>('POST',admin?'/api/admin/account':'/api/member/register',input);if(generation===this.generation)this.profile.set(result);}
  async logout():Promise<void>{const generation=++this.generation;await this.request('DELETE','/api/member/session');if(generation===this.generation){this.profile.set(null);this.clearParticipation();}}
  async update(input:{name:string;phone:string;version:number;currentPassword:string;newPassword:string}):Promise<void>{const generation=++this.generation;const result=await this.request<MemberProfile>('PUT','/api/member/profile',input);if(generation===this.generation)this.profile.set(result);}
  emailStatus():Promise<EmailStatus>{return this.request('GET','/api/member/email/status');}
  requestVerification():Promise<EmailStatus>{return this.request('POST','/api/member/email/verification/request',{});}
  requestEmailChange(email:string,currentPassword:string,version:number):Promise<EmailStatus>{return this.request('POST','/api/member/email/change/request',{email,currentPassword,version});}
  async confirmEmail(code:string,change=false):Promise<void>{const generation=++this.generation;const result=await this.request<MemberProfile>('POST','/api/member/email/'+(change?'change':'verification')+'/confirm',{code});if(generation===this.generation){this.profile.set(result);this.clearParticipation();}}
  requestPasswordReset(email:string):Promise<{message:string;resendAfterSeconds:number;localInboxUrl:string|null}>{return this.request('POST','/api/member/password-reset/request',{email});}
  async resetPassword(input:{email:string;code:string;newPassword:string;confirmPassword:string}):Promise<void>{const generation=++this.generation;await this.request('POST','/api/member/password-reset/confirm',input);if(generation===this.generation){this.profile.set(null);this.clearParticipation();}}
  history(keyword='',page=0,size=10):Promise<HistoryPage>{return this.request('GET','/api/member/submissions',undefined,new HttpParams().set('keyword',keyword).set('page',page).set('size',size));}
  async detail(id:number):Promise<{survey:Survey;response:SurveyResponse}>{const result=await this.request<{survey:QuizDetailDto;response:SurveyResponse}>('GET',`/api/member/submissions/${id}`);return {survey:this.surveys.toSurvey(result.survey),response:result.response};}
}

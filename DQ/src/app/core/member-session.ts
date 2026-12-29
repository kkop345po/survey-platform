import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { Survey, SurveyResponse } from './models';
import { SurveyApi, QuizDetailDto, writeError } from './survey-api';
export interface MemberProfile {id:number;name:string;email:string;phone:string;role:'MEMBER'|'ADMIN';version:number;}
export interface HistoryRow {id:number;quizId:number;title:string;submittedAt:string;}
export interface HistoryPage {content:HistoryRow[];page:number;size:number;totalElements:number;totalPages:number;}
@Injectable({providedIn:'root'})
export class MemberSession {
  readonly profile=signal<MemberProfile|null>(null);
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
  async logout():Promise<void>{const generation=++this.generation;await this.request('DELETE','/api/member/session');if(generation===this.generation)this.profile.set(null);}
  async update(input:{name:string;phone:string;version:number;currentPassword:string;newPassword:string}):Promise<void>{const generation=++this.generation;const result=await this.request<MemberProfile>('PUT','/api/member/profile',input);if(generation===this.generation)this.profile.set(result);}
  history(keyword='',page=0,size=10):Promise<HistoryPage>{return this.request('GET','/api/member/submissions',undefined,new HttpParams().set('keyword',keyword).set('page',page).set('size',size));}
  async detail(id:number):Promise<{survey:Survey;response:SurveyResponse}>{const result=await this.request<{survey:QuizDetailDto;response:SurveyResponse}>('GET',`/api/member/submissions/${id}`);return {survey:this.surveys.toSurvey(result.survey),response:result.response};}
}

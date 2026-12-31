import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { SurveyStore } from '../core/survey-store';
import { MemberSession } from '../core/member-session';
@Component({selector:'app-admin-login',imports:[FormsModule,RouterLink],template:`
  <div class="container narrow"><div class="page-heading"><div><h1>管理員登入</h1><p class="lead">登入後即可建立問卷、儲存題目與發布。</p></div></div>
  <form class="card form-card" (ngSubmit)="login()">
    <div class="actions" style="margin-bottom:24px"><button type="button" class="button secondary small" (click)="useKey=true;error=''">管理金鑰登入</button><button type="button" class="button secondary small" (click)="useKey=false;error=''">信箱密碼登入</button></div>
    @if(useKey){
    <label><span class="field-label">管理金鑰</span><input name="key" type="password" [(ngModel)]="key" required autocomplete="current-password" maxlength="256" placeholder="請輸入本機管理金鑰"></label>
    <p class="muted">使用本機設定的管理金鑰。閒置 30 分鐘後需重新登入。</p>
    }@else{<div class="form-field"><label for="admin-email">電子郵件</label><input id="admin-email" type="email" name="email" [(ngModel)]="email" required email autocomplete="username"></div><div class="form-field"><label for="admin-password">密碼</label><input id="admin-password" [type]="show?'text':'password'" name="password" [(ngModel)]="password" required minlength="8" maxlength="64" autocomplete="current-password"><button type="button" class="text-link" (click)="show=!show">{{show?'隱藏密碼':'顯示密碼'}}</button></div><p class="muted">首次請先使用管理金鑰登入，再於工作台設定管理員帳號。</p><p><a routerLink="/member/forgot-password">忘記帳號密碼？</a></p>}
    @if(error){<p class="alert" role="alert">{{error}}</p>}
    <div class="form-footer"><a routerLink="/">← 返回問卷列表</a><button class="button" [disabled]="busy || (useKey ? !key : !email || !password)">{{busy?'登入中…':'登入工作台'}}</button></div>
  </form></div>`})
export class AdminLoginComponent {
  readonly store=inject(SurveyStore);readonly router=inject(Router);key='';error='';busy=false;
  readonly member=inject(MemberSession);useKey=true;email='';password='';show=false;
  async login():Promise<void>{if(this.busy || (this.useKey?!this.key:!this.email||!this.password))return;this.busy=true;this.error='';
    try {if(this.useKey){await this.store.login(this.key);await this.member.refresh();}else{await this.member.login(this.email,this.password,true);this.store.authenticated.set(true);}this.key='';this.password='';await this.router.navigate([this.member.profile()?.emailVerified===false?'/member/verify-email':'/admin']);}
    catch(error){this.error=(error as Error).message;}finally{this.busy=false;}
  }
}

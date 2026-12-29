import { Component, inject } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MemberSession } from '../../core/member-session';
import { SurveyStore } from '../../core/survey-store';
@Component({selector:'app-member-auth',imports:[FormsModule,RouterLink],template:`
<div class="container narrow account-page member-editorial"><div class="page-heading"><div><h1>{{admin?'設定管理員帳號':register?'建立會員帳號':'會員登入'}}</h1><p class="lead">{{admin?'設定信箱與密碼後，就能使用帳號登入工作台。':'登入後可自動帶入基本資料，並查看自己的填寫紀錄。'}}</p></div></div>
<aside class="member-art-panel"><img src="member-editorial.svg" alt="" width="360" height="320"><h2>{{admin?'管理你的問卷':register?'從這裡開始，留下你的想法。':'歡迎回來。'}}</h2><p>基本資料自動帶入，填寫更輕鬆。<br>自己的作答與紀錄，隨時回來查看。</p></aside><form class="card member-form" #form="ngForm" (ngSubmit)="submit(form)" novalidate>
@if(register || admin){<div class="form-field"><label for="account-name">姓名</label><input id="account-name" name="name" [(ngModel)]="name" required maxlength="100" autocomplete="name"></div>}
<div class="form-field"><label for="account-email">電子郵件</label><input id="account-email" name="email" type="email" [(ngModel)]="email" required email maxlength="254" autocomplete="username"></div>
@if(register || admin){<div class="form-field"><label for="account-phone">手機</label><input id="account-phone" name="phone" type="tel" [(ngModel)]="phone" required pattern="09[0-9]{8}" maxlength="10" autocomplete="tel-national"></div>}
<div class="form-field"><label for="account-password">密碼</label><input id="account-password" name="password" [type]="show?'text':'password'" [(ngModel)]="password" required minlength="8" maxlength="64" [autocomplete]="register || admin?'new-password':'current-password'"><button class="text-link" type="button" (click)="show=!show">{{show?'隱藏密碼':'顯示密碼'}}</button><p class="field-hint">密碼 8～64 字；若使用中文字，總長度最多 72 bytes。</p></div>
@if(register || admin){<div class="form-field"><label for="account-confirm">確認密碼</label><input id="account-confirm" name="confirm" [type]="show?'text':'password'" [(ngModel)]="confirmPassword" required autocomplete="new-password"></div>}
@if(error){<p class="alert" role="alert">{{error}}</p>}
@if(!store.isServer){<p class="alert info">會員功能使用 MySQL，請先切換資料來源。</p>}
<div class="form-footer"><a [routerLink]="admin?'/admin':register?'/member/login':'/member/register'">{{admin?'返回工作台':register?'已有帳號，前往登入':'還沒有帳號？立即註冊'}}</a><button class="button" [disabled]="busy || !store.isServer">{{busy?'處理中…':admin?'建立管理員帳號':register?'註冊並登入':'登入會員'}}</button></div>
</form></div>`})
export class MemberAuthComponent {
  readonly member=inject(MemberSession);readonly store=inject(SurveyStore);private readonly router=inject(Router);
  readonly register=!!inject(ActivatedRoute).snapshot.data['register'];readonly admin=!!inject(ActivatedRoute).snapshot.data['adminSetup'];
  private readonly returnUrl=inject(ActivatedRoute).snapshot.queryParamMap.get('returnUrl');
  name='';email='';phone='';password='';confirmPassword='';show=false;error='';busy=false;
  async submit(form:NgForm):Promise<void>{if(this.busy)return;form.control.markAllAsTouched();this.error='';if(form.invalid){this.error='請檢查姓名、信箱、手機與密碼格式。';return;}
    if((this.register||this.admin)&&this.password!==this.confirmPassword){this.error='兩次輸入的密碼不一致。';return;}
    this.busy=true;try{if(this.register||this.admin)await this.member.register({name:this.name,email:this.email,phone:this.phone,password:this.password},this.admin);else await this.member.login(this.email,this.password);this.password='';this.confirmPassword='';this.store.authenticated.set(this.member.profile()?.role==='ADMIN');if(!this.admin && this.returnUrl && /^\/surveys\/\d+\/confirm$/.test(this.returnUrl))await this.router.navigateByUrl(this.returnUrl);else await this.router.navigate([this.admin?'/admin':'/member/history']);}catch(error){this.error=(error as Error).message;}finally{this.busy=false;}
  }
}

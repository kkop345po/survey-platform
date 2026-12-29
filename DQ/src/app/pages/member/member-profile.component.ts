import { Component, inject } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MemberSession } from '../../core/member-session';
import { Feedback } from '../../shared/ui';
@Component({selector:'app-member-profile',imports:[FormsModule,RouterLink],template:`
<div class="container narrow account-page member-editorial"><div class="page-heading"><div><h1>修改會員資料</h1><p class="lead">更新基本資料，讓下一次填寫更方便。</p></div></div>
<aside class="member-art-panel"><img src="member-editorial.svg" alt="" width="360" height="320"><h2>讓每次填寫，都更方便。</h2><p>姓名與手機用於之後的問卷填寫。<br>已送出的作答會保留原本資料。</p></aside><form class="card member-form" #form="ngForm" (ngSubmit)="save(form)" novalidate>
<div class="form-field"><label for="profile-name">姓名</label><input id="profile-name" name="name" [(ngModel)]="name" maxlength="100" required autocomplete="name"></div>
<div class="form-field"><label for="profile-email">電子郵件（帳號不可修改）</label><input id="profile-email" [value]="member.profile()?.email" readonly></div>
<div class="form-field"><label for="profile-phone">手機</label><input id="profile-phone" name="phone" [(ngModel)]="phone" required pattern="09[0-9]{8}" maxlength="10" autocomplete="tel-national"></div>
<hr><h2 class="section-title">變更密碼（可留空）</h2>
<div class="form-field"><label for="profile-current">目前密碼</label><input id="profile-current" name="current" [type]="show?'text':'password'" [(ngModel)]="current" maxlength="64" autocomplete="current-password"></div>
<div class="form-field"><label for="profile-new">新密碼</label><input id="profile-new" name="password" [type]="show?'text':'password'" [(ngModel)]="password" minlength="8" maxlength="64" autocomplete="new-password"></div>
<div class="form-field"><label for="profile-confirm">確認新密碼</label><input id="profile-confirm" name="confirm" [type]="show?'text':'password'" [(ngModel)]="confirm" maxlength="64" autocomplete="new-password"><button class="text-link" type="button" (click)="show=!show">{{show?'隱藏密碼':'顯示密碼'}}</button></div>
@if(error){<p class="alert" role="alert">{{error}}</p>}@if(notice){<p class="alert info" role="status">{{notice}}</p>}
<div class="form-footer"><a routerLink="/member/history">返回填寫紀錄</a><div class="actions"><button class="button secondary" type="button" (click)="reset()">取消變更</button><button class="button" [disabled]="busy">{{busy?'儲存中…':'儲存會員資料'}}</button></div></div></form></div>`})
export class MemberProfileComponent {
  readonly member=inject(MemberSession);private readonly ui=inject(Feedback);name='';phone='';version=0;current='';password='';confirm='';show=false;busy=false;error='';notice='';
  constructor(){this.reset();}
  reset():void{const a=this.member.profile();this.name=a?.name??'';this.phone=a?.phone??'';this.version=a?.version??0;this.current='';this.password='';this.confirm='';this.error='';this.notice='';}
  async save(form:NgForm):Promise<void>{if(this.busy)return;this.error='';this.notice='';if(form.invalid){this.error='請檢查姓名、手機與密碼格式。';return;}if(this.password && (!this.current || this.password!==this.confirm)){this.error='變更密碼時請填寫目前密碼，並確認兩次新密碼相同。';return;}
    if(!await this.ui.ask('儲存會員資料？',this.password?'新密碼生效後，其他裝置需重新登入。':'新的姓名與手機會套用到之後填寫的問卷。','確認儲存'))return;
    this.busy=true;try{await this.member.update({name:this.name,phone:this.phone,version:this.version,currentPassword:this.current,newPassword:this.password});this.reset();this.notice='會員資料已更新。';}catch(error){this.error=(error as Error).message;}finally{this.busy=false;}
  }
}

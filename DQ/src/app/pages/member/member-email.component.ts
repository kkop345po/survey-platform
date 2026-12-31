import {Component,EventEmitter,Input,Output,OnInit,inject,ElementRef,Injector,afterNextRender,DestroyRef} from '@angular/core';
import {FormsModule,NgForm} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {MemberSession,EmailStatus} from '../../core/member-session';
@Component({selector:'app-email-panel',imports:[FormsModule,RouterLink],template:`
<section class="email-panel" aria-labelledby="email-panel-heading">
<h2 id="email-panel-heading">{{change?'變更電子郵件':'驗證電子郵件'}}</h2>
<p class="field-hint">{{change?'請先確認目前密碼，再到新信箱取得驗證碼。驗證成功才會變更帳號。':'驗證後即可建立自己的問卷並以會員身分填寫。驗證碼 10 分鐘內有效。'}}</p>
@if(error){<p #errorBox id="email-error" class="alert" role="alert" tabindex="-1">{{error}}</p>}
@if(notice){<p class="alert info" role="status">{{notice}}</p>}
@if(loading){<p role="status">正在確認信箱狀態…</p>}
@else if(!state){<button class="button secondary" type="button" (click)="load()">重新載入信箱狀態</button>}
@else{
@if(!change&&state.verified){<p class="alert info">目前信箱已完成驗證。</p><a class="button" routerLink="/member/quizzes">前往我的問卷</a>}
@else{
@if(change){<form #requestForm="ngForm" (ngSubmit)="request(requestForm)" autocomplete="off" novalidate>
<div class="form-field"><label for="new-email">新電子郵件</label><input id="new-email" name="newEmail" type="email" inputmode="email" spellcheck="false" autocapitalize="none" autocomplete="off" required email maxlength="254" [(ngModel)]="email" #newEmail="ngModel" [attr.aria-invalid]="newEmail.invalid&&newEmail.touched" aria-describedby="new-email-error"><p id="new-email-error" class="error">@if(newEmail.invalid&&newEmail.touched){請輸入有效的新電子郵件。}</p></div>
<div class="form-field"><label for="email-current-password">目前密碼</label><div class="password-control"><input id="email-current-password" name="emailCurrentPassword" [type]="show?'text':'password'" autocomplete="current-password" required maxlength="64" [(ngModel)]="password" #currentPassword="ngModel" [attr.aria-invalid]="currentPassword.invalid&&currentPassword.touched" aria-describedby="email-password-error"><button class="text-link password-toggle" type="button" (click)="show=!show" [attr.aria-pressed]="show" aria-controls="email-current-password">{{show?'隱藏密碼':'顯示密碼'}}</button></div><p id="email-password-error" class="error">@if(currentPassword.invalid&&currentPassword.touched){請輸入目前密碼。}</p></div>
<button class="button secondary" [disabled]="busy||remaining>0">{{busy?'處理中…':remaining>0?'請稍候再寄送':'寄送新信箱驗證碼'}}</button>
</form>}
@else{<p class="email-address">驗證信箱：{{state.email}}</p><button class="button secondary" type="button" [disabled]="busy||remaining>0" (click)="request()">{{busy?'處理中…':remaining>0?'請稍候再寄送':'重新寄送驗證碼'}}</button>}
@if(remaining>0){<p class="field-hint">寄出 60 秒後可重新寄送。<span class="email-countdown">剩餘 {{remaining}} 秒</span></p>}
@if(pending){<form #codeForm="ngForm" (ngSubmit)="confirm(codeForm)" novalidate>
<p class="field-hint email-address">驗證碼已寄至 {{pending.email}}。若已過期，請重新寄送。</p>
<div class="form-field"><label for="email-code">6 位數驗證碼</label><input id="email-code" name="emailCode" type="text" inputmode="numeric" autocomplete="one-time-code" spellcheck="false" required pattern="[0-9]{6}" maxlength="6" [(ngModel)]="code" #verificationCode="ngModel" [attr.aria-invalid]="verificationCode.invalid&&verificationCode.touched" aria-describedby="email-code-hint email-code-error"><p id="email-code-error" class="error">@if(verificationCode.invalid&&verificationCode.touched){請輸入 6 位數字驗證碼。}</p><p id="email-code-hint" class="field-hint">請輸入信件中的 6 位數字；勿提供給其他人。</p></div>
<button class="button" [disabled]="busy">{{busy?'驗證中…':change?'驗證並變更信箱':'確認驗證碼'}}</button></form>}
@if(state.localInboxUrl){<p class="field-hint">本機測試：<a [href]="state.localInboxUrl" target="_blank" rel="noopener noreferrer">開啟測試信箱（另開視窗）</a>。信件只在這台電腦接收，不會寄到外部。</p>}
@if(!change){<p><a routerLink="/member/profile">信箱填錯了？前往會員資料更改</a></p>}
}}
</section>`,styles:[`.email-panel{min-width:0}.email-panel form{margin-block:24px}.email-address{overflow-wrap:anywhere}.email-countdown{font-variant-numeric:tabular-nums}.email-panel h2{font-size:24px}.email-panel input{max-width:100%}@media(max-width:600px){.email-panel .button{width:100%}}`]})
export class EmailPanelComponent implements OnInit{
 @Input() change=false;@Output() saved=new EventEmitter<void>();readonly member=inject(MemberSession);
 private readonly host=inject<ElementRef<HTMLElement>>(ElementRef);private readonly injector=inject(Injector);
 state:EmailStatus|null=null;loading=false;busy=false;email='';password='';code='';show=false;error='';notice='';private readyAt=0;
 get pending(){return this.change?this.state?.change:this.state?.verification;}
 get remaining(){return Math.max(0,Math.ceil((this.readyAt-Date.now())/1000));}
 private readonly destroy=inject(DestroyRef);
 ngOnInit(){const timer=setInterval(()=>{},1000);this.destroy.onDestroy(()=>clearInterval(timer));void this.load();}
 private apply(value:EmailStatus){this.state=value;this.readyAt=Date.now()+(this.pending?.resendAfterSeconds??0)*1000;}
 async load(){this.loading=true;this.error='';try{this.apply(await this.member.emailStatus());}catch(e){this.fail(e);}finally{this.loading=false;}}
 private fail(e:unknown){this.error=e instanceof Error?e.message:String(e);afterNextRender(()=>this.host.nativeElement.querySelector<HTMLElement>('#email-error')?.focus(),{injector:this.injector});}
 async request(form?:NgForm){if(this.busy||this.remaining)return;this.error='';this.notice='';if(form?.invalid){form.control.markAllAsTouched();this.fail(new Error('請填寫有效的新信箱與目前密碼。'));return;}this.busy=true;try{this.apply(this.change?await this.member.requestEmailChange(this.email.trim(),this.password,this.member.profile()!.version):await this.member.requestVerification());this.password='';this.code='';this.notice='驗證信已寄出，請到信箱查看。';}catch(e){this.fail(e);}finally{this.busy=false;}}
 async confirm(form:NgForm){if(this.busy)return;this.error='';this.notice='';if(form.invalid){form.control.markAllAsTouched();this.fail(new Error('請輸入完整的 6 位數驗證碼。'));return;}this.busy=true;try{await this.member.confirmEmail(this.code,this.change);this.code='';this.password='';this.email='';await this.load();this.notice=this.change?'電子郵件已更新。原有問卷與作答紀錄已保留，其他裝置需重新登入。':'Email 驗證完成。';this.saved.emit();}catch(e){this.fail(e);}finally{this.busy=false;}}
}
@Component({selector:'app-member-email',imports:[EmailPanelComponent,RouterLink],template:`<div class="container narrow account-page"><div class="page-heading"><div><h1>確認你的信箱</h1><p class="lead">完成 Email 驗證，開始使用會員功能。</p></div></div><div class="card"><app-email-panel /></div><p><a routerLink="/member/profile">會員資料</a> · <a routerLink="/">返回問卷探索</a></p></div>`})
export class MemberEmailComponent{}

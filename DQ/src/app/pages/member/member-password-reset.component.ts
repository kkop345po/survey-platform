import {Component,DestroyRef,ElementRef,Injector,afterNextRender,inject} from '@angular/core';
import {FormsModule,NgForm} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {MemberSession} from '../../core/member-session';
import {SurveyStore} from '../../core/survey-store';
@Component({selector:'app-member-password-reset',imports:[FormsModule,RouterLink],templateUrl:'./member-password-reset.component.html',styles:[`.reset-target{overflow-wrap:anywhere}.reset-code{font-variant-numeric:tabular-nums}.reset-actions{display:flex;gap:16px;flex-wrap:wrap;align-items:center}.reset-complete{grid-column:1/-1}.reset-complete h2{font-size:24px}@media(max-width:600px){.reset-actions{display:grid;grid-template-columns:minmax(0,1fr)}.reset-actions .button{width:100%}}`]})
export class MemberPasswordResetComponent {
 readonly member=inject(MemberSession);readonly store=inject(SurveyStore);
 private readonly host=inject<ElementRef<HTMLElement>>(ElementRef);private readonly injector=inject(Injector);private readonly destroy=inject(DestroyRef);
 step=0;email='';target='';code='';password='';confirmPassword='';showPassword=false;showConfirm=false;busy=false;error='';notice='';inbox:string|null=null;attempted=false;private readyAt=0;
 constructor(){const timer=setInterval(()=>{},1000);this.destroy.onDestroy(()=>clearInterval(timer));}
 get remaining(){return Math.max(0,Math.ceil((this.readyAt-Date.now())/1000));}
 invalid(form:NgForm,name:string):boolean{return !!form.controls[name]?.invalid&&(!!form.controls[name]?.touched||this.attempted);}
 focusField(event:Event,id:string){event.preventDefault();this.host.nativeElement.querySelector<HTMLElement>('#'+CSS.escape(id))?.focus();}
 private focus(id:string){afterNextRender(()=>this.host.nativeElement.querySelector<HTMLElement>('#'+id)?.focus(),{injector:this.injector});}
 private fail(error:unknown){this.error=error instanceof Error?error.message:String(error);this.focus('reset-error');}
 async request(form?:NgForm){if(this.busy||this.remaining||!this.store.isServer)return;this.error='';this.attempted=true;if(form?.invalid){form.control.markAllAsTouched();this.fail(new Error('請輸入有效的電子郵件地址。'));return;}
  this.busy=true;try{const result=await this.member.requestPasswordReset(this.step===1?this.target:this.email.trim());this.target=this.step===1?this.target:this.email.trim();this.notice=result.message;this.inbox=result.localInboxUrl;this.readyAt=Date.now()+result.resendAfterSeconds*1000;this.code='';this.password='';this.confirmPassword='';this.attempted=false;this.step=1;this.focus('reset-code');}catch(e){this.fail(e);}finally{this.busy=false;}
 }
 changeEmail(){if(this.busy)return;this.step=0;this.email=this.target;this.code='';this.password='';this.confirmPassword='';this.notice='';this.error='';this.attempted=false;this.showPassword=false;this.showConfirm=false;this.focus('reset-email');}
 async submit(form:NgForm){if(this.busy)return;this.attempted=true;this.error='';form.control.markAllAsTouched();if(form.invalid||this.password!==this.confirmPassword){this.fail(new Error(this.password!==this.confirmPassword?'兩次輸入的新密碼不一致。':'請檢查驗證碼與新密碼格式。'));return;}
  this.busy=true;try{await this.member.resetPassword({email:this.target,code:this.code,newPassword:this.password,confirmPassword:this.confirmPassword});this.code='';this.password='';this.confirmPassword='';this.showPassword=false;this.showConfirm=false;this.store.authenticated.set(false);this.step=2;this.notice='';this.focus('reset-complete-title');}catch(e){this.fail(e);}finally{this.busy=false;}
 }
}

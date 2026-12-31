import { Component, inject, ElementRef, Injector, afterNextRender, HostListener } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MemberSession } from '../../core/member-session';
import { SurveyStore } from '../../core/survey-store';
@Component({selector:'app-member-auth',imports:[FormsModule,RouterLink],templateUrl:'./member-auth.component.html'})
export class MemberAuthComponent {
  private readonly element:ElementRef<HTMLElement>=inject(ElementRef);
  private readonly injector=inject(Injector);
  attempted=false;
  invalid(form:NgForm,name:string):boolean{const control=form.controls[name];return !!control?.invalid&&(control.touched||this.attempted);}
  issues(form:NgForm):{id:string;label:string}[]{
    const fields=[['name','account-name','姓名'],['email','account-email','電子郵件'],['phone','account-phone','手機'],['password','account-password','密碼'],['confirm','account-confirm','確認密碼']];
    return fields.filter(([key])=>this.invalid(form,key)||(key==='confirm'&&(this.register||this.admin)&&this.confirmPassword!==this.password)).map(([,id,label])=>({id,label}));
  }
  focusField(event:Event,id:string):void{event.preventDefault();(this.element.nativeElement.querySelector('#'+CSS.escape(id)) as HTMLElement|null)?.focus();}
  private focusError():void{afterNextRender(()=>{(this.element.nativeElement.querySelector('#auth-error-summary') as HTMLElement|null)?.focus();},{injector:this.injector});}
  readonly member=inject(MemberSession);readonly store=inject(SurveyStore);private readonly router=inject(Router);
  readonly register=!!inject(ActivatedRoute).snapshot.data['register'];readonly admin=!!inject(ActivatedRoute).snapshot.data['adminSetup'];
  private readonly returnUrl=inject(ActivatedRoute).snapshot.queryParamMap.get('returnUrl');
  remember=false;emailUnlocked=false;passwordUnlocked=false;
  constructor(){if(!this.register&&!this.admin){try{const saved=localStorage.getItem('dq.rememberedEmail');if(saved){this.email=saved;this.remember=true;}}catch{/* 儲存空間可能被停用 */}}}
  rememberChanged():void{if(!this.remember){try{localStorage.removeItem('dq.rememberedEmail');}catch{/* 可繼續登入 */}}}
  @HostListener('window:pageshow') clearPassword():void{this.password='';this.confirmPassword='';if(!this.remember)this.email='';const password=this.element.nativeElement.querySelector<HTMLInputElement>('#account-password');if(password)password.value='';if(!this.remember){const email=this.element.nativeElement.querySelector<HTMLInputElement>('#account-email');if(email)email.value='';}}
  name='';email='';phone='';password='';confirmPassword='';show=false;error='';busy=false;
  async submit(form:NgForm):Promise<void>{if(this.busy)return;this.attempted=true;form.control.markAllAsTouched();this.error='';if(form.invalid){this.error='請檢查姓名、信箱、手機與密碼格式。';this.focusError();return;}
    if((this.register||this.admin)&&this.password!==this.confirmPassword){this.error='兩次輸入的密碼不一致。';this.focusError();return;}
    this.busy=true;try{if(this.register||this.admin)await this.member.register({name:this.name,email:this.email,phone:this.phone,password:this.password},this.admin);else await this.member.login(this.email,this.password);if(!this.register&&!this.admin){try{if(this.remember)localStorage.setItem('dq.rememberedEmail',this.email.trim());else localStorage.removeItem('dq.rememberedEmail');}catch{/* 登入不依賴瀏覽器儲存 */}}this.password='';this.confirmPassword='';this.store.authenticated.set(this.member.profile()?.role==='ADMIN');if(this.member.profile()?.emailVerified===false)await this.router.navigate(['/member/verify-email']);else if(!this.admin && this.returnUrl && /^\/surveys\/\d+\/confirm(?:\?access=[a-f0-9]{32})?$/.test(this.returnUrl))await this.router.navigateByUrl(this.returnUrl);else await this.router.navigate([this.admin?'/admin':'/member/history']);}catch(error){this.error=(error as Error).message;this.focusError();}finally{this.busy=false;}
  }
}

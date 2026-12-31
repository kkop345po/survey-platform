import { Component, ElementRef, Injector, afterNextRender, inject } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MemberSession } from '../../core/member-session';
import { EmailPanelComponent } from './member-email.component';
import { Feedback } from '../../shared/ui';
@Component({selector:'app-member-profile',imports:[FormsModule,RouterLink,EmailPanelComponent],templateUrl:'./member-profile.component.html',styles:[`.member-forms{min-width:0;display:grid;gap:24px}.member-forms>.card{margin-bottom:0}`]})
export class MemberProfileComponent {
  readonly member=inject(MemberSession);private readonly ui=inject(Feedback);name='';phone='';version=0;current='';password='';confirm='';visible:Record<string,boolean>={};busy=false;error='';notice='';attempted=false;
  private readonly host=inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector=inject(Injector);
  get changingPassword():boolean{return !!(this.current||this.password||this.confirm);}
  invalid(form:NgForm,key:string):boolean{return !!form.controls[key]?.invalid&&(!!form.controls[key]?.touched||this.attempted);}
  issues(form:NgForm):{id:string;label:string}[]{const fields=[['name','profile-name','姓名'],['phone','profile-phone','手機'],['current','profile-current','目前密碼'],['password','profile-new','新密碼'],['confirm','profile-confirm','確認新密碼']];return fields.filter(([key])=>this.invalid(form,key)||(key==='confirm'&&this.changingPassword&&this.password!==this.confirm)).map(([,id,label])=>({id,label}));}
  focusField(event:Event,id:string):void{event.preventDefault();this.host.nativeElement.querySelector<HTMLElement>('#'+CSS.escape(id))?.focus();}
  private focusError():void{afterNextRender(()=>this.host.nativeElement.querySelector<HTMLElement>('#profile-error-summary')?.focus(),{injector:this.injector});}
  constructor(){this.reset();}
  reset(form?:NgForm):void{const a=this.member.profile();this.name=a?.name??'';this.phone=a?.phone??'';this.version=a?.version??0;this.current='';this.password='';this.confirm='';this.error='';this.notice='';this.attempted=false;this.visible={};form?.resetForm({name:this.name,phone:this.phone,current:'',password:'',confirm:''});}
  async save(form:NgForm):Promise<void>{if(this.busy)return;this.attempted=true;form.control.markAllAsTouched();this.error='';this.notice='';if(form.invalid||!this.name.trim()){this.error='請檢查姓名、手機與密碼格式。';this.focusError();return;}if(this.changingPassword && (!this.current || !this.password || this.password!==this.confirm)){this.error='變更密碼時請填寫目前密碼，並確認兩次新密碼相同。';this.focusError();return;}
    if(!await this.ui.ask('儲存會員資料？',this.password?'新密碼生效後，其他裝置需重新登入。':'新的姓名與手機會套用到之後填寫的問卷。','確認儲存'))return;
    this.busy=true;try{await this.member.update({name:this.name.trim(),phone:this.phone,version:this.version,currentPassword:this.current,newPassword:this.password});this.reset(form);this.notice='會員資料已更新。';}catch(error){this.error=(error as Error).message;this.focusError();}finally{this.busy=false;}
  }
}

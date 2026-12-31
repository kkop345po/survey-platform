import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MemberSession, MemberProfile } from './member-session';
import { SurveyStore,SOURCE_KEY } from './survey-store';
describe('Member session isolation',()=>{
  let member:MemberSession;let http:HttpTestingController;
  const profile:MemberProfile={id:1,name:'會員甲',email:'a@example.com',phone:'0912345678',role:'MEMBER',version:0};
  beforeEach(()=>{localStorage.removeItem(SOURCE_KEY);sessionStorage.clear();TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});member=TestBed.inject(MemberSession);http=TestBed.inject(HttpTestingController);});
  afterEach(()=>{http.verify();sessionStorage.clear();});
  it('does not restore a stale authenticated response after logout',async()=>{
    const refreshing=member.refresh();const request=http.expectOne('/api/member/session');
    const logout=member.logout();http.expectOne('/api/member/session').flush({success:true,data:{authenticated:false,account:null}});await logout;
    request.flush({success:true,data:{authenticated:true,account:profile}});await refreshing;expect(member.profile()).toBeNull();
  });
  it('keeps questionnaire drafts separate for each member and visitors',()=>{
    const store=TestBed.inject(SurveyStore);const draft={surveyId:15,version:'v',respondent:{name:'會員甲',phone:'0912345678',email:'a@example.com',age:null},answers:{}};
    member.profile.set(profile);store.saveDraft(draft);member.profile.set({...profile,id:2,name:'會員乙'});expect(store.draft(15)).toBeNull();member.profile.set(null);expect(store.draft(15)).toBeNull();member.profile.set(profile);expect(store.draft(15)?.respondent.email).toBe('a@example.com');
  });
  it('loads private participation once and distinguishes checked from submitted quizzes',async()=>{
    member.profile.set(profile);const loading=member.checkParticipation([8,7,7]);
    http.expectOne(r=>r.url==='/api/member/participation'&&r.params.getAll('ids')?.join(',')==='7,8').flush({success:true,data:[7]});await loading;
    expect(member.submittedQuizIds().has(7)).toBeTrue();expect(member.submittedQuizIds().has(8)).toBeFalse();expect(member.checkedQuizIds().has(8)).toBeTrue();
    await member.checkParticipation([7,8]);http.expectNone(r=>r.url==='/api/member/participation');
  });
  it('does not expose a previous members late participation response',async()=>{
    member.profile.set(profile);const first=member.checkParticipation([7]);const stale=http.expectOne(r=>r.url==='/api/member/participation');
    member.profile.set({...profile,id:2,email:'b@example.com'});const second=member.checkParticipation([7]);http.expectOne(r=>r.url==='/api/member/participation').flush({success:true,data:[]});await second;
    stale.flush({success:true,data:[7]});await first;expect(member.submittedQuizIds().size).toBe(0);expect(member.checkedQuizIds().has(7)).toBeTrue();
  });
  it('keeps a successful response marked and clears private status on logout',async()=>{
    member.profile.set(profile);const loading=member.checkParticipation([7]);const stale=http.expectOne(r=>r.url==='/api/member/participation');
    member.markSubmitted(7);stale.flush({success:true,data:[]});await loading;expect(member.submittedQuizIds().has(7)).toBeTrue();
    const logout=member.logout();http.expectOne('/api/member/session').flush({success:true,data:{authenticated:false,account:null}});await logout;expect(member.submittedQuizIds().size).toBe(0);expect(member.checkedQuizIds().size).toBe(0);
  });
  it('refreshes email identity and discards participation caches after verification',async()=>{
    member.profile.set(profile);member.markSubmitted(7);
    const confirming=member.confirmEmail('123456',true);
    const req=http.expectOne('/api/member/email/change/confirm');expect(req.request.body).toEqual({code:'123456'});
    req.flush({success:true,data:{...profile,email:'updated@example.invalid',emailVerified:true,version:1}});await confirming;
    expect(member.profile()?.email).toBe('updated@example.invalid');expect(member.checkedQuizIds().size).toBe(0);expect(member.submittedQuizIds().size).toBe(0);
  });
  it('does not restore an email confirmation response after logout',async()=>{
    member.profile.set(profile);const confirming=member.confirmEmail('123456');const stale=http.expectOne('/api/member/email/verification/confirm');
    const logout=member.logout();http.expectOne('/api/member/session').flush({success:true,data:null});await logout;
    stale.flush({success:true,data:{...profile,emailVerified:true}});await confirming;expect(member.profile()).toBeNull();
  });
  it('requests reset without changing the current account or returning a code',async()=>{
    member.profile.set(profile);const pending=member.requestPasswordReset('a@example.com');
    const req=http.expectOne('/api/member/password-reset/request');expect(req.request.body).toEqual({email:'a@example.com'});
    req.flush({success:true,data:{message:'If registered, a message will arrive.',resendAfterSeconds:60,localInboxUrl:null}});const result=await pending;
    expect(result.resendAfterSeconds).toBe(60);expect(member.profile()).toEqual(profile);
  });
  it('clears account and participation after password reset without automatic login',async()=>{
    member.profile.set(profile);member.markSubmitted(7);const pending=member.resetPassword({email:profile.email,code:'123456',newPassword:'NewPassword123!',confirmPassword:'NewPassword123!'});
    http.expectOne('/api/member/password-reset/confirm').flush({success:true,data:{message:'Reset complete'}});await pending;
    expect(member.profile()).toBeNull();expect(member.submittedQuizIds().size).toBe(0);
  });
  it('retains the current account when a reset code is rejected',async()=>{
    member.profile.set(profile);const pending=member.resetPassword({email:profile.email,code:'123456',newPassword:'NewPassword123!',confirmPassword:'NewPassword123!'}).catch(()=>{});
    http.expectOne('/api/member/password-reset/confirm').flush({message:'Invalid code'},{status:400,statusText:'Bad Request'});await pending;
    expect(member.profile()).toEqual(profile);
  });
});

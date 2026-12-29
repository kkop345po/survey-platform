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
});

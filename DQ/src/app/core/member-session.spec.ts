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
});

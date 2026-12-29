import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SurveyStore, SOURCE_KEY, DATABASE_KEY } from './survey-store';
import { createSeed } from './seed';
const row = { id: 42, title: 'MySQL 問卷', description: '真實資料庫的說明', startDate: '2026-01-01', endDate: '2099-12-31', isPublished: true, version: 3, updatedAt: '2026-12-24T12:00:00', status: '進行中', questionCount: 1, submissionCount: 2 };
describe('MySQL frontend integration', () => {
  let store: SurveyStore; let http: HttpTestingController;
  beforeEach(() => { localStorage.removeItem(SOURCE_KEY); localStorage.setItem(DATABASE_KEY,JSON.stringify(createSeed())); sessionStorage.clear(); TestBed.configureTestingModule({ providers: [provideHttpClient(),provideHttpClientTesting()] }); store = TestBed.inject(SurveyStore); http = TestBed.inject(HttpTestingController); });
  afterEach(() => { http.verify(); localStorage.removeItem(SOURCE_KEY); localStorage.removeItem(DATABASE_KEY); sessionStorage.clear(); });
  it('defaults to MySQL and never shows local demo records for an empty database', async () => {
    const pending = store.initialize(); http.expectOne('/api/quizzes?page=0&size=100').flush({ success:true, message:'查詢成功', data:{ content:[],page:0,size:100,totalElements:0,totalPages:0 } }); await pending;
    expect(store.isServer).toBeTrue(); expect(store.db().surveys.length).toBe(0); expect(store.error()).toBe(''); expect(JSON.parse(localStorage.getItem(DATABASE_KEY)!).surveys.length).toBe(4);
  });
  it('shows an error instead of silently falling back to demo data', async () => {
    const pending = store.initialize(); http.expectOne('/api/quizzes?page=0&size=100').flush({}, { status:503, statusText:'Unavailable' }); await pending;
    expect(store.db().surveys.length).toBe(0); expect(store.error()).toContain('無法讀取');
  });
  it('maps detail IDs, field names and question types for existing Angular forms', async () => {
    const pending = store.ensureSurvey(42);
    http.expectOne('/api/quizzes/42').flush({ success:true, message:'查詢成功', data:{ ...row, questions:[{ id:7, questionNo:1,title:'問題',type:'MULTIPLE',isRequired:true,options:[{id:9,optionNo:1,optionText:'選項'}] }] } });
    expect(await pending).toBeTrue(); const survey = store.survey(42)!; expect(survey.name).toBe('MySQL 問卷'); expect(survey.questions[0].type).toBe('multiple'); expect(survey.questions[0].options[0].id).toBe('9'); expect(survey.updatedAt).toContain('#3');
  });
  it('deletes through the versioned admin API and updates cache only after confirmation', async () => {
    const loaded=store.initialize();http.expectOne('/api/quizzes?page=0&size=100').flush({success:true,data:{content:[row],page:0,size:100,totalElements:1,totalPages:1}});await loaded;
    const pending=store.deleteSurveys([42]);const request=http.expectOne('/api/admin/quizzes');
    expect(request.request.method).toBe('DELETE');expect(request.request.body).toEqual({quizzes:[{id:42,version:3}]});
    expect(store.survey(42)).toBeDefined();request.flush({success:true,data:{deletedIds:[42]}});await pending;
    expect(store.survey(42)).toBeUndefined();expect(JSON.parse(localStorage.getItem(DATABASE_KEY)!).surveys.length).toBe(4);
  });
  it('loads anonymous statistics from the backend aggregate endpoint', async () => {
    const pending = store.ensureStatistics(42); http.expectOne('/api/quizzes/42/statistics').flush({ success:true,message:'查詢成功',data:{ quizId:42, submissionCount:2, questions:[{ questionId:7,answeredCount:2,options:[{ optionId:9,selectCount:2 }],textAnswers:[] }] } });
    expect(await pending).toBeTrue(); expect(store.statistics(42)?.submissionCount).toBe(2); expect(store.responses(42)).toEqual([]);
  });
  it('separates MySQL drafts from local demo drafts', () => {
    const draft = { surveyId:42,version:'v',respondent:{name:'測試',phone:'0912345678',email:'test@example.com',age:null},answers:{} }; store.saveDraft(draft);
    expect(sessionStorage.getItem('dq.fill.mysql.42')).not.toBeNull(); expect(sessionStorage.getItem('dq.fill.42')).toBeNull();
  });
  it('saves the entire questionnaire through the admin API instead of localStorage', async () => {
    const input = {...createSeed().surveys[0],id:0,published:false};
    const pending = store.saveSurvey(input,null);
    const request=http.expectOne('/api/admin/quizzes');expect(request.request.method).toBe('POST');
    expect(request.request.body.questions.length).toBe(input.questions.length);
    request.flush({success:true,message:'儲存成功',data:{...row,isPublished:false,status:'未發佈',questions:[]}});
    expect((await pending).id).toBe(42);expect(store.survey(42)?.published).toBeFalse();
    expect(JSON.parse(localStorage.getItem(DATABASE_KEY)!).surveys.length).toBe(4);
  });
  it('sends typed answer IDs and clears the draft only after confirmed server success', async () => {
    const loaded=store.ensureSurvey(42);
    http.expectOne('/api/quizzes/42').flush({success:true,data:{...row,questions:[{id:7,questionNo:1,title:'問題',type:'MULTIPLE',isRequired:true,options:[{id:9,optionNo:1,optionText:'選項'}]}]}});await loaded;
    const draft={surveyId:42,version:store.survey(42)!.updatedAt,respondent:{name:'測試',phone:'0912345678',email:'test@example.com',age:null},answers:{'7':['9']}};store.saveDraft(draft);
    const pending=store.submit(draft);const request=http.expectOne('/api/quizzes/42/submissions');
    expect(request.request.headers.get('X-Survey-Request')).toBe('1');expect(request.request.body.version).toBe(3);expect(request.request.body.answers).toEqual([{questionId:7,optionIds:[9]}]);
    expect(store.draft(42)).not.toBeNull();request.flush({success:true,data:{submissionId:5,quizId:42,submittedAt:'2026-12-24T13:00:00'}});await pending;
    expect(store.draft(42)).toBeNull();expect(store.responses(42)).toEqual([]);
  });
  it('preserves respondent draft and shows the backend error after rejected submission', async () => {
    const loaded=store.ensureSurvey(42);http.expectOne('/api/quizzes/42').flush({success:true,data:{...row,questions:[]}});await loaded;
    const draft={surveyId:42,version:store.survey(42)!.updatedAt,respondent:{name:'測試',phone:'0912345678',email:'test@example.com',age:null},answers:{}};store.saveDraft(draft);
    const pending=store.submit(draft);const assertion=expectAsync(pending).toBeRejectedWithError('這個 Email 已經填寫過。');
    http.expectOne('/api/quizzes/42/submissions').flush({success:false,message:'這個 Email 已經填寫過。'},{status:409,statusText:'Conflict'});await assertion;
    expect(store.draft(42)?.respondent.email).toBe('test@example.com');
  });
  it('allows explicit demo mode without making it a server fallback', async () => {
    await store.useSource('demo'); expect(store.isServer).toBeFalse(); expect(store.db().surveys.length).toBe(4);
  });
  it('ignores an old MySQL list response after switching to demo', async () => {
    const pending = store.initialize(); const request = http.expectOne('/api/quizzes?page=0&size=100');
    await store.useSource('demo'); request.flush({success:true,message:'查詢成功',data:{content:[row],page:0,size:100,totalElements:1,totalPages:1}}); await pending;
    expect(store.isServer).toBeFalse(); expect(store.db().surveys.length).toBe(4); expect(store.survey(42)).toBeUndefined();
  });
  it('ignores an old MySQL failure after switching to demo', async () => {
    const pending = store.initialize(); const request = http.expectOne('/api/quizzes?page=0&size=100');
    await store.useSource('demo'); request.flush({}, {status:503,statusText:'Unavailable'}); await pending;
    expect(store.db().surveys.length).toBe(4); expect(store.error()).toBe('');
  });
  it('ignores a stale detail and statistics response after a source change', async () => {
    const detail = store.ensureSurvey(42); const detailRequest = http.expectOne('/api/quizzes/42');
    const stats = store.ensureStatistics(42); const statsRequest = http.expectOne('/api/quizzes/42/statistics');
    await store.useSource('demo'); detailRequest.flush({success:true,message:'查詢成功',data:{...row,questions:[]}}); statsRequest.flush({success:true,message:'查詢成功',data:{quizId:42,submissionCount:2,questions:[]}});
    expect(await detail).toBeFalse(); expect(await stats).toBeFalse(); expect(store.survey(42)).toBeUndefined(); expect(store.statistics(42)).toBeUndefined();
  });

});

import { TestBed } from '@angular/core/testing';
import { ListState } from './list-state';
import { SurveyStore } from '../core/survey-store';
describe('Questionnaire date range',()=>{
  let list:ListState;
  beforeEach(()=>{TestBed.configureTestingModule({providers:[{provide:SurveyStore,useValue:{db:()=>({surveys:[],responses:[]}),isServer:true}}]});list=TestBed.runInInjectionContext(()=>new ListState());});
  it('clears an end date earlier than the changed start date',()=>{
    list.startDate='2026-12-23';list.endDate='2026-12-01';list.search();
    expect(list.endDate).toBe('');expect(list.dateError).toBe('');
  });
  it('preserves a valid same-day interval',()=>{
    list.startDate='2026-12-23';list.endDate='2026-12-23';list.search();expect(list.endDate).toBe('2026-12-23');
  });
  it('clears both dates with the clear action',()=>{list.startDate='2026-12-23';list.endDate='2026-12-31';list.clearSearch();expect(list.startDate).toBe('');expect(list.endDate).toBe('');});
});

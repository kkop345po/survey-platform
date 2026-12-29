import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminListComponent } from './admin-list.component';
import { SurveyStore } from '../../core/survey-store';
import { Survey } from '../../core/models';

describe('Admin questionnaire deletion controls',()=>{
  const active:Survey={id:1,name:'已開始問卷',description:'說明',startDate:'2020-01-01',endDate:'2099-12-31',published:true,updatedAt:'v#0',questions:[],serverStatus:'進行中',responseCount:12};
  let rows:Survey[];
  beforeEach(()=>{rows=[{...active}];TestBed.configureTestingModule({imports:[AdminListComponent],providers:[provideRouter([]),{provide:SurveyStore,useValue:{isServer:true,db:()=>({surveys:rows,responses:[]}),survey:(id:number)=>rows.find(s=>s.id===id),responses:()=>[]}}]});});
  it('disables select-all when every row is protected and explains why',()=>{
    const fixture=TestBed.createComponent(AdminListComponent);fixture.detectChanges();
    const checkbox:HTMLInputElement=fixture.nativeElement.querySelector('thead input');
    expect(checkbox.disabled).toBeTrue();expect(checkbox.checked).toBeFalse();
    expect(fixture.nativeElement.textContent).toContain('本頁沒有可刪除的問卷');
  });
  it('selects only eligible drafts when active questionnaires share the page',()=>{
    rows.push({...active,id:2,name:'未發布草稿',published:false,serverStatus:'未發佈',responseCount:0});
    const fixture=TestBed.createComponent(AdminListComponent);fixture.detectChanges();
    const checkbox:HTMLInputElement=fixture.nativeElement.querySelector('thead input');
    expect(checkbox.disabled).toBeFalse();checkbox.click();fixture.detectChanges();
    expect(fixture.componentInstance.validSelected).toEqual([2]);expect(fixture.componentInstance.selected.has(1)).toBeFalse();
  });
});

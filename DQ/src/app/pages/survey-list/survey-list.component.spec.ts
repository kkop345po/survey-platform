import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { SurveyListComponent } from './survey-list.component';
import { DATABASE_KEY } from '../../core/survey-store';
describe('Public survey discovery', () => {
  beforeEach(async () => { localStorage.setItem('dq.datasource','demo'); localStorage.removeItem(DATABASE_KEY); await TestBed.configureTestingModule({ imports: [SurveyListComponent], providers: [provideRouter([]),provideNoopAnimations()] }).compileComponents(); });
  afterEach(() => localStorage.removeItem(DATABASE_KEY));
  it('hides unpublished surveys and combines keyword with date filters', () => { const fixture = TestBed.createComponent(SurveyListComponent); const page = fixture.componentInstance; expect(page.all.length).toBe(3); page.searchName = '課程'; expect(page.filtered.map(s => s.id)).toEqual([2]); page.startDate = '2099-01-01'; expect(page.filtered.length).toBe(0); });
  it('resets pagination when clearing search', () => { const page = TestBed.createComponent(SurveyListComponent).componentInstance; page.page = 4; page.searchName = '找不到'; page.clearSearch(); expect(page.page).toBe(1); expect(page.filtered.length).toBe(3); });
});

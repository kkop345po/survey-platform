import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
describe('Application navigation', () => {
  beforeEach(async () => { localStorage.setItem('dq.datasource','demo'); await TestBed.configureTestingModule({ imports: [AppComponent], providers: [provideRouter([])] }).compileComponents(); });
  it('provides public and management entry points and identifies local storage scope', () => {
    const fixture = TestBed.createComponent(AppComponent); fixture.detectChanges(); const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('a[href="/admin"]')?.textContent).toContain('管理工作台');
    expect(element.querySelector('.demo-banner')?.textContent).toContain('資料儲存在此瀏覽器');
  });
});

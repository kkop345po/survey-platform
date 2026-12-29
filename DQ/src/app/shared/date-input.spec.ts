import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { DateInputComponent } from './date-input';
@Component({ imports: [DateInputComponent], template: '<app-date-input label="開始日期" [value]="value"></app-date-input>' })
class DateHost { value = '2026-11-20'; }
describe('Chinese date input', () => {
  it('settles with an existing date without a continuous change detection loop', async () => {
    await TestBed.configureTestingModule({ imports: [DateHost], providers: [provideNoopAnimations()] }).compileComponents();
    const fixture = TestBed.createComponent(DateHost); fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    expect(input.value).toContain('2026'); expect(input.getAttribute('placeholder')).toBe('年/月/日');
    fixture.componentInstance.value = '2026-11-21'; fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); expect(input.value).toContain('21');
  });
});

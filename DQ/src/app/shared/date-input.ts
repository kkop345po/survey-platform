import { Component, Input, Output, EventEmitter } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DATE_LOCALE, provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule, MatDatepickerIntl } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { dateKey } from '../core/models';

function chineseCalendar(): MatDatepickerIntl {
  const intl = new MatDatepickerIntl();
  Object.assign(intl, { calendarLabel: '日曆', openCalendarLabel: '開啟日曆', closeCalendarLabel: '關閉日曆', prevMonthLabel: '上個月', nextMonthLabel: '下個月', prevYearLabel: '上一年', nextYearLabel: '下一年', prevMultiYearLabel: '上一組年份', nextMultiYearLabel: '下一組年份', switchToMonthViewLabel: '選擇日期', switchToMultiYearViewLabel: '選擇年份', startDateLabel: '開始日期', endDateLabel: '結束日期', comparisonDateLabel: '比較日期' });
  intl.formatYearRangeLabel = (a, b) => `${a}年至${b}年`; return intl;
}
@Component({ selector: 'app-date-input', imports: [FormsModule, MatDatepickerModule, MatFormFieldModule, MatInputModule],
  providers: [{ provide: MAT_DATE_LOCALE, useValue: 'zh-TW' }, provideNativeDateAdapter(), { provide: MatDatepickerIntl, useFactory: chineseCalendar }],
  template: `<mat-form-field appearance="outline" subscriptSizing="dynamic"><mat-label>{{ label }}</mat-label>
    <input matInput [attr.aria-label]="label" readonly placeholder="年/月/日" [matDatepicker]="picker" [min]="minimum" [ngModel]="date" (ngModelChange)="update($event)">
    <mat-datepicker-toggle matIconSuffix [for]="picker"></mat-datepicker-toggle><mat-datepicker #picker></mat-datepicker>
  </mat-form-field>`, styles: [':host{display:block;min-width:0}mat-form-field{width:100%}input{padding:0!important;border:0!important;background:transparent!important;box-shadow:none!important}'] })
export class DateInputComponent {
  @Input() label = '選擇日期';
  private currentValue = '';
  date: Date | null = null;
  minimum: Date | null = null;
  @Input() set value(value: string) {
    if (value === this.currentValue) return;
    this.currentValue = value;
    this.date = value ? new Date(`${value}T00:00:00`) : null;
  }
  get value(): string { return this.currentValue; }
  @Input() set min(value: string) { this.minimum = value ? new Date(`${value}T00:00:00`) : null; }
  @Output() valueChange = new EventEmitter<string>();
  update(value: Date | null): void { this.valueChange.emit(value ? dateKey(value) : ''); }
}

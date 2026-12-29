import { MetricIconComponent } from '../../shared/metric-icon';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DateInputComponent } from '../../shared/date-input';
import { PaginationComponent } from '../../shared/ui';
import { ListState } from '../../shared/list-state';
@Component({ selector: 'app-survey-list', imports: [MetricIconComponent, FormsModule, RouterLink, DateInputComponent, PaginationComponent], templateUrl: './survey-list.component.html' })
export class SurveyListComponent extends ListState {}

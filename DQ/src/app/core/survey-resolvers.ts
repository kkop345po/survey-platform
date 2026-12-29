import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { SurveyStore } from './survey-store';
export const surveyDetailResolver: ResolveFn<boolean> = route => inject(SurveyStore).ensureSurvey(Number(route.paramMap.get('id')));
export const adminSurveyDetailResolver: ResolveFn<boolean> = route => inject(SurveyStore).ensureSurvey(Number(route.paramMap.get('id')),true);
export const surveyStatisticsResolver: ResolveFn<boolean> = async route => {
  const store = inject(SurveyStore); const id = Number(route.paramMap.get('id'));
  if (!await store.ensureSurvey(id)) return false;
  return store.ensureStatistics(id);
};

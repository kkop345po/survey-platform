import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { SurveyStore } from './survey-store';
export const surveyDetailResolver: ResolveFn<boolean> = route => inject(SurveyStore).ensureSurvey(Number(route.paramMap.get('id')),false,route.queryParamMap.get('access')??undefined);
export const adminSurveyDetailResolver: ResolveFn<boolean> = route => inject(SurveyStore).ensureSurvey(Number(route.paramMap.get('id')),true);
export const surveyStatisticsResolver: ResolveFn<boolean> = async route => {
  const store = inject(SurveyStore); const id = Number(route.paramMap.get('id'));
  if (!await store.ensureSurvey(id,!!route.data['admin'])) return false;
  return store.ensureStatistics(id,route.data['admin']?'admin':'public');
};

export const ownerSurveyResolver:ResolveFn<boolean>=route=>inject(SurveyStore).ensureOwnSurvey(Number(route.paramMap.get('id')));

export const ownerStatisticsResolver:ResolveFn<boolean>=async route=>{const store=inject(SurveyStore),id=Number(route.paramMap.get('id'));return await store.ensureOwnSurvey(id)?store.ensureStatistics(id,'owner'):false;};

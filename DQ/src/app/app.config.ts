import { ApplicationConfig, inject, provideAppInitializer, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { routes } from './app.routes';
import { SurveyStore } from './core/survey-store';
import { MemberSession } from './core/member-session';
export const appConfig: ApplicationConfig = {
  providers: [provideZoneChangeDetection({ eventCoalescing: true }), provideRouter(routes), provideHttpClient(),
    provideAppInitializer(() => inject(SurveyStore).initialize()),
    provideAppInitializer(() => {const store=inject(SurveyStore);const member=inject(MemberSession);return store.isServer?member.refresh():Promise.resolve(false);})]
};

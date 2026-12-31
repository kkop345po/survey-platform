import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SurveyStore } from './survey-store';
import { MemberSession } from './member-session';
export const adminGuard:CanActivateFn=async()=>{
  const store=inject(SurveyStore);const router=inject(Router);
  if(!store.isServer)return true;
  if(!await store.checkAdmin())return router.createUrlTree(['/admin/login']);
  await store.initialize(true);return true;
};
export const publicGuard:CanActivateFn=async()=>{
  const store=inject(SurveyStore);if(store.isServer)await store.initialize(false);return true;
};
export const signedInGuard:CanActivateFn=async()=>{
  const store=inject(SurveyStore);const member=inject(MemberSession);const router=inject(Router);
  if(!store.isServer)return router.createUrlTree(['/']);
  return await member.refresh()?true:router.createUrlTree(['/member/login']);
};

export const memberGuard:CanActivateFn=async()=>{
  const store=inject(SurveyStore), member=inject(MemberSession), router=inject(Router);
  if(!store.isServer)return router.createUrlTree(['/']);
  if(!await member.refresh())return router.createUrlTree(['/member/login']);
  return member.profile()?.emailVerified===false?router.createUrlTree(['/member/verify-email']):true;
};

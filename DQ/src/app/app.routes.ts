import { Routes } from '@angular/router';
import { surveyDetailResolver, adminSurveyDetailResolver, surveyStatisticsResolver, ownerSurveyResolver, ownerStatisticsResolver } from './core/survey-resolvers';
import { adminGuard,publicGuard,memberGuard,signedInGuard } from './core/admin-guard';
export const routes: Routes = [
  {path:'member/forgot-password',title:'忘記密碼｜問卷平台',loadComponent:()=>import('./pages/member/member-password-reset.component').then(m=>m.MemberPasswordResetComponent)},
  {path:'member/verify-email',canActivate:[signedInGuard],title:'驗證 Email｜問卷平台',loadComponent:()=>import('./pages/member/member-email.component').then(m=>m.MemberEmailComponent)},
  {path:'member/quizzes/:id/copy',canActivate:[memberGuard],resolve:{loaded:ownerSurveyResolver},data:{owner:true,copy:true},title:'複製我的問卷｜問卷平台',loadComponent:()=>import('./pages/survey-editor/survey-editor.component').then(m=>m.SurveyEditorComponent)},
  {path:'member/quizzes',canActivate:[memberGuard],title:'我的問卷｜問卷平台',loadComponent:()=>import('./pages/member/member-quizzes.component').then(m=>m.MemberQuizzesComponent)},
  {path:'member/quizzes/:id/results',canActivate:[memberGuard],resolve:{loaded:ownerStatisticsResolver},data:{owner:true},title:'我的問卷統計｜問卷平台',loadComponent:()=>import('./pages/survey-results/survey-results.component').then(m=>m.SurveyResultsComponent)},
  {path:'member/quizzes/new',canActivate:[memberGuard],data:{owner:true},title:'建立我的問卷｜問卷平台',loadComponent:()=>import('./pages/survey-editor/survey-editor.component').then(m=>m.SurveyEditorComponent)},
  {path:'member/quizzes/:id/edit',canActivate:[memberGuard],resolve:{loaded:ownerSurveyResolver},data:{owner:true},title:'編輯我的問卷｜問卷平台',loadComponent:()=>import('./pages/survey-editor/survey-editor.component').then(m=>m.SurveyEditorComponent)},
  {path:'member/login',title:'會員登入｜問卷平台',loadComponent:()=>import('./pages/member/member-auth.component').then(m=>m.MemberAuthComponent)},
  {path:'member/register',title:'會員註冊｜問卷平台',data:{register:true},loadComponent:()=>import('./pages/member/member-auth.component').then(m=>m.MemberAuthComponent)},
  {path:'member/profile',canActivate:[signedInGuard],title:'會員資料｜問卷平台',loadComponent:()=>import('./pages/member/member-profile.component').then(m=>m.MemberProfileComponent)},
  {path:'member/history',canActivate:[memberGuard],title:'我的填寫紀錄｜問卷平台',loadComponent:()=>import('./pages/member/member-history.component').then(m=>m.MemberHistoryComponent)},
  {path:'member/history/:id',canActivate:[memberGuard],title:'我的作答詳情｜問卷平台',loadComponent:()=>import('./pages/member/member-detail.component').then(m=>m.MemberDetailComponent)},
  {path:'admin/account',canActivate:[adminGuard],title:'管理員帳號設定｜問卷平台',data:{adminSetup:true},loadComponent:()=>import('./pages/member/member-auth.component').then(m=>m.MemberAuthComponent)},
  { path: '', canActivate:[publicGuard], title: '問卷探索｜問卷平台', loadComponent: () => import('./pages/survey-list/survey-list.component').then(m => m.SurveyListComponent) },
  { path: 'surveys/:id/fill', canActivate:[publicGuard], resolve: { loaded: surveyDetailResolver }, title: '填寫問卷｜問卷平台', loadComponent: () => import('./pages/survey-fill/survey-fill.component').then(m => m.SurveyFillComponent) },
  { path: 'surveys/:id/confirm', canActivate:[publicGuard], resolve: { loaded: surveyDetailResolver }, title: '確認作答｜問卷平台', loadComponent: () => import('./pages/survey-confirm/survey-confirm.component').then(m => m.SurveyConfirmComponent) },
  { path: 'surveys/:id/results', canActivate:[publicGuard], resolve: { loaded: surveyStatisticsResolver }, title: '問卷統計｜問卷平台', loadComponent: () => import('./pages/survey-results/survey-results.component').then(m => m.SurveyResultsComponent) },
  { path: 'admin/login', title:'管理員登入｜問卷平台', loadComponent:()=>import('./pages/admin-login.component').then(m=>m.AdminLoginComponent) },
  { path: 'admin', canActivate:[adminGuard], title: '管理工作台｜問卷平台', loadComponent: () => import('./pages/admin-list/admin-list.component').then(m => m.AdminListComponent) },
  { path: 'admin/surveys/new', canActivate:[adminGuard], title: '建立問卷｜問卷平台', loadComponent: () => import('./pages/survey-editor/survey-editor.component').then(m => m.SurveyEditorComponent) },
  { path: 'admin/surveys/import', canActivate:[adminGuard], data: { imported: true }, title: '匯入問卷｜問卷平台', loadComponent: () => import('./pages/survey-editor/survey-editor.component').then(m => m.SurveyEditorComponent) },
  { path: 'admin/surveys/:id/copy', canActivate:[adminGuard], resolve: { loaded: adminSurveyDetailResolver }, data: { copy: true }, title: '複製問卷｜問卷平台', loadComponent: () => import('./pages/survey-editor/survey-editor.component').then(m => m.SurveyEditorComponent) },
  { path: 'admin/surveys/:id/edit', canActivate:[adminGuard], resolve: { loaded: adminSurveyDetailResolver }, title: '問卷內容｜問卷平台', loadComponent: () => import('./pages/survey-editor/survey-editor.component').then(m => m.SurveyEditorComponent) },
  { path: 'admin/surveys/:id/responses', canActivate:[adminGuard], resolve:{loaded:adminSurveyDetailResolver}, title: '填寫回饋｜問卷平台', loadComponent: () => import('./pages/survey-responses/survey-responses.component').then(m => m.SurveyResponsesComponent) },
  { path: 'admin/surveys/:id/responses/:responseId', canActivate:[adminGuard], resolve:{loaded:adminSurveyDetailResolver}, title: '作答詳情｜問卷平台', loadComponent: () => import('./pages/survey-responses/response-detail.component').then(m => m.ResponseDetailComponent) },
  { path: 'admin/surveys/:id/results', canActivate:[adminGuard], resolve: { loaded: surveyStatisticsResolver }, title: '統計分析｜問卷平台', data: { admin: true }, loadComponent: () => import('./pages/survey-results/survey-results.component').then(m => m.SurveyResultsComponent) },
  { path: '**', title: '找不到頁面｜問卷平台', loadComponent: () => import('./shared/not-found').then(m => m.NotFoundComponent) }
];

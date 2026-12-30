import { Component, inject, isDevMode } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { DialogComponent, Feedback } from './shared/ui';
import { SurveyStore } from './core/survey-store';
import { MemberSession } from './core/member-session';
@Component({ selector: 'app-root', imports: [RouterOutlet, RouterLink, RouterLinkActive, DialogComponent], templateUrl: './app.component.html', styleUrl: './app.component.scss' })
export class AppComponent {
  readonly developmentTools = isDevMode();
  readonly title = '問卷平台'; readonly ui = inject(Feedback); readonly store = inject(SurveyStore); private readonly router = inject(Router);
  readonly member=inject(MemberSession);
  async logoutMember():Promise<void>{try{await this.member.logout();this.store.authenticated.set(false);await this.store.initialize(false);await this.router.navigate(['/']);this.ui.toast('已登出帳號。');}catch(error){this.ui.toast((error as Error).message);}}
  async reload(): Promise<void> {
    await this.store.initialize();
    const id = Number(this.router.url.match(/\/surveys\/(\d+)/)?.[1]);
    if (this.store.isServer && id && await this.store.ensureSurvey(id,this.router.url.startsWith('/admin/')) && this.router.url.endsWith('/results')) await this.store.ensureStatistics(id);
  }
  async switchSource(): Promise<void> { await this.store.useSource(this.store.isServer ? 'demo' : 'mysql');if(this.store.isServer)await this.member.refresh();await this.router.navigate(['/']); }
}

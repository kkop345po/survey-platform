import { Component, effect } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DateInputComponent } from '../../shared/date-input';
import { PaginationComponent } from '../../shared/ui';
import { ListState } from '../../shared/list-state';
@Component({ selector: 'app-survey-list', imports: [FormsModule, RouterLink, DateInputComponent, PaginationComponent], templateUrl: './survey-list.component.html' })
export class SurveyListComponent extends ListState {
  constructor(){super();effect(()=>{if(this.store.isServer&&this.store.member.profile())void this.store.member.checkParticipation(this.all.map(s=>s.id));else this.store.member.clearParticipation();});}
  submitted(id:number):boolean{return this.store.isServer&&!!this.store.member.profile()&&this.store.member.submittedQuizIds().has(id);}
  checking(id:number):boolean{return this.store.isServer&&!!this.store.member.profile()&&!this.store.member.checkedQuizIds().has(id);}
  retryParticipation():void{void this.store.member.checkParticipation(this.all.map(s=>s.id),true);}
}

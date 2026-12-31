import { Component, DestroyRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HistoryRow, MemberSession } from '../../core/member-session';
import { PaginationComponent } from '../../shared/ui';
@Component({selector:'app-member-history',imports:[FormsModule,RouterLink,PaginationComponent],templateUrl:'./member-history.component.html'})
export class MemberHistoryComponent {
  private readonly member=inject(MemberSession);rows:HistoryRow[]=[];keyword='';page=1;size=10;total=0;loading=false;error='';private request=0;private timer?:ReturnType<typeof setTimeout>;
  constructor(){inject(DestroyRef).onDestroy(()=>{this.request++;clearTimeout(this.timer);});void this.load();}
  time(value:string):string{return new Date(value).toLocaleString('zh-TW',{hour12:false});}
  search():void{this.page=1;this.request++;clearTimeout(this.timer);this.rows=[];this.loading=true;this.timer=setTimeout(()=>void this.load(),250);}
  change(page:number):void{this.page=page;clearTimeout(this.timer);void this.load();}
  async load():Promise<void>{const request=++this.request;this.loading=true;this.error='';this.rows=[];try{const result=await this.member.history(this.keyword,this.page-1,this.size);if(request!==this.request)return;this.total=result.totalElements;const last=Math.max(1,result.totalPages);if(this.page>last){this.page=last;void this.load();return;}this.rows=result.content;}catch(error){if(request===this.request)this.error=(error as Error).message;}finally{if(request===this.request)this.loading=false;}}
}

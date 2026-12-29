import { Component, Injectable, Input, Output, EventEmitter, signal, inject, ElementRef, ViewChild, effect } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { SurveyStore } from '../core/survey-store';

@Injectable({ providedIn: 'root' })
export class Feedback {
  readonly message = signal('');
  private timer?: ReturnType<typeof setTimeout>;
  toast(message: string): void { clearTimeout(this.timer); this.message.set(message); this.timer = setTimeout(() => this.message.set(''), 5500); }
  readonly prompt = signal<{ title: string; message: string; action: string; danger: boolean } | null>(null);
  private resolve?: (value: boolean) => void;
  ask(title: string, message: string, action = '確認', danger = false): Promise<boolean> {
    this.resolve?.(false);
    this.prompt.set({ title, message, action, danger });
    return new Promise(resolve => this.resolve = resolve);
  }
  answer(value: boolean): void { this.prompt.set(null); this.resolve?.(value); this.resolve = undefined; }
}

@Component({ selector: 'app-dialog', template: `
  <dialog #dialog aria-labelledby="dialog-title" (cancel)="$event.preventDefault(); ui.answer(false)">
    @if (ui.prompt(); as prompt) {
      <span class="dialog-symbol">{{ prompt.danger ? '!' : '?' }}</span>
      <h2 id="dialog-title">{{ prompt.title }}</h2><p>{{ prompt.message }}</p>
      <div class="actions"><button class="button secondary" (click)="ui.answer(false)" autofocus>取消</button>
      <button class="button" [class.danger]="prompt.danger" (click)="ui.answer(true)">{{ prompt.action }}</button></div>
    }
  </dialog>` })
export class DialogComponent {
  readonly ui = inject(Feedback);
  @ViewChild('dialog', { static: true }) dialog!: ElementRef<HTMLDialogElement>;
  constructor() { effect(() => { const prompt = this.ui.prompt(); queueMicrotask(() => { const d = this.dialog?.nativeElement; if (prompt && !d?.open) d?.showModal(); else if (!prompt && d?.open) d.close(); }); }); }
}

@Component({ selector: 'app-pagination', template: `
  <div class="pagination-row"><span class="muted">共 {{ total }} 筆 <span class="page-count">・第 {{ page }} / {{ pages }} 頁</span></span>
  <nav class="pagination" aria-label="分頁">
    <button aria-label="第一頁" [disabled]="page <= 1" (click)="change.emit(1)">«</button>
    <button aria-label="上一頁" [disabled]="page <= 1" (click)="change.emit(page - 1)">‹</button>
    @for (n of numbers; track n) { <button [class.current]="page === n" [attr.aria-current]="page === n ? 'page' : null" (click)="change.emit(n)">{{ n }}</button> }
    <button aria-label="下一頁" [disabled]="page >= pages" (click)="change.emit(page + 1)">›</button>
    <button aria-label="最後一頁" [disabled]="page >= pages" (click)="change.emit(pages)">»</button>
  </nav></div>` })
export class PaginationComponent {
  @Input() page = 1; @Input() size = 10; @Input() total = 0; @Output() change = new EventEmitter<number>();
  get pages(): number { return Math.max(1, Math.ceil(this.total / this.size)); }
  get numbers(): number[] { const start = Math.max(1, Math.min(this.page - 2, this.pages - 4)); return Array.from({ length: Math.min(5, this.pages) }, (_, i) => start + i); }
}

@Component({ selector: 'app-admin-tabs', imports: [RouterLink, RouterLinkActive], template: `
  <nav class="tabs" aria-label="問卷管理頁籤">
    <a [routerLink]="['/admin/surveys', id, 'edit']" routerLinkActive="active">問卷內容</a>
    @if (store.canViewResults(id)) {
      <a [routerLink]="['/admin/surveys', id, 'responses']" routerLinkActive="active">填寫回饋</a>
      <a [routerLink]="['/admin/surveys', id, 'results']" routerLinkActive="active">統計分析</a>
    } @else { <span class="disabled" title="問卷開始後開放查看">填寫回饋</span><span class="disabled" title="問卷開始後開放查看">統計分析</span> }
  </nav>` })
export class AdminTabsComponent { @Input() id = 0; readonly store = inject(SurveyStore); }

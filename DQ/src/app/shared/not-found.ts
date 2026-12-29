import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
@Component({ selector: 'app-not-found', imports: [RouterLink], template: `<div class="container"><section class="card notice-box"><span class="eyebrow">404・找不到頁面</span><h1>這一頁，暫時走失了。</h1><p>網址可能有誤，或內容已經移動。回到問卷列表繼續探索吧。</p><a class="button" routerLink="/">返回問卷列表</a></section></div>` })
export class NotFoundComponent {}

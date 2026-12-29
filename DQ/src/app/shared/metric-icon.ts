import { Component, Input } from '@angular/core';
@Component({selector:'app-metric-icon',template:`
<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
@switch(kind){
@case('active'){<rect x="5" y="4" width="14" height="17" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="m8 13 3 3 5-6"/>}
@case('responses'){<path d="M4 4h16v12H10l-5 4v-4H4z"/><path d="M8 8h8M8 12h5"/>}
@case('draft'){<path d="M12 3H5v18h14v-9M9 16l1-4 8-8 3 3-8 8-4 1z"/>}
@case('period'){<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M7 14h3M14 14h3M7 17h3"/>}
@case('statistics'){<path d="M4 3v18h17M8 17v-5M13 17V8M18 17V5"/>}
@case('questions'){<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 7h7M9 12h7M9 17h7M7 7h.01M7 12h.01M7 17h.01"/>}
@default{<rect x="7" y="3" width="13" height="17" rx="2"/><path d="M4 7v14h12M10 8h7M10 12h7M10 16h4"/>}
}
</svg>`,styles:[':host{display:grid;place-items:center}']})
export class MetricIconComponent {@Input() kind:'active'|'published'|'responses'|'draft'|'period'|'questions'|'statistics'='published';}

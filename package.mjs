import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const dir=fileURLToPath(new URL('.',import.meta.url));
const read=p=>readFileSync(join(dir,p),'utf8');
const escape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const inline=s=>escape(s).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
function markdown(source){
 const lines=source.trim().split('\n');let out='';
 for(let i=0;i<lines.length;i++){
  const l=lines[i];if(!l.trim())continue;
  if(l.startsWith('|')){
   const rows=[];while(i<lines.length&&lines[i].startsWith('|'))rows.push(lines[i++]);i--;
   const cells=r=>r.slice(1,-1).split('|').map(x=>inline(x.trim()));
   out+='<table><thead><tr>'+cells(rows[0]).map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.slice(2).map(r=>'<tr>'+cells(r).map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  }else if(l.startsWith('- ')){
   out+='<ul>';while(i<lines.length&&lines[i].startsWith('- '))out+='<li>'+inline(lines[i++].slice(2))+'</li>';i--;out+='</ul>';
  }else if(l.startsWith('# '))out+='<h2>'+inline(l.slice(2))+'</h2>';
  else if(l.startsWith('### '))out+='<h3>'+inline(l.slice(4))+'</h3>';
  else out+='<p>'+inline(l)+'</p>';
 }
 return out;
}
let prototype=read('index.html');
for(const css of ['geometry.css','typography.css']){
 const link='<link rel="stylesheet" href="'+css+'">';
 if(!prototype.includes(link))throw Error('Missing '+css);
 prototype=prototype.replace(link,()=>'<style>'+read(css)+'</style>');
}
const html='<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>VECTOR — Бабикова Елена Валерьевна</title><style>'+read('src/delivery.css')+'</style></head><body><header class="delivery-header"><div><strong>VECTOR / Тестовое задание</strong><small>Бабикова Елена Валерьевна · 10.12.2026 · 8 часов</small></div><nav aria-label="Материалы задания"><button aria-pressed="true" data-view="prototype">Прототип</button><button aria-pressed="false" data-view="spec">Спецификация</button><button aria-pressed="false" data-view="decisions">Проектные решения</button></nav></header><iframe id="prototype" title="Интерактивный прототип VECTOR" srcdoc="'+escape(prototype)+'"></iframe><article id="spec" hidden>'+markdown(read('implementation.md'))+'</article><article id="decisions" hidden>'+markdown(read('decision-rationale.md'))+'<h2>Трудозатраты</h2><p>Затраченное время: около 8 часов, включая проектирование, реализацию и тестирование прототипа.</p></article><script>document.querySelector("nav").addEventListener("click",e=>{const b=e.target.closest("[data-view]");if(!b)return;for(const x of document.querySelectorAll("[data-view]")){const active=x===b;x.setAttribute("aria-pressed",String(active));document.getElementById(x.dataset.view).hidden=!active;}});</script></body></html>';
if(process.argv.includes('--check')){if(read('VECTOR.html')!==html)throw Error('Standalone delivery is stale');}
else writeFileSync(join(dir,'VECTOR.html'),html);

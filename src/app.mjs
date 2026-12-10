import { companies, counterparties } from './data.mjs';
import { round, sum, change, analyze } from './model.mjs';
import { questions, normalizeQuestion, matchQuestion } from './intents.mjs';
import { esc, fmt } from './format.mjs';
import { summary, narrative } from './narrative.mjs';
const root=document.querySelector('#app');
let state={screen:'start',q:1,comparable:false,ids:null,adjusted:false,query:'',error:''};
function validReport(x){
 if(!x||!Number.isInteger(x.q)||x.q<1||x.q>5)return false;
 if(x.ids!=null&&(!Array.isArray(x.ids)||!x.ids.length||!x.ids.every(id=>companies.some(c=>c.id===id))))return false;
 if(x.query!=null&&typeof x.query!=='string')return false;
 if(x.follow!=null&&typeof x.follow!=='string')return false;
 if(['comparable','adjusted'].some(k=>x[k]!=null&&typeof x[k]!=='boolean'))return false;
 try{analyze(x.q,x);return true}catch{return false}
}
let saved=[],notice='',noticeType='success',draft='',storageError='';
try{
 const data=JSON.parse(localStorage.getItem('vector-reports')||'[]');
 if(!Array.isArray(data))throw Error();
 saved=data.filter(validReport);
 if(saved.length!==data.length)storageError='Некоторые сохранённые отчёты не удалось загрузить.';
}catch{storageError='Не удалось загрузить сохранённые отчёты.'}
const btn=(label,action,cls='')=>'<button class="'+cls+'" data-action="'+action+'">'+esc(label)+'</button>';
const exampleQuestions=()=>'<div class="examples">'+questions.map((q,i)=>btn(q,'q'+(i+1))).join('')+'</div>';
const noticeView=(message,type='warning',role='')=>'<div class="notice '+type+'"'+(role?' role="'+role+'"':'')+'>'+esc(message)+'</div>';
const warningList=r=>r.warnings.map(w=>noticeView(w)).join('');
const query=()=>'<form class="query"><input name="query" aria-label="Аналитический вопрос" placeholder="'+(state.screen==='analysis'?'Задайте уточняющий вопрос':'Задайте вопрос о финансах группы')+'" value="'+esc(draft)+'" '+(state.error?'aria-invalid="true" aria-describedby="query-error"':'')+' required><button class="primary">Отправить</button></form>'+(state.error?'<div id="query-error" role="alert" class="notice error">'+esc(state.error)+'</div>'+(state.error.includes('пять аналитических')?exampleQuestions():''):'');
const metric=(label,v)=>{const parts=label.match(/^(.*), (млн ₽|п\. п\.|%)$/);return '<div class="metric"><span>'+esc(parts?parts[1]:label)+'</span><strong>'+fmt(v)+(parts&&v!=='—'?' <small>'+esc(parts[2])+'</small>':'')+'</strong></div>'};
const table=(rows,cols)=>'<div class="scroll"><table><thead><tr>'+cols.map(c=>'<th scope="col">'+esc(c[1])+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+cols.map(c=>'<td>'+fmt(r[c[0]])+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
function chart(r){let m=r.metrics, rows=r.rows;switch(r.question){case 1:case 3:{if(r.question===3)rows=rows.filter(x=>!x.partial);if(!rows.length)return '<p>Нет компаний с полными квартальными данными.</p>';let a=r.question===1?'revenueQ3':'revenueQ2',b=r.question===1?'receiptsQ3':'revenueQ3',max=Math.max(...rows.flatMap(x=>[x[a],x[b]]),1);return '<h2>'+(r.question===1?'Выручка и денежные поступления':'Выручка по кварталам')+'</h2><p class="table-context">Суммы в млн ₽</p><div class="chart-legend"><span><i></i>'+(r.question===1?'Выручка':'II квартал')+'</span><span><i class="secondary"></i>'+(r.question===1?'Денежные поступления':'III квартал')+'</span></div>'+rows.map(x=>'<div class="barrow"><strong>'+esc(x.name)+'</strong><div class="bar" style="width:'+x[a]/max*100+'%"></div><span class="small">'+fmt(x[a])+'</span><div class="bar secondary" style="width:'+x[b]/max*100+'%"></div><span class="small">'+fmt(x[b])+'</span></div>').join('')}case 2:return '<h2>Изменение налоговой нагрузки</h2>'+table(r.adjusted?m.adjusted:m.rate,[['name','Компания'],['taxRateQ2','II квартал, %'],[r.adjusted?'adjustedTaxRateQ3':'taxRateQ3',r.adjusted?'III квартал без разового платежа, %':'III квартал, %'],[r.adjusted?'adjustedTaxRateDelta':'taxRateDelta','Изменение, п. п.']]);case 4:return '<h2>Налоговые обязательства и пени</h2><p class="table-context">III квартал · Суммы в млн ₽</p>'+table([...rows,{name:'Итого по имеющимся данным',taxQ3:r.totals.taxQ3,paidOnTime:r.totals.paidOnTime,lateTax:m.lateTax,penalties:m.penalties}],[['name','Компания'],['taxQ3','Налоги за период'],['paidOnTime','Уплачено в срок'],['lateTax','Налоги, не уплаченные в срок'],['penalties','Пени']])+ '<p class="table-context">Налоги, не уплаченные в срок, не обязательно остаются непогашенными на текущую дату. Факт оплаты пеней не подтверждён.</p>'+(r.warnings.length?'<p class="table-context">Нулевые значения по компаниям с неполными или устаревшими данными не подтверждают отсутствие нарушений за весь квартал.</p>':'');case 5:return m.counterparties.length?m.counterparties.map(c=>'<h2>'+esc(c.name)+'</h2><div class="counterparty-links">'+c.links.map(l=>'<div class="metric counterparty-card"><strong>Вектор-'+esc(l.id)+'</strong>'+ (l.receivables===null?'Сумма неизвестна':fmt(l.receivables)+' млн ₽ · '+fmt(l.receivablesShare*100)+'% дебиторской задолженности')+'</div>').join('')+'</div>').join(''):'<p class="muted">По выбранным компаниям общие контрагенты не выявлены. Расширьте выборку для проверки.</p>'}}
function nextSteps(r){const n=narrative(r);return [n.check,n.action,n.q,n.answer]}
function recommendation(r){
 const [check,action,q,answer]=nextSteps(r);
 const extra=r.question===5&&r.metrics.counterparties.length;
 const follow=state.follow===q;
 return '<section class="next-step"><h3>Следующий шаг</h3><p>'+esc(check)+'</p>'+contextualScope(r)+'<div class="decision-option"><strong>Возможное решение</strong><p>'+esc(action)+'</p></div><small class="muted">Уточнить вывод</small>'+btn(q,'follow','follow-button')+'</section>'+(follow?'<div class="user-message follow-turn"><span class="message-label">Вы</span><div class="chatline">'+esc(q)+'</div></div><span class="message-label">VECTOR</span><div class="follow-answer"><h3>Дополнительный анализ</h3><p>'+esc(answer)+'</p>'+(extra?'<h3>Варианты решения</h3><div class="decision-option"><strong>Остановить отгрузки</strong><p>Ограничивает рост дебиторской задолженности, но создаёт риск потери продаж и нарушения договора.</p></div><div class="decision-option"><strong>Перейти на предоплату</strong><p>Снижает риск новой задолженности при согласии контрагента.</p></div><div class="decision-option"><strong>Пересмотреть кредитный лимит</strong><p>Ограничивает рост задолженности, но не погашает существующую задолженность.</p></div><div class="decision-option"><strong>Сохранить действующие условия</strong><p>Сохраняет коммерческие отношения, но допускает дальнейший рост кредитного риска.</p></div><p>Сначала подтвердите просрочку и договорные условия. Решение принимает финансовый директор.</p>':'')+'</div>':'');
}
function selection(ids){state.ids=ids.length===companies.length?null:ids;state.comparable=false;state.follow=null;if(!ids.includes('Пром'))state.adjusted=false}
function companyFilter(r){
 const active=r.rows.map(c=>c.id);
 return '<details class="company-filter"><summary>'+esc(active.length===companies.length?'Все компании':active.length===1?r.rows[0].name:'Компании: '+active.length+' из '+companies.length)+'</summary><div class="company-options">'+btn('Все компании','companies-all')+companies.map(c=>'<label><input type="checkbox" data-company="'+esc(c.id)+'" '+(active.includes(c.id)?'checked ':'')+(active.length===1&&active.includes(c.id)?'disabled ':'')+'>'+esc(c.name)+(c.partial?' <small>Неполные данные</small>':c.staleDays?' <small>Обновлено 12 дней назад</small>':'')+'</label>').join('')+'</div></details>';
}
function contextualScope(r){
 if(r.question!==1||r.rows.length<3)return '';
 const leaders=[...r.rows].sort((a,b)=>b.cashGap-a.cashGap).slice(0,2);
 const total=r.metrics.cashGap,share=total>0?round(leaders.reduce((a,c)=>a+c.cashGap,0)/total*100):0;
 return share>50?'<p>'+esc(leaders.map(c=>c.name).join(' и ')+' формируют '+fmt(share)+'% разрыва между выручкой и поступлениями в текущей выборке.')+'</p>'+btn('Анализировать '+leaders.map(c=>c.name).join(' и '),'focus-gap','follow-button'):'';
}
function evidence(r){
 const m=r.metrics, rows=r.rows;
 switch(r.question){
 case 1:return table(rows,[['name','Компания'],['cashGap','Выручка минус поступления, млн ₽'],['receivablesGrowth','Изменение дебиторской задолженности, млн ₽'],['lateTax','Налоги не уплачены в срок, млн ₽']]);
 case 2:return '<p>Из суммы налогов III квартала исключается только известный разовый платёж.</p>'+table(rows.filter(x=>!x.partial),[['name','Компания'],['plannedDeferredTax','Разовый платёж, млн ₽'],['taxRateQ2','II квартал, %'],['taxRateQ3','III квартал, %'],['taxRateDelta','Изменение, п. п.'],['adjustedTaxRateQ3','Без разового платежа, %'],['adjustedTaxRateDelta','Изменение без платежа, п. п.']]);
 case 3:return '<p>Сравнение по компаниям с полными квартальными данными.</p>'+table(rows.filter(x=>!x.partial),[['name','Компания'],['revenueQ2','II квартал, млн ₽'],['revenueQ3','III квартал, млн ₽'],['revenueChange','Изменение, %']]);
 case 4:return chart(r);
 case 5:return m.counterparties.length?table(m.counterparties.flatMap(c=>c.links.map(l=>({name:c.name,company:'Вектор-'+l.id,share:l.receivablesShare===null?'Неизвестно':fmt(l.receivablesShare*100)+'%',debt:l.receivables??'Неизвестно',terms:l.termsDays?l.previousTermsDays+' → '+l.termsDays:'Неизвестно',relationship:l.relationship??'Дебитор'}))),[['name','Контрагент'],['company','Компания'],['share','Доля задолженности'],['debt','Задолженность, млн ₽'],['terms','Отсрочка, дней'],['relationship','Характер связи']]):'<p>Общие контрагенты по доступным данным не выявлены.</p>';
 }
}
// Presentation-only Russian typography; keep query matching and stored data unchanged.
function bindPrepositions(text){
 return text.replace(/(^|[^\p{L}\p{N}-])(в|во|на|над|под|подо|по|о|об|обо|от|ото|до|за|из|изо|из-за|из-под|к|ко|с|со|у|без|безо|для|при|про|через|между|перед|передо|после|около|вокруг|вдоль|вместо|вне|внутри|среди|ради|кроме|против|согласно|благодаря|вопреки|несмотря на|в течение|в связи с)(?=[ \t]+\S)[ \t]+/giu,'$1$2\u00a0');
}
function applyRussianTypography(){
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 let node;while((node=walker.nextNode())){if(!node.parentElement.closest('script,style,textarea,svg'))node.nodeValue=bindPrepositions(node.nodeValue);}
 for(const el of root.querySelectorAll('[placeholder],[title],[aria-label]'))for(const attr of ['placeholder','title','aria-label'])if(el.hasAttribute(attr))el.setAttribute(attr,bindPrepositions(el.getAttribute(attr)));
}
const standardReports=[
 {title:'Выручка и поступления',columns:[['revenueQ2','Выручка II кв.'],['revenueQ3','Выручка III кв.'],['receiptsQ3','Поступления III кв.']],q:3},
 {title:'Дебиторская задолженность',columns:[['receivablesQ2','На конец II кв.'],['receivablesQ3','На конец III кв.']],q:1},
 {title:'Налоговые обязательства и пени',columns:[['taxQ2','Налоги II кв.'],['taxQ3','Налоги III кв.'],['paidOnTime','Уплачено в срок'],['penalties','Пени']],q:4}
];
function standardReportList(){
 const r=analyze(1);
 return '<h2>Типовые отчёты</h2><p class="table-context">Стандартные представления доступных данных · II и III кварталы · млн ₽</p>'+standardReports.map((item,i)=>'<details class="panel standard-report"><summary>'+esc(item.title)+'</summary><p class="table-context">Все компании · '+esc(r.warnings.join(' '))+' Итоги по доступным данным.</p>'+table([...r.rows,{name:'Итого по доступным данным',...r.totals}],[['name','Компания'],...item.columns])+btn('Проанализировать с ассистентом','q'+item.q)+'</details>').join('');
}
function renderStart(){
 return '<section class="start"><span class="muted">Финансовая аналитика / III квартал</span><h1>Что хотите узнать о финансах группы?</h1>'+query()+'<h2>Примеры вопросов</h2>'+exampleQuestions()+'</section>';
}
function renderAssistant(r){
 return '<section class="assistant-column" aria-label="Чат с аналитическим ассистентом"><div class="panel assistant-panel"><header class="assistant-header"><span class="assistant-avatar"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/></svg></span><div><strong>VECTOR · Ассистент</strong><small>Финансовая аналитика</small></div></header><div class="assistant-thread"><div class="user-message"><span class="message-label">Вы</span><div class="chatline">'+esc(state.query||questions[state.q-1])+'</div></div><span class="message-label">VECTOR</span><div class="assistant-message"><div class="assistant-conclusion"><strong>Вывод</strong><p>'+esc(summary(r))+'</p></div>'+(state.q===2&&r.rows.some(x=>x.plannedDeferredTax)?'<div class="notice info"><strong>Разовый налоговый платёж</strong>'+esc(r.rows.filter(x=>x.plannedDeferredTax).map(x=>x.name+': погашение налоговой отсрочки на '+fmt(x.plannedDeferredTax)+' млн ₽').join('; '))+'. Этот платёж влияет на сравнение налоговой нагрузки.</div>':'')+(r.warnings.length?'<details class="notice warning assistant-warning"><summary>Ограничения данных · '+r.warnings.length+' — '+esc(r.rows.some(c=>c.partial)?'Агро: неполный квартал. ':'')+esc(r.rows.filter(c=>c.staleDays).map(c=>c.name+': данные '+c.staleDays+' дн. давности.').join(' '))+'</summary><ul>'+r.warnings.map(w=>'<li>'+esc(w)+'</li>').join('')+'</ul><p>'+esc(narrative(r).limitation)+'</p>'+([1,3].includes(state.q)&&r.rows.some(c=>c.partial)&&r.rows.length>1?'<p>Для анализа только компаний с полными данными исключите Вектор-Агро.</p>'+btn('Сравнить без Вектор-Агро','exclude-partial'):'')+'</details>':'')+recommendation(r)+btn('Данные и расчёты','evidence','assistant-evidence')+(r.warnings.length?'':'<details class="assistant-limitations"><summary>Что нельзя определить по этим данным</summary><p>'+esc(narrative(r).limitation)+'</p></details>')+'</div></div><div class="assistant-composer">'+query()+'</div></div></section>';
}
function renderDashboard(r){
 return '<section class="panel analytics-column"><div class="analysis-toolbar"><div class="analysis-filters">'+companyFilter(r)+(state.q===2&&r.rows.some(x=>x.plannedDeferredTax)?btn(state.adjusted?'Учитывать разовый платёж':'Исключить разовый платёж','adjust'):'')+'</div><div class="analysis-actions">'+btn('Данные и расчёты','evidence')+btn('Сохранить отчёт','save','primary')+'</div></div><h2 class="kpi-heading">'+['Ликвидность','Налоговая нагрузка','Выручка','Налоговая дисциплина','Общие контрагенты'][state.q-1]+'</h2><p class="kpi-context">'+(state.q===2||state.q===3?'II и III кварталы':'III квартал')+' · '+(r.rows.length===companies.length?'Все компании':r.rows.length===1?r.rows[0].name:r.rows.length+' из '+companies.length+' компаний')+'</p><div class="metrics">'+(state.q===1?metric('Налоги не уплачены в срок, млн ₽',r.metrics.lateTax)+metric('Выручка − поступления, млн ₽',r.metrics.cashGap)+metric('Изменение дебиторской задолженности, млн ₽',r.metrics.receivablesGrowth):state.q===2?metric(state.adjusted?'Наибольшее изменение нагрузки без разового платежа, п. п.':'Наибольшее изменение налоговой нагрузки, п. п.',(state.adjusted?r.metrics.adjusted[0]?.adjustedTaxRateDelta:r.metrics.rate[0]?.taxRateDelta)??'—'):state.q===3?metric('Изменение выручки сопоставимых компаний, %',r.metrics.growth??'—')+metric('Выручка II квартала (полные данные), млн ₽',r.metrics.comparableQ2??'—')+metric('Выручка III квартала (полные данные), млн ₽',r.metrics.comparableQ3??'—'):state.q===4?metric('Зафиксированные пени, млн ₽',r.metrics.penalties)+metric('Налоги не уплачены в срок, млн ₽',r.metrics.lateTax):metric('Выявленные общие контрагенты',r.metrics.counterparties.length))+'</div>'+chart(r)+(r.warnings.length?'<details class="data-quality"><summary><span aria-hidden="true">⚠</span> Ограничения данных · '+r.warnings.length+' '+(r.warnings.length===1?'предупреждение':'предупреждения')+'</summary><p>Показатели рассчитаны по доступным данным. Неполные периоды ограничивают сопоставимость, а устаревшие сведения могут не отражать последние изменения.</p>'+warningList(r)+'</details>':'')+'</section>';
}
function renderAnalysis(r){
 return '<h1>Анализ</h1><div class="layout">'+renderAssistant(r)+renderDashboard(r)+'</div>';
}
function renderEvidence(r){
 return '<header class="page-heading"><h1>Данные и расчёты</h1>'+btn('← К анализу','analysis')+'</header><section class="panel"><h2>Как рассчитаны показатели</h2><p>'+esc(r.formula)+'</p><p>'+esc(narrative(r).limitation)+'</p>'+warningList(r)+'<h2>Расчёты по вопросу</h2>'+evidence(r)+'<h2>Исходные данные · млн ₽</h2>'+table(r.rows,[['name','Компания'],['revenueQ2','Выручка II квартала'],['revenueQ3','Выручка III квартала'],['receiptsQ3','Поступления'],['receivablesQ2','Дебиторская задолженность на конец II квартала'],['receivablesQ3','Дебиторская задолженность на конец III квартала'],['taxQ2','Налоги II'],['taxQ3','Налоги III'],['paidOnTime','Налоги, уплаченные в срок'],['penalties','Пени']])+'</section>';
}
function renderReports(){
 return '<h1>Отчёты</h1><h2>Сохранённые отчёты</h2>'+(saved.length?saved.map((s,i)=>'<div class="panel report">'+'<div><strong>'+esc(['Анализ ликвидности','Налоговая нагрузка','Динамика выручки','Налоговая дисциплина','Общие контрагенты'][s.q-1])+'</strong><p class="table-context">'+esc((s.q===2||s.q===3?'II и III кварталы':'III квартал')+' · '+analyze(s.q,s).rows.map(c=>c.name).join(', ')+(s.adjusted&&s.q===2?' · Без разового платежа':''))+'</p></div>'+btn('Открыть','saved'+i)+'</div>').join(''):'<div class="panel"><p>Здесь будут сохранённые результаты анализа. Задайте вопрос и сохраните отчёт.</p>'+btn('Новый запрос','start')+'</div>')+standardReportList();
}
function renderShell(content){
 return '<aside><div class="logo">vector.</div>'+btn('+ Новый запрос','start')+('<button data-action="reports"'+(state.screen==='reports'?' aria-current="page"':'')+'><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="5" width="13" height="16" rx="2"/><path d="M16 5V3H4v15M10 10h7M10 14h7"/></svg><span>Отчёты</span><svg class="nav-chevron" aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 6 6 6-6 6"/></svg></button>')+'</aside><main>'+(notice?noticeView(notice,noticeType,'status'):'')+(storageError&&(state.screen==='reports'||state.screen==='analysis'&&storageError.includes('сохранить'))?noticeView(storageError,'error','alert'):'')+content+'</main>';
}
function render(){
 let r;
 try{r=analyze(state.q,state)}catch{
  root.innerHTML='<main><div class="notice error" role="alert">Не удалось рассчитать показатели. Начните новый анализ.</div>'+btn('Новый запрос','start')+'</main>';
  applyRussianTypography();
  return;
 }
 const views={start:renderStart,analysis:renderAnalysis,evidence:renderEvidence,reports:renderReports};
 root.innerHTML=renderShell(views[state.screen]?.(r)??'');
 applyRussianTypography();
}
function openQ(q){draft='';state={screen:'analysis',q,comparable:false,ids:null,adjusted:false,query:'',error:''}}
document.addEventListener('click',e=>{
 const filter=root.querySelector('.company-filter[open]');
 if(filter&&!filter.contains(e.target))filter.open=false;
},true);
root.addEventListener('keydown',e=>{
 if(e.key!=='Escape')return;
 const filter=root.querySelector('.company-filter[open]');
 if(filter){filter.open=false;filter.querySelector('summary')?.focus();e.preventDefault()}
});
root.addEventListener('click',e=>{let a=e.target.closest('[data-action]')?.dataset.action;if(!a)return;state.error='';notice='';draft=root.querySelector('input[name=query]')?.value??draft;if(/^q[1-5]$/.test(a))openQ(+a[1]);else if(/^saved[0-9]+$/.test(a)&&saved[+a.slice(5)])state={...saved[+a.slice(5)],screen:'analysis',error:''};else if(a==='follow'){state.follow=nextSteps(analyze(state.q,state))[2];draft=''}else if(a==='companies-all'){selection(companies.map(c=>c.id))}else if(a==='exclude-partial'){selection(analyze(state.q,state).rows.filter(c=>!c.partial).map(c=>c.id))}else if(a==='focus-gap'){selection([...analyze(state.q,state).rows].sort((a,b)=>b.cashGap-a.cashGap).slice(0,2).map(c=>c.id))}else if(a==='comparable'){state.comparable=!state.comparable}else if(a==='scope'){state.ids=state.ids?null:['Торг']}else if(a==='adjust'){state.adjusted=!state.adjusted;state.follow=null}else if(a==='save'){const snapshot={...state,error:''};const key=x=>JSON.stringify([x.q,!!x.comparable,x.ids?[...new Set(x.ids)].sort():null,!!x.adjusted,x.follow??null]);if(saved.some(x=>key(x)===key(snapshot))){noticeType='info';notice='Отчёт с такими параметрами уже сохранён';state.screen='reports'}else{try{localStorage.setItem('vector-reports',JSON.stringify([...saved,snapshot]));saved.push(snapshot);storageError='';noticeType='success';notice='Отчёт сохранён. Результат доступен в разделе «Отчёты».';state.screen='reports'}catch{storageError='Не удалось сохранить отчёт. Попробуйте ещё раз.'}}}else if(a==='start'){openQ(1);state.screen='start'}else if(['analysis','evidence','reports'].includes(a))state.screen=a;else return;render();if(a==='follow'){const answer=root.querySelector('.follow-answer');if(answer){answer.tabIndex=-1;answer.focus({preventScroll:true});answer.scrollIntoView({block:'nearest'})}}else if(/^q[1-5]$|^saved[0-9]+$|^(start|analysis|evidence|reports|save)$/.test(a)){const heading=root.querySelector('main h1');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}}});
root.addEventListener('change',e=>{const id=e.target.dataset.company;if(!id)return;const ids=analyze(state.q,state).rows.map(c=>c.id);const next=e.target.checked?[...new Set([...ids,id])]:ids.filter(x=>x!==id);if(!next.length){e.target.checked=true;return}selection(next);render();const filter=root.querySelector('.company-filter');if(filter){filter.open=true;const control=[...filter.querySelectorAll('input[data-company]')].find(x=>x.dataset.company===id);if(control&&!control.disabled)control.focus();else filter.querySelector('summary')?.focus()}});
root.addEventListener('submit',e=>{e.preventDefault();let s=new FormData(e.target).get('query').trim(),t=normalizeQuestion(s);state.error='';notice='';draft=s;if(!s){state.error='Введите вопрос для анализа.';render();return}if(state.screen==='analysis'&&t===normalizeQuestion(nextSteps(analyze(state.q,state))[2])){state.follow=nextSteps(analyze(state.q,state))[2]}else{const q=matchQuestion(s);if(q){openQ(q);state.query=s}else state.error='В демоверсии доступны пять аналитических сценариев. Выберите пример вопроса ниже.'}if(!state.error)draft='';render();if(state.error)root.querySelector('input[name=query]')?.focus()});render();

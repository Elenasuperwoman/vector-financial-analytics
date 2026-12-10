import { counterparties } from './data.mjs';
import { round, sum, change } from './model.mjs';
import { fmt } from './format.mjs';
function taxLeader(rows,adjusted=false){
 const a=rows[0],key=adjusted?'adjustedTaxRateDelta':'taxRateDelta';
 if(!a)return 'Нет данных за сопоставимые кварталы.';
 if(a[key]<=0)return 'Рост налоговой нагрузки не выявлен. Максимальное изменение: '+fmt(a[key])+' п. п.';
 const names=rows.filter(x=>x[key]===a[key]).map(x=>x.name).join(', ');
 return rows.filter(x=>x[key]===a[key]).map(x=>x.name+' — '+fmt(x.taxRateQ2)+'% → '+fmt(adjusted?x.adjustedTaxRateQ3:x.taxRateQ3)+'% (+'+fmt(x[key])+' п. п.)').join('; ')+'.';
}
function summary(r){return narrative(r).summary}
function narrative(r){
 const m=r.metrics, rows=r.rows, full=rows.filter(x=>!x.partial), partial=full.length!==rows.length;
 const money=n=>fmt(n)+' млн ₽', rank=(key,list=rows)=>[...list].sort((a,b)=>b[key]-a[key]), names=list=>list.map(x=>x.name).join(', ');
 const top=(key,list=rows)=>{const sorted=rank(key,list);return sorted.filter(x=>x[key]===sorted[0]?.[key])};

 let summary,check,action,q,answer,limitation=r.limitation;
 switch(r.question){
 case 1:{
 const leaders=top('cashGap'), a=leaders[0], late=rows.filter(x=>x.lateTax>0);
 const t=rows.find(x=>x.id==='Торг'), link=counterparties[0].links[0];
 summary='Налоги, не уплаченные в срок: '+money(m.lateTax)+'. Разница между выручкой и поступлениями — '+money(m.cashGap)+'. '+(a.cashGap>0?names(leaders)+' — наибольшая разница ('+money(a.cashGap)+'). ':'')+(t&&t.lateTax>0?'У Вектор-Торг дебиторская задолженность выросла на '+money(t.receivablesGrowth)+', а отсрочка «Меридиана» — с '+link.previousTermsDays+' до '+link.termsDays+' дней. ':'')+'Фактический дефицит средств и его причины не подтверждены.';
 limitation='Нельзя установить фактический дефицит денежных средств и причины нарушения сроков уплаты налогов без данных об остатках денежных средств, расходах и сроках платежей.';
 check='Проверить остатки денежных средств, ожидаемые поступления, сроки погашения дебиторской задолженности и платёжный календарь.';
 action='При подтверждении дефицита денежных средств скорректировать платёжный календарь и определить приоритеты взыскания задолженности.';
 q='Какая компания формирует наибольшую разницу между выручкой и поступлениями?';
 answer=names(leaders)+' — '+money(a.cashGap)+(leaders.length===1&&m.cashGap>0?' ('+fmt(round(a.cashGap/m.cashGap*100))+'% разницы в выбранных компаниях)':'')+'. '+leaders.map(x=>x.name+': налоги, не уплаченные в срок — '+money(x.lateTax)).join('; ')+'. Этот показатель не подтверждает дефицит денежных средств.';
 break;}
 case 2:{
 const prom=rows.find(x=>x.plannedDeferredTax), adjusted=r.adjusted&&!!prom, list=adjusted?m.adjusted:m.rate, leader=m.adjusted[0];
 summary=(adjusted?'Без разового платежа: ':'По исходным данным: ')+taxLeader(list,adjusted)+(prom?(adjusted?' С учётом платежа: '+taxLeader(m.rate):' Без платежа '+money(prom.plannedDeferredTax)+': '+taxLeader(m.adjusted,true)):'')+' Нагрузка — отношение налогов к выручке.';
 check=!leader?'Получить данные за полный квартал.':prom&&!adjusted?'Сравнить показатели с учётом и без учёта известного разового платежа.':'Проверить состав налоговых платежей за оба квартала'+(leader.adjustedTaxRateDelta>0?' у '+names(top('adjustedTaxRateDelta',m.adjusted)):'')+'.';
 action=!leader?'Отложить оценку динамики до получения полных данных.':'Актуализировать прогноз налоговых платежей только после проверки состава и устойчивости изменений.';
 q=!leader?'Почему нет рейтинга?':prom&&!adjusted?'Как изменилась нагрузка без разового платежа?':'Какие данные нужны для оценки устойчивости нагрузки?';
 answer=!leader?'В выборке нет компаний с полными данными за оба квартала.':prom&&!adjusted?taxLeader(m.adjusted,true)+' Исключён только известный платёж '+money(prom.plannedDeferredTax)+'.':'Нужны сведения о видах налогов, налоговой базе, сроках и разовых платежах за оба квартала.';
 break;}
 case 3:{
 const a=sum(full,'revenueQ2'),b=sum(full,'revenueQ3'),growth=change(a,b), abs=top('revenueDifference',full.map(x=>({...x,revenueDifference:x.revenueQ3-x.revenueQ2}))), rel=top('revenueChange',full);
 summary=full.length?'Сопоставимая выручка: '+money(a)+' → '+money(b)+' ('+(growth>0?'+':'')+fmt(growth)+'%).':'Сравнение полных кварталов невозможно.';
 if(partial)summary+=' Все доступные данные: '+money(r.totals.revenueQ2)+' → '+money(r.totals.revenueQ3)+'. Итог III квартала неизвестен: нет сентября Вектор-Агро.';
 check=(partial?'Получить недостающие данные за сентябрь. ':'')+(full.length?'Проверить факторы изменения выручки '+names(abs)+'.':'');
 action='Актуализировать прогноз выручки после проверки полноты данных и устойчивости динамики.';
 q='Какие компании показали наибольшее изменение выручки?';
 answer=full.length?'Наибольшее абсолютное изменение: '+names(abs)+' — '+money(abs[0].revenueDifference)+'. Наибольшее относительное изменение: '+names(rel)+' — '+fmt(rel[0].revenueChange)+'%. Сравнение только по компаниям с полными квартальными данными.':'Нет компаний с полными квартальными данными.';
 break;}
 case 4:{
 const late=rows.filter(x=>x.lateTax>0), leaders=top('penalties');
 summary='Зафиксированы пени: '+money(m.penalties)+'. Факт оплаты неизвестен. '+(m.penalties>0?names(leaders)+' — '+money(leaders[0].penalties)+'. ':'')+'Налоги, не уплаченные в срок: '+money(m.lateTax)+'. '+(late.some(x=>x.receivablesGrowth>0)?'Рост дебиторской задолженности мог повлиять на сроки платежей. ':'')+'Точные причины не установлены.';
 limitation='Неизвестны факт оплаты пеней, текущая задолженность, даты и точные причины нарушения сроков. Расчёт разницы предполагает, что налоги за период подлежали уплате в этом периоде.';
 check='Проверить состояние расчётов с бюджетом, даты исполнения обязательств и остатки денежных средств на даты платежей.';
 action='При наличии непогашенных обязательств определить порядок их исполнения и скорректировать платёжный календарь.';
 q=m.penalties>0?'На какую компанию приходится больше всего пеней?':'Есть ли зафиксированные пени?';
 answer=m.penalties>0?names(leaders)+' — '+money(leaders[0].penalties)+(leaders.length===1?' ('+fmt(round(leaders[0].penalties/m.penalties*100))+'% пеней в выбранных компаниях)':'')+'. Факт оплаты и причины начисления требуют проверки.':'По доступным данным пени не зафиксированы. Это не подтверждает отсутствие нарушений в недоступных данных.';
 break;}
 case 5:{
 const c=m.counterparties[0], t=c?.links.find(x=>x.id==='Торг');
 summary=c?'ООО «Меридиан» — значимый контрагент двух компаний. Вектор-Торг: '+money(t.receivables)+' ('+fmt(t.receivablesShare*100)+'% дебиторской задолженности), отсрочка увеличилась с '+t.previousTermsDays+' до '+t.termsDays+' дней. Вектор-Строй: основной заказчик, размер финансовой зависимости неизвестен.':'По доступным данным общие контрагенты выбранных компаний не выявлены.';
 limitation=c?'Неизвестны наличие просрочки, совокупный кредитный риск и последствия прекращения сотрудничества.':'Отсутствие выявленных связей не доказывает отсутствие общих контрагентов.';
 check=c?'Проверить платёжную дисциплину, кредитные лимиты, договорные условия и зависимость выручки Вектор-Строй от заказчика.':'Расширить выборку и проверить сведения о контрагентах.';
 action=c?'При подтверждении повышенного кредитного риска рассмотреть ограничение новых отгрузок Вектор-Торг, предоплату или пересмотр кредитного лимита с учётом договора.':'Не принимать решение об отгрузках по неполной выборке.';
 q=c?'Достаточно ли оснований для остановки отгрузок?':'Какие данные нужны для решения?';
 answer=c?'Задолженность перед Вектор-Торг — '+money(t.receivables)+'. Увеличение отсрочки не доказывает просрочку или нарушение договора. Оснований для окончательного решения недостаточно.':'Включите Вектор-Торг и Вектор-Строй, затем уточните задолженность, сроки оплаты и договорные условия.';
 break;}
 }
 return {summary,limitation,check,action,q,answer};
}
export { summary, narrative };

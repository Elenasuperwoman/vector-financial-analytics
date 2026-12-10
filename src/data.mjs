const companies = [
  ['Пром',820,860,845,140,155,70,112,112,0],
  ['Торг',610,825,590,95,330,60,74,41,1.9],
  ['Логистик',230,245,238,40,47,25,27,27,0],
  ['Сервис',85,88,86,12,14,8,9,9,0],
  ['Строй',390,405,330,120,195,42,46,30,0.8],
  ['Агро',160,115,110,30,35,21,14,14,0]
].map(([id,revenueQ2,revenueQ3,receiptsQ3,receivablesQ2,receivablesQ3,taxQ2,taxQ3,paidOnTime,penalties])=>Object.freeze({id,name:'Вектор-'+id,revenueQ2,revenueQ3,receiptsQ3,receivablesQ2,receivablesQ3,taxQ2,taxQ3,paidOnTime,penalties,partial:id==='Агро',staleDays:id==='Логистик'?12:null,plannedDeferredTax:id==='Пром'?38:0}));
const counterparties = [{name:'ООО «Меридиан»',links:[{id:'Торг',receivablesShare:0.65,previousTermsDays:30,termsDays:90},{id:'Строй',relationship:'Основной заказчик',receivablesShare:null}]}];
export { companies, counterparties };

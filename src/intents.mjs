const questions=['Почему не хватило средств на уплату налогов, хотя выручка выросла?','Какая компания больше всех нарастила налоговую нагрузку?','Сравни выручку группы за II и III кварталы','Сколько пеней заплатила группа и из-за чего?','Есть ли контрагенты, от которых зависят сразу несколько компаний?'];
// Closed-domain intent routing: reject ambiguous or unsupported requests.
const normalizeQuestion=x=>x.toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function matchQuestion(input){
 const t=normalizeQuestion(input), exact=questions.findIndex(x=>normalizeQuestion(x)===t)+1;
 if(exact)return exact;
 // Reject periods outside the available dataset before routing an intent.
 const tokens=t.split(' ');
 const unsupportedPeriod=tokens.some((token,i)=>{
  if(!['i','iv','1','4','первый','первом','первого','четвертый','четвертом','четвертого'].includes(token))return false;
  return tokens.slice(i+1,i+5).some(word=>word.startsWith('квартал')||word==='кв');
 });
 if(unsupportedPeriod)return 0;
 if(/\b(?:202[0-9]|203[0-9])\b|прогноз|следующ|будущ|первый квартал|четверт[а-я]* квартал|январ|октябр|ноябр|декабр/.test(t))return 0;
 const matches=[
 /налог/.test(t)&&/не хват|нехват|дефицит|кассов|ликвидност|не смог|не успел|не уплат|не заплат/.test(t)&&!/пен[ияей]/.test(t),
 /налогов[а-я]* нагруз|налогов[а-я]* брем/.test(t)&&/рост|вырос|нараст|увелич|измен|больше|максим|лидер/.test(t),
 /выручк/.test(t)&&/сравн|динамик|измен|рост|вырос/.test(t)&&!/налог/.test(t),
 /пен[ияей]/.test(t)&&/сколько|сумм|размер|причин|почему|из за|заплат|начисл|уплат/.test(t),
 /контрагент|меридиан|заказчик/.test(t)&&/общ|нескольк|завис|сразу|двух|риск/.test(t)
 ];
 const ids=matches.flatMap((v,i)=>v?[i+1]:[]);
 return ids.length===1?ids[0]:0;
}
export { questions, normalizeQuestion, matchQuestion };

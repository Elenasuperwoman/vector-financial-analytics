const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
let model, intents, narrative;
test.before(async () => {
  model = await import('../src/model.mjs');
  intents = await import('../src/intents.mjs');
  narrative = await import('../src/narrative.mjs');
});
test('generated release is current', () => {
  execFileSync(process.execPath,[path.join(__dirname,'../build.mjs'),'--check']);
});
test('financial baseline', () => {
  assert.equal(model.analyze(1).metrics.cashGap, 339);
  assert.equal(model.analyze(1).metrics.lateTax, 49);
  assert.equal(model.analyze(2).metrics.rate[0].id, 'Пром');
  assert.equal(model.analyze(2).metrics.adjusted[0].id, 'Сервис');
  assert.equal(model.analyze(3).metrics.comparableQ2, 2135);
  assert.equal(model.analyze(3).metrics.comparableQ3, 2423);
  assert.equal(model.analyze(4).metrics.penalties, 2.7);
  assert.equal(model.analyze(5).metrics.counterparties[0].links[0].receivables, 214.5);
});
test('all 630 combinations produce valid narratives', () => {
  return import('../src/data.mjs').then(({companies}) => {
    let count=0;
    for(let mask=1;mask<64;mask++){
      const ids=companies.filter((c,i)=>mask&(1<<i)).map(c=>c.id);
      for(let q=1;q<=5;q++)for(const adjusted of [false,true]){
        const r=model.analyze(q,{ids,adjusted});
        assert.doesNotMatch(JSON.stringify(narrative.narrative(r)),/undefined|NaN|�/);
        count++;
      }
    }
    assert.equal(count,630);
  });
});
test('intent routing', () => {
  assert.equal(intents.questions.every((q,i)=>intents.matchQuestion(q)===i+1),true);
  for(const [query,expected] of [
    ['Сравни выручку за I и II кварталы',0],
    ['Сравни выручку за 1 и 2 кварталы',0],
    ['Сравни выручку за IV квартал',0],
    ['Сравни выручку за II и III кварталы',3],
    ['Какова сумма начисленных пеней?',4],
    ['Прогноз выручки на следующий квартал',0],
  ]) assert.equal(intents.matchQuestion(query),expected,query);
});

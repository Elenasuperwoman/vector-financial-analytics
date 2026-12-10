const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

test('desktop workflow at 1440px', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vector-test-'));
  try {
    for (const file of ['index.html','geometry.css','typography.css']) {
      fs.copyFileSync(path.join(__dirname,'..',file),path.join(dir,file));
    }
    const file = path.join(dir,'index.html');
    const script = `
      const audit = [];
      let combinations=0;
      for(let mask=1;mask<64;mask++){
        const ids=companies.filter((c,i)=>mask&(1<<i)).map(c=>c.id);
        for(let q=1;q<=5;q++)for(const adjusted of [false,true]){
          if(/undefined|NaN/.test(chart(analyze(q,{ids,adjusted}))))throw Error('Invalid chart');
          combinations++;
        }
      }
      for(let q=1;q<=5;q++){
        openQ(q);render();
        const thread=root.querySelector('.assistant-thread');
        const conclusion=root.querySelector('.assistant-conclusion');
        audit.push({
          q,
          overflow:document.documentElement.scrollWidth>innerWidth,
          conclusionVisible:conclusion.getBoundingClientRect().bottom<=thread.getBoundingClientRect().bottom,
          follow:false
        });
        root.querySelector('[data-action=follow]').click();
        audit.at(-1).follow=!!state.follow;
        root.querySelector('[data-action=evidence]').click();
        audit.at(-1).evidence=state.screen==='evidence';
        root.querySelector('[data-action=analysis]').click();
        root.querySelector('[data-action=save]').click();
        audit.at(-1).saved=state.screen==='reports'&&saved.length===q;
        root.querySelector('[data-action=saved'+(q-1)+']').click();
        audit.at(-1).reopened=state.screen==='analysis'&&state.q===q;
      }
      state.screen='reports';render();
      const reports=[...root.querySelectorAll('.standard-report')].map(el=>{
        el.open=true;return el.querySelectorAll('tbody tr').length;
      });
      document.body.innerHTML='<pre id="audit">'+JSON.stringify({width:innerWidth,height:innerHeight,audit,reports,combinations})+'</pre>';
    `;
    fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace('</script>',script+'</script>'));
    const result=spawnSync(process.env.CHROME_BIN||'google-chrome',[
      '--headless','--no-sandbox','--disable-gpu','--window-size=1440,987',
      '--user-data-dir='+path.join(dir,'profile'),'--dump-dom','file://'+file
    ],{encoding:'utf8',timeout:30000,maxBuffer:4*1024*1024});
    assert.equal(result.status,0,result.stderr);
    const match=result.stdout.match(/<pre id="audit">(\{[^<]+\})<\/pre>/);
    assert.ok(match,'Browser audit did not finish');
    const data=JSON.parse(match[1]);
    assert.equal(data.width,1440);
    assert.equal(data.combinations,630);
    assert.equal(data.audit.length,5);
    for(const row of data.audit){
      assert.equal(row.overflow,false,JSON.stringify(row));
      for(const key of ['conclusionVisible','follow','evidence','saved','reopened'])assert.equal(row[key],true,JSON.stringify(row));
    }
    assert.deepEqual(data.reports,[7,7,7]);
    const original=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
    const check = code => {
      fs.writeFileSync(file,original.replace('</script>',code+'</script>'));
      const r=spawnSync(process.env.CHROME_BIN||'google-chrome',[
        '--headless','--no-sandbox','--disable-gpu','--window-size=1440,987',
        '--user-data-dir='+path.join(dir,'profile'),'--dump-dom','file://'+file
      ],{encoding:'utf8',timeout:30000,maxBuffer:4*1024*1024});
      assert.equal(r.status,0,r.stderr);
      const m=r.stdout.match(/<pre id="audit">(\{[^<]+\})<\/pre>/);
      assert.ok(m,'Reload audit did not finish');
      return JSON.parse(m[1]);
    };
    const reload=check(`
      const persisted=saved.length;
      root.querySelector('[data-action=q1]').click();
      const headingFocused=document.activeElement===root.querySelector('main h1');
      const filter=root.querySelector('.company-filter');filter.open=true;
      const control=filter.querySelector('input[data-company]');control.click();
      const filterFocused=document.activeElement.dataset.company===control.dataset.company;
      root.querySelector('main h1').click();
      const outsideClosed=!root.querySelector('.company-filter').open;
      root.querySelector('.company-filter').open=true;
      root.querySelector('.company-filter summary').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
      const escapeClosed=!root.querySelector('.company-filter').open;
      openQ(5);render();
      const cards=[...root.querySelectorAll('.counterparty-card')];
      const cardGap=cards[1].getBoundingClientRect().top-cards[0].getBoundingClientRect().bottom;
      state.screen='evidence';render();
      const header=root.querySelector('.page-heading');
      const headingLayout=!!header.querySelector('h1')&&!!header.querySelector('[data-action=analysis]');
      const sourceHidden=!root.textContent.includes('Источник: ТЗ');
      const invalidRejected=!validReport({q:3,ids:['Агро'],comparable:true})&&!validReport({q:1,query:{}});
      const before=state.screen;
      const fake=document.createElement('button');fake.dataset.action='unknown';root.append(fake);fake.click();
      const unknownIgnored=state.screen===before;
      document.body.innerHTML='<pre id="audit">'+JSON.stringify({persisted,headingFocused,filterFocused,invalidRejected,unknownIgnored,outsideClosed,escapeClosed,cardGap,headingLayout,sourceHidden})+'</pre>';
    `);
    assert.deepEqual(reload,{persisted:5,headingFocused:true,filterFocused:true,invalidRejected:true,unknownIgnored:true,outsideClosed:true,escapeClosed:true,cardGap:12,headingLayout:true,sourceHidden:true});

  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});

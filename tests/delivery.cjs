const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,writeFileSync,mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {execFileSync}=require('node:child_process');
test('standalone delivery works from file URL',()=>{
 const dir=mkdtempSync(join(tmpdir(),'vector-delivery-'));
 try{
 const source=readFileSync(join(__dirname,'../VECTOR.html'),'utf8');
 const probe='<script>const frame=document.querySelector("iframe");frame.addEventListener("load",()=>{const d=frame.contentDocument;const result={};try{result.start=!!d.querySelector(".start");d.querySelector("[data-action=q1]").click();result.analysis=!!d.querySelector(".assistant-conclusion");d.querySelector("[data-action=follow]").click();result.follow=!!d.querySelector(".follow-answer");d.querySelector("[data-action=save]").click();result.saved=!!d.querySelector("[data-action=saved0]");d.querySelector("[data-action=saved0]").click();result.reopened=!!d.querySelector(".assistant-conclusion");document.querySelector("[data-view=spec]").click();result.spec=!document.querySelector("#spec").hidden;document.querySelector("[data-view=decisions]").click();result.decisions=!document.querySelector("#decisions").hidden;document.querySelector("[data-view=prototype]").click();result.retained=!!d.querySelector(".assistant-conclusion");result.width=d.documentElement.scrollWidth<=frame.clientWidth;result.external=d.querySelectorAll("link[href],script[src],img[src]").length;}catch(e){result.error=String(e)}const p=document.createElement("pre");p.id="audit";p.textContent=JSON.stringify(result);document.body.append(p);});</script>';
 const file=join(dir,'VECTOR.html');writeFileSync(file,source.replace('</body>',probe+'</body>'));
 const output=execFileSync(process.env.CHROME_BIN||'google-chrome',['--headless','--no-sandbox','--disable-gpu','--disable-background-networking','--window-size=1440,987','--user-data-dir='+join(dir,'profile'),'--dump-dom','file://'+file],{encoding:'utf8',stdio:['ignore','pipe','ignore'],maxBuffer:4e6});
 const match=output.match(/<pre id="audit">([^<]+)<\/pre>/);assert.ok(match,'audit completed');
 assert.deepEqual(JSON.parse(match[1]),{start:true,analysis:true,follow:true,saved:true,reopened:true,spec:true,decisions:true,retained:true,width:true,external:0});
 }finally{rmSync(dir,{recursive:true,force:true})}
});

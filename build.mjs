import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const dir = fileURLToPath(new URL('.', import.meta.url));
const read = file => readFileSync(join(dir,file),'utf8');
// This closed module graph uses named imports/exports only. Preserve execution
// order and reject unsupported module syntax instead of silently transforming it.
const modules = ['data','model','intents','format','narrative','app'];
const script = modules.map(name => {
  const source = read('src/'+name+'.mjs');
  const body = source.replace(/^import \{[^\n]+\} from '\.\/[a-z]+\.mjs';\n/gm,'')
    .replace(/^export \{[^\n]+\};\n/gm,'');
  if (/^\s*(import|export)\b/m.test(body)) throw Error('Unsupported module syntax: '+name);
  return '// Module: '+name+'\n'+body;
}).join('\n');
const html = read('src/shell.html').replace('<!-- VECTOR_SCRIPT -->',()=>'<script>'+script+'</script>');
if(process.argv.includes('--check')){
  if(read('index.html')!==html)throw Error('Generated index.html is stale; run node build.mjs');
}else writeFileSync(join(dir,'index.html'),html);

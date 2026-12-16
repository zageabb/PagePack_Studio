import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {recognise,adapt} from '../extension/adapter.js';
import {safeName,hasSensitiveUrl,decode} from '../extension/export.js';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
for(const name of fs.readdirSync(new URL('../extension/',import.meta.url)).filter(n=>n.endsWith('.js')))execFileSync(process.execPath,['--check',new URL('../extension/'+name,import.meta.url).pathname]);console.log('PASS all extension JS syntax');
const manifest=JSON.parse(fs.readFileSync(new URL('../extension/manifest.json',import.meta.url)));
assert.equal(manifest.manifest_version,3);assert.deepEqual(manifest.permissions,['activeTab','scripting','downloads']);console.log('PASS manifest and minimal permissions');
assert.equal(safeName('A/B:C?'), 'A-B-C-');assert(hasSensitiveUrl('https://example.org/a?token=secret'));assert(!hasSensitiveUrl('https://example.org/a?topic=demo'));assert.equal(decode({base64:Buffer.from('café').toString('base64'),type:'text/html;charset=utf-8'}),'café');console.log('PASS filename, sensitive URL, UTF-8 decoding');
const py=`import json,sys
from html.parser import HTMLParser
class P(HTMLParser):
 def __init__(self): super().__init__(); self.scripts=[]; self.cur=None
 def handle_starttag(self,t,a):
  if t=='script': self.cur={'attrs':dict(a),'textContent':''}
 def handle_data(self,d):
  if self.cur is not None:self.cur['textContent']+=d
 def handle_endtag(self,t):
  if t=='script' and self.cur is not None:self.scripts.append(self.cur);self.cur=None
p=P();p.feed(open(sys.argv[1],encoding='utf-8').read());print(json.dumps(p.scripts))`;
function mock(file){
 const scripts=JSON.parse(execFileSync('python3',['-c',py,file],{encoding:'utf8'})).map(s=>({...s,getAttribute(k){return this.attrs[k]??null},remove(){this.removed=true}}));
 return {scripts};
}
for(const file of [new URL('../fixtures/workbook.html',import.meta.url).pathname,...(process.env.PRIVATE_SAMPLE?[process.env.PRIVATE_SAMPLE]:[])]){
 const d=mock(file),m=recognise(d);assert(m,'recognised');const old=m.engine.textContent;const report=[];const a=await adapt(d,m,report);
 assert(m.engine.textContent.includes(a.exportId));assert(m.engine.textContent.includes('PAGEPACK_BACKUP_V1'));assert(m.engine.textContent.includes('ppValidate'));assert(m.bridges.every(s=>s.removed));new vm.Script(m.engine.textContent);assert.notEqual(old,m.engine.textContent);
 const second=mock(file),b=await adapt(second,recognise(second),[]);assert.equal(a.fingerprint,b.fingerprint);assert.notEqual(a.exportId,b.exportId);await assert.rejects(adapt(d,recognise(d),[]),/Already a PagePack export/);console.log('PASS adapter recognition, code syntax, bridge removal, isolated identities, repeat conversion guard ('+(file===process.env.PRIVATE_SAMPLE?'private sample':'synthetic fixture')+')');
}
assert.equal(recognise(mock(new URL('../fixtures/alternate.html',import.meta.url).pathname)),null);console.log('PASS no publisher rewrite for alternate markup');

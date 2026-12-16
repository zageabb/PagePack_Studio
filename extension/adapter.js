// Narrow adapter for the iO-Sphere PACK data + compatible engine family.
// Never executes captured code. Every engine modification is anchored and checked.
const tail='go(Number.isInteger(store._page) && pages[store._page] ? store._page : 0);';
const originalTail='go(0);';
export function recognise(doc){
 const scripts=[...doc.scripts];
 const data=scripts.find(s=>/^\s*window\.PACK\s*=/.test(s.textContent));
 if(!data)return null;
 let pack;try{pack=JSON.parse(data.textContent.trim().replace(/^window\.PACK\s*=\s*/,'').replace(/;\s*$/,''))}catch{return null}
 if(!pack||typeof pack.code!=='string'||typeof pack.title!=='string'||!Array.isArray(pack.topics)||!Array.isArray(pack.objectives)||!pack.topics.every(t=>typeof t.id==='string'&&Array.isArray(t.blocks)))return null;
 const engine=scripts.find(s=>s.textContent.includes('iO-Sphere student pack engine: pack.js')&&s.textContent.includes('const P=window.PACK;const KEY=')&&s.textContent.includes('let store={};')&&s.textContent.includes('function go(n)')&&s.textContent.includes('const inputs=[]')&&s.textContent.includes('function summary()'));
 if(!engine)return null;
 return {pack,data,engine,bridges:scripts.filter(s=>s.getAttribute('data-io-sphere-pack-autosave')==='1'&&s!==engine&&s!==data)};
}
export async function adapt(doc, match, report){
 const {pack,engine,bridges}=match;let code=engine.textContent;
 // Only rewrite the recognised engine shape. Unknown revisions fail closed.
 const key=/const P=window\.PACK;const KEY=(?:'[^'\r\n]*'|"[^"\r\n]*")\s*\+\s*P\.code\s*;/;
 const start=/let store=\{\};try\{store=JSON\.parse\(localStorage\.getItem\(KEY\)\|\|'\{\}'\)\}catch\(e\)\{\}/;
 const save=/const save=\(\)=>\{try\{localStorage\.setItem\(KEY,JSON\.stringify\(store\)\)\}catch\(e\)\{[^\n]*\}\};/;
 const escape="const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');";
 const target=code.includes(tail)?tail:originalTail;
 if(!key.test(code)||!start.test(code)||!save.test(code)||!code.includes(escape)||!code.includes(target)||!code.includes('const body=pages.map')||code.includes('PAGEPACK_BACKUP_V1')){
   if(code.includes('PAGEPACK_BACKUP_V1'))throw Error('Already a PagePack export. Open it directly or import its original HTML to create another independent copy.');
   throw Error('Recognised workbook but engine version is not supported for safe state migration.');
 }
 if(!code.includes('store._page=n;')){if(!code.includes('function go(n){cur=n;'))throw Error('Unsupported navigation engine.');code=code.replace('function go(n){cur=n;','function go(n){cur=n;store._page=n;');}
 const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(pack))))).map(x=>x.toString(16).padStart(2,'0')).join('');
 const exportId=crypto.randomUUID();
 code=code.replace(key,()=> 'const P=window.PACK;const KEY='+JSON.stringify('pagepack:'+fingerprint+':'+exportId)+';');
 code=code.replace(start,()=> "let store={};let ppStorageFailed=false;try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');if(v&&typeof v==='object'&&!Array.isArray(v))store=v}catch(e){ppStorageFailed=true}");
 code=code.replace(save,()=> "const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(store))}catch(e){ppStorageFailed=true}if(ppStorageFailed)ppWarn()};");
 code=code.replace(escape,()=>escape.slice(0,-1)+".replace(/\"/g,'&quot;').replace(/'/g,'&#39;');");
 // Backup operates inside the original engine's closure, not a global storage patch.
 const backup=`
 /* PAGEPACK_BACKUP_V1 */
 const ppWorkbook=${JSON.stringify(fingerprint)};
 function ppWarn(){if(!document.getElementById('pp-warning')){const w=document.createElement('div');w.id='pp-warning';w.setAttribute('role','alert');w.textContent='Local storage is unavailable. Export your answers before closing.';w.style.cssText='padding:12px;background:#ffe6b4;color:#352500';document.body.prepend(w)}}
 function ppButton(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='margin:4px;padding:8px';b.onclick=fn;return b}
 const ppBar=document.createElement('div');ppBar.className='noprint';ppBar.style.cssText='padding:10px;background:#e5edf5';ppBar.setAttribute('aria-label','Offline answer backup');
 const ppStatus=document.createElement('span');ppStatus.setAttribute('role','status');
 const ppFile=document.createElement('input');ppFile.type='file';ppFile.accept='.json,application/json';ppFile.hidden=true;
 function ppValidate(v){if(!v||v.schema!==1||v.workbook!==ppWorkbook||!v.answers||typeof v.answers!=='object'||Array.isArray(v.answers))throw Error('Wrong workbook or invalid backup.');const a=Object.create(null);for(const [k,x] of Object.entries(v.answers)){
 if(k==='_page'){if(!Number.isInteger(x)||!pages[x])throw Error('Invalid section');a[k]=x;continue}
 if(k==='_seen'){if(!x||typeof x!=='object'||Array.isArray(x)||Object.entries(x).some(([n,y])=>!/^\\d+$/.test(n)||!pages[Number(n)]||y!==1))throw Error('Invalid visited sections');a[k]=x;continue}
 const i=inputs.find(y=>y.id===k);if(!i||['__proto__','constructor','prototype'].includes(k))throw Error('Unknown answer field');
 if(i.type==='checks'||i.type==='bingo'){if(!Array.isArray(x)||x.length>i.items.length||x.some(y=>y!==null&&typeof y!=='boolean'))throw Error('Invalid selection')}
 else if(i.type==='slider'){const control=[...document.querySelectorAll('input[type=range][data-k]')].find(el=>el.dataset.k===k);if(!control||typeof x!=='number'||!Number.isFinite(x)||x<Number(control.min)||x>Number(control.max))throw Error('Invalid number')}
 else if(i.type==='rating'){const control=[...document.querySelectorAll('.rate[data-k]')].find(el=>el.dataset.k===k);if(typeof x!=='string'||!control||![...control.querySelectorAll('button')].some(b=>b.textContent===x))throw Error('Invalid rating')}
 else if(typeof x!=='string'||x.length>200000)throw Error('Invalid text');a[k]=x;}return a}
 ppBar.append(ppButton('Export answers',()=>{const data=JSON.stringify({schema:1,workbook:ppWorkbook,answers:store});const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='pagepack-answers.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);ppStatus.textContent='Backup requested.'}),ppButton('Import answers',()=>ppFile.click()),ppFile,ppStatus);
 ppFile.onchange=async()=>{try{const f=ppFile.files[0];if(!f)return;if(f.size>2000000)throw Error('Backup is too large');const a=ppValidate(JSON.parse(await f.text()));if(!confirm('Replace the answers in this offline copy?'))return;localStorage.setItem(KEY,JSON.stringify(a));location.reload()}catch(e){ppStatus.textContent=' Import failed. Existing answers were not replaced. '+e.message}finally{ppFile.value=''}};
 document.body.prepend(ppBar);
 if(ppStorageFailed)ppWarn();
 `;
 code=code.replace(target,()=>backup+'\n'+tail);
 // Correct clipboard fallback only if exact native implementation matches.
 const old="try{document.execCommand('copy')}catch(e){}a.remove();done()";
 if(code.includes(old))code=code.replace(old,"let ok=false;try{ok=document.execCommand('copy')}catch(e){}if(ok){a.remove();done()}else{a.setAttribute('aria-label','Select and copy this text manually');a.style.cssText='display:block;width:95%;height:150px';a.focus();a.select()}");
 // The supplied offline sample is re-keyed, never connected to its previous state.
 engine.textContent=code;
 for(const b of bridges)b.remove();
 report.push('PACK adapter: isolated answer storage, last section, JSON backup; '+bridges.length+' exact portal bridge(s) removed.');
 return {fingerprint,exportId};
}

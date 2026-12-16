import {inspectPage,readResource,renderedSnapshot} from './capture.js';
import {prepare,decode,safeName,plainUrl,hasSensitiveUrl,MAX_HTML} from './export.js';
const $=id=>document.getElementById(id);
const tab=Number(new URLSearchParams(location.search).get('tab'));
let mainId=null,mainURL='',candidates=[],selected=null,prepared=null,source=null,busy=false,imported=null;
const status=s=>$('status').textContent=s;
function buttons(){
 $('scan').disabled=busy||!tab;$('check').disabled=busy||!selected||selected.locked;
 $('permit').hidden=!selected?.locked||!selected.url;$('permit').disabled=busy;
 $('original').hidden=!selected?.url||selected.kind==='local'||!/^https?:/.test(selected.url);
 $('original').disabled=busy;
 $('save').disabled=busy||!prepared?.canSave||!$('trust').checked;
 $('snapshot').disabled=busy||!selected||selected.locked||!$('trust').checked;
}
function reset(){prepared=null;source=null;$('report').textContent='No document checked.';$('trust').checked=false;buttons()}
async function run(fn){if(busy)return;busy=true;buttons();try{await fn()}catch(e){status('Could not complete: '+(e?.message||'Unknown error').replace(/https?:\/\/\S+/g,'[URL hidden]'))}finally{busy=false;buttons()}}
async function inject(func,args=[],target={tabId:tab,documentIds:[mainId]}){
 const r=await chrome.scripting.executeScript({target,func,args,world:'ISOLATED'});if(!r.length||r[0].error||r[0].result==null)throw Error('Document unavailable or navigated. Rescan the source tab.');return r[0].result;
}
async function bound(){
 if(!mainId)throw Error('Scan the source tab first.');
 const x=await inject(inspectPage);if(x.url!==mainURL)throw Error('The original page changed. Rescan before continuing.');
}
function select(c){selected=c;reset()}
function render(){
 const root=$('candidates');root.replaceChildren();
 candidates.forEach((c,i)=>{const l=document.createElement('label');l.className='candidate';const r=document.createElement('input');r.type='radio';r.name='candidate';r.checked=c===selected;r.onchange=()=>select(c);const div=document.createElement('div');const strong=document.createElement('strong');strong.textContent=(i===0?'★ ':'')+c.title;const sub=document.createElement('small');sub.textContent=c.kind+' · '+plainUrl(c.url)+' · '+c.reason;div.append(strong,sub);l.append(r,div);root.append(l)})
 buttons();
}
function origin(u){try{return new URL(u).origin}catch{return ''}}
async function scan(){
 status('Scanning permitted frames…');reset();imported=null;
 const top=await chrome.scripting.executeScript({target:{tabId:tab,frameIds:[0]},func:inspectPage,world:'ISOLATED'});
 if(!top[0]?.result)throw Error('Cannot access this tab. Open PagePack from an ordinary web page.');
 mainId=top[0].documentId;mainURL=top[0].result.url;
 let results=top;try{const all=await chrome.scripting.executeScript({target:{tabId:tab,allFrames:true},func:inspectPage,world:'ISOLATED'});if(all.length)results=all}catch{}
 await bound(); const found=[];
 for(const r of results){const v=r.result;if(!v)continue;const wrapper=v.frameList.length>0&&!v.pack;found.push({url:v.url,title:v.title,kind:r.frameId?'Embedded document':'Main document',documentId:r.documentId,score:(v.pack?100:0)+(r.frameId?20:0)+Math.min(v.controls,15)+Math.min(v.sections,15)-(wrapper?35:0),reason:v.pack?'PACK data and interactive controls detected':wrapper?'Contains embedded frame(s); may be a portal wrapper':v.controls+' controls, '+v.sections+' sections',locked:false});
 for(const f of v.frameList){if(!f.url||!/^https?:/.test(f.url)||results.some(x=>x.result?.url===f.url))continue;found.push({url:f.url,title:f.title,kind:'Frame reference',parentId:r.documentId,score:25,locked:origin(f.url)!==origin(v.url),reason:f.inline?'Inline frame; file import recommended':'Original frame not inspected; may require permission'})}
 for(const a of v.links){if(!/^https?:/.test(a.url))continue;found.push({url:a.url,title:a.title,kind:'HTML attachment / linked page',parentId:r.documentId,score:18,locked:origin(a.url)!==origin(v.url),reason:'Visible link; not automatically followed'})}
 }
 candidates=found.filter((c,i)=>found.findIndex(x=>x.url===c.url)===i).sort((a,b)=>b.score-a.score);selected=candidates[0]||null;render();status('Scan complete. Select the actual workbook. Separate linked pages are not crawled. Inaccessible or sandboxed frames may not be listed.');
}
async function read(c,u,limit){
 await bound();
 const id=c.documentId||c.parentId||mainId;
 const result=await inject(readResource,[u,limit],{tabId:tab,documentIds:[id]});
 await bound();return result;
}
function displayReport(p){
 const box=$('report');box.replaceChildren();const h=document.createElement('strong');h.textContent=p.kind;box.append(h);
 for(const [label,items] of [['Included / changed',p.notes],['Limitations',p.issues]]){const t=document.createElement('p');t.textContent=label;box.append(t);const ul=document.createElement('ul');for(const s of items.length?items:['None detected by static checks.']){const li=document.createElement('li');li.textContent=s;ul.append(li)}box.append(ul)}
 const caveat=document.createElement('p');caveat.textContent='Not verified by running this export. Test it offline after saving. Arbitrary source scripts may contain runtime behaviour or navigate away; static checks are not a safety guarantee.';box.append(caveat);
}
async function acquire(){
 if(selected.kind==='local')return {html:imported,url:'',load:null};
 const c=selected;
 if(hasSensitiveUrl(c.url))throw Error('Sensitive source URL detected; use the normal browser attachment download and import the HTML file.');
 const r=await read(c,c.url,MAX_HTML);
 if(!/^(text\/html|application\/xhtml\+xml|application\/octet-stream)/i.test(r.type))throw Error('Unexpected content type. Download the original attachment and import it.');
 if(origin(r.url)!==origin(c.url))throw Error('Unexpected redirect.');
 const html=decode(r);if(!/^\s*(?:<!doctype html|<html|<!--|<head|<body)/i.test(html))throw Error('Response is not an HTML document.');
 return {html,url:r.url,load:(u,max)=>read(c,u,max)};
}
$('scan').onclick=()=>run(scan);
$('file').onchange=()=>run(async()=>{const f=$('file').files[0];if(!f)return;if(f.size>MAX_HTML)throw Error('HTML file exceeds 8 MB.');imported=await f.text();const d=new DOMParser().parseFromString(imported,'text/html');if(!/<(?:html|head|body|script|div|section)\b/i.test(imported))throw Error('File does not look like HTML.');candidates=[{title:d.title||f.name,url:'',kind:'local',reason:'Original HTML file; remote dependencies cannot be fetched',locked:false}];selected=candidates[0];reset();render();status('Local HTML imported. Check compatibility.');$('file').value=''});
$('permit').onclick=async()=>{
 const c=selected;if(!c?.locked)return;
 try{const p=origin(c.url)+'/*';const granted=await chrome.permissions.request({origins:[p]});if(!granted){status('Permission denied. Download the attachment normally and import the file.');return}
 // A new scan discovers newly accessible frame documents. Links without a frame remain import-only.
 await run(scan);status('Origin permission granted. Select the newly accessible frame. Cross-origin attachment links without a live frame require normal download and import. Remove site access in Chrome extension details after use.');
 }catch{status('Permission request failed. Use import instead.')}
};
$('check').onclick=()=>run(async()=>{reset();status('Reading original HTML and checking dependencies…');source=await acquire();prepared=await prepare(source.html,source);displayReport(prepared);status(prepared.canSave?'Interactive candidate prepared. No browser execution verification yet.':'Interactive export blocked by compatibility issues. Read the report or save a snapshot.');});
$('original').onclick=()=>{if(selected?.url)chrome.tabs.create({url:selected.url})};
$('trust').onchange=buttons;
async function download(p){
 if(selected.kind!=='local'){await bound();if(selected.documentId){const now=await inject(inspectPage,[],{tabId:tab,documentIds:[selected.documentId]});if(now.url!==selected.url)throw Error('Selected document changed. Rescan.')}}
 const url=URL.createObjectURL(new Blob([p.html],{type:'text/html;charset=utf-8'}));
 try{const id=await chrome.downloads.download({url,filename:safeName(p.title)+(p.kind==='Snapshot'?' - snapshot':' - offline')+'.html',saveAs:true});
 status('Waiting for Save As / download…');
 await new Promise((resolve,reject)=>{
 let timer;const finish=(error)=>{clearTimeout(timer);chrome.downloads.onChanged.removeListener(change);error?reject(Error(error)):resolve()};
 const change=d=>{if(d.id!==id)return;if(d.state?.current==='complete')finish();else if(d.state?.current==='interrupted')finish('Download cancelled or interrupted: '+(d.error?.current||'unknown reason'))};
 chrome.downloads.onChanged.addListener(change);timer=setTimeout(()=>finish('Download status timed out; check Chrome Downloads.'),180000);
 chrome.downloads.search({id}).then(([d])=>{if(d?.state==='complete')finish();else if(d?.state==='interrupted')finish('Download interrupted: '+d.error)}).catch(()=>{});
 });
 status('Saved successfully. Open the HTML from Finder and test it with the network disconnected.');
 }finally{URL.revokeObjectURL(url)}
}
$('save').onclick=()=>run(async()=>{if(prepared?.canSave&&$('trust').checked){await download(prepared);prepared=null;$('report').append(document.createTextNode(' To create another independent copy, check compatibility again.'));}});
$('snapshot').onclick=()=>run(async()=>{
 if(!confirm('Save a read-only archive? Scripts and form controls will be removed; rendered text may include personal information.'))return;
 let s=source;
 if(selected.kind!=='local'&&selected.documentId){await bound();s={html:await inject(renderedSnapshot,[],{tabId:tab,documentIds:[selected.documentId]}),url:selected.url,load:(u,max)=>read(selected,u,max)}}
 if(!s)s=await acquire();
 const p=await prepare(s.html,{...s,snapshot:true});displayReport(p);await download(p);
});
buttons();

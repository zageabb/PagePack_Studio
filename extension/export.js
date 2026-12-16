import {recognise,adapt} from './adapter.js';
export const MAX_HTML=8*1024*1024;
export const safeName=t=>(t||'offline-page').normalize('NFKC').replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').trim().slice(0,110)||'offline-page';
const secretPattern=/(?:access[_-]?token|refresh[_-]?token|session[_-]?token|api[_-]?key|client[_-]?secret|csrf[_-]?token|authorization|password|x-amz-signature|signature|sig)\s*["']?\s*[:=]\s*["'][^"']{8,}/i;
export function hasSensitiveUrl(s){try{const u=new URL(s);return !!(u.username||u.password||[...u.searchParams.keys()].some(k=>/token|auth|session|key|sig|credential|code|password|secret/i.test(k)))}catch{return false}}
export function plainUrl(s){try{const u=new URL(s);return u.origin}catch{return 'Local file'}}
export function decode(r){const bytes=Uint8Array.from(atob(r.base64),c=>c.charCodeAt(0));const match=/charset\s*=\s*([^;\s]+)/i.exec(r.type);return new TextDecoder(match?match[1].replace(/["']/g,''):'utf-8',{fatal:true}).decode(bytes)}
const CSP="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' data:; img-src data:; font-src data:; media-src data:; connect-src 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'; manifest-src 'none'";
export async function prepare(html,{url='',load=null,snapshot=false}={}){
 if(html.length>MAX_HTML)throw Error('HTML exceeds 8 MB limit.');
 const doc=new DOMParser().parseFromString(html,'text/html');
 const notes=[],issues=[]; const title=doc.title||'Offline document';
 const match=recognise(doc);
 if(doc.querySelector('input[type=password]')||/^(?:sign in|log in|login|access denied|unauthorized|forbidden|error\b)/i.test(title.trim()))throw Error('Login or error page, not a workbook. Sign in normally, then use the attachment download/import fallback.');
 if(!snapshot&&doc.querySelector('iframe,frame')&&!match&&doc.body.innerText?.trim().length<500)throw Error('This looks like a wrapper. Select its embedded document or import the original attachment.');
 if(secretPattern.test(html)||[...html.matchAll(/https?:[^\s\"'<>]+/gi)].some(m=>hasSensitiveUrl(m[0].replace(/&amp;/g,'&')))||/\beyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\b/.test(html)||doc.querySelector('input[type=hidden][value]:not([value=""])'))throw Error('Possible embedded credentials or hidden account state. Export stopped; obtain a clean original.');
 if(!snapshot&&doc.querySelector('meta[http-equiv="content-security-policy" i]'))issues.push('Source contains a document CSP; preserved, may prevent script execution.');
 let base=url;const b=doc.querySelector('base[href]');if(b)try{base=new URL(b.getAttribute('href'),url).href}catch{}
 const abs=(s,from=base)=>{try{return new URL(s,from).href}catch{return ''}};
 let total=0;const cache=new Map();
 async function resource(s,from=base){
   const u=abs(s,from);if(!u||!/^https?:/.test(u)||hasSensitiveUrl(u)||!load||new URL(u).origin!==new URL(url).origin)throw Error('Unavailable or outside authorised origin');
   if(!cache.has(u)){if(cache.size>=60)throw Error('Resource count limit');cache.set(u,(async()=>{const r=await load(u,1024*1024);total+=r.size;if(total>6*1024*1024)throw Error('Total asset limit');return r})())}
   return cache.get(u);
 }
 async function dataURL(s,from){
   if(/^data:(?:image\/(?!svg)|font\/|audio\/|video\/)/i.test(s))return s;
   const r=await resource(s,from);const type=r.type.split(';')[0].toLowerCase();
   if(!/^(image\/(png|jpeg|gif|webp|avif|x-icon)|font\/[-\w]+|application\/(font-woff|vnd.ms-fontobject)|audio\/[\w-]+|video\/[\w-]+)$/.test(type))throw Error('Unsupported asset MIME');
   return 'data:'+type+';base64,'+r.base64;
 }
 // Conservative CSS token substitution; escaped/complex URLs and imports are flagged.
 async function css(s,from){
   if(/@import\b/i.test(s)){issues.push('CSS @import dependency not bundled; blocked offline.');}
   const matches=[...s.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)/gi)];
   for(const m of matches.reverse()){const v=m[1]??m[2]??m[3];if(v.startsWith('#'))continue;let out='';try{out=await dataURL(v,from);notes.push('CSS asset embedded.')}catch{issues.push('CSS asset unavailable; blocked offline.')}s=s.slice(0,m.index)+'url("'+out+'")'+s.slice(m.index+m[0].length)}
   return s;
 }
 if(snapshot){doc.querySelectorAll('script,form,input,textarea,select,[contenteditable],iframe,frame,object,embed').forEach(e=>e.remove());}
 else if(match){try{await adapt(doc,match,notes)}catch(e){issues.push(e.message)}}
 for(const e of doc.querySelectorAll('base,meta[http-equiv="refresh" i],link[rel~=preconnect],link[rel~=dns-prefetch],link[rel~=prefetch],link[rel~=preload],link[rel~=manifest]'))e.remove();
 for(const e of [...doc.querySelectorAll('link[href]')]){
   const s=e.getAttribute('href'),u=abs(s);
   if(/fonts\.(googleapis|gstatic)\.com/i.test(u)&&e.rel==='stylesheet'){notes.push('Optional Google Fonts removed; publisher/system fallbacks retained.');e.remove();continue}
   if(e.rel==='stylesheet'){try{const r=await resource(s);if(!/^text\/css/i.test(r.type))throw Error();const st=doc.createElement('style');st.textContent=await css(decode(r),u);if(/<\/style/i.test(st.textContent))throw Error();if(e.media)st.media=e.media;e.replaceWith(st);notes.push('Stylesheet embedded.')}catch{issues.push('Stylesheet unavailable; styling may be incomplete.');e.remove()}}
   else {e.remove();notes.push('Non-stylesheet resource hint/icon removed.')}
 }
 for(const e of doc.querySelectorAll('style'))e.textContent=await css(e.textContent,base);
 for(const e of doc.querySelectorAll('[style]'))e.setAttribute('style',await css(e.getAttribute('style'),base));
 for(const e of [...doc.querySelectorAll('script')]){
   if(e.type==='module'||e.type==='importmap'){issues.push('JavaScript modules/import maps are not supported.');continue}
   if(e.src||e.hasAttribute('src')){issues.push('External JavaScript is not bundled in v1.');continue}
   if(/\b(?:fetch\s*\(|XMLHttpRequest\b|WebSocket\b|EventSource\b|sendBeacon\s*\(|serviceWorker\b|import\s*\(|sessionStorage\b|document\.cookie\b|indexedDB\b)/i.test(e.textContent))issues.push('Possible runtime/server or account-state dependency; cannot verify offline.');
   if(!match&&/\blocalStorage\b/.test(e.textContent))issues.push('Unknown storage implementation: independent exports cannot be guaranteed.');
 }
 for(const e of [...doc.querySelectorAll('img[src],source[src],video[src],audio[src],video[poster],input[type=image][src]')]){
   for(const attr of ['src','poster'])if(e.hasAttribute(attr)){const s=e.getAttribute(attr);try{e.setAttribute(attr,await dataURL(s,base));notes.push('Media asset embedded.')}catch{e.removeAttribute(attr);issues.push('Media asset unavailable; removed.')}}}
 for(const e of doc.querySelectorAll('[srcset]')){e.removeAttribute('srcset');issues.push('Responsive srcset variants not bundled.')}
 for(const e of doc.querySelectorAll('iframe,frame,object,embed')){e.remove();issues.push('Embedded document/media excluded; select its document separately.')}
 if(!snapshot&&[...doc.querySelectorAll('*')].some(e=>[...e.attributes].some(a=>/^on/i.test(a.name)&&/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon)\b/.test(a.value))))issues.push('Inline event handler may require a server.');
 if(doc.querySelector('form[action]'))issues.push('Form submission is blocked offline.');
 for(const e of doc.querySelectorAll('a[href],area[href]')){
   const s=e.getAttribute('href');if(s.startsWith('#'))continue;
   const u=abs(s);if(/^https?:/.test(u)&&!hasSensitiveUrl(u)){e.setAttribute('href',u);e.setAttribute('target','_blank');e.setAttribute('rel','noopener noreferrer');e.setAttribute('title','Online reference (requires internet)');notes.push('Online reference link.')}
   else if(!/^mailto:/.test(s))e.removeAttribute('href');
   e.removeAttribute('ping');
 }
 // Do not retain signed URL attributes, even in unsupported documents.
 for(const e of doc.querySelectorAll('*'))for(const a of [...e.attributes]){if(hasSensitiveUrl(a.value)) {e.removeAttribute(a.name);issues.push('Sensitive URL removed.')}if(snapshot&&(/^on/i.test(a.name)||a.name==='srcdoc'||/^javascript:/i.test(a.value)))e.removeAttribute(a.name)}
 const c=doc.createElement('meta');c.httpEquiv='Content-Security-Policy';c.content=CSP;doc.head.prepend(c);
 const charset=doc.createElement('meta');charset.setAttribute('charset','utf-8');doc.head.prepend(charset);
 const banner=doc.createElement('div');banner.textContent=snapshot?'Offline snapshot — read only.':'Offline copy — online reference links require internet. No account sync.';
 banner.setAttribute('style','padding:8px 12px;background:#e9f1f7;color:#20334a;font:14px system-ui');banner.className='noprint';doc.body.prepend(banner);
 const result='<!doctype html>\n'+doc.documentElement.outerHTML;
 if(secretPattern.test(result))throw Error('Possible sensitive state in export.');
 return {html:result,title,notes:[...new Set(notes)],issues:[...new Set(issues)],kind:snapshot?'Snapshot':issues.length?'Unsupported / incomplete':match?'Interactive candidate — PACK adapter':'Interactive candidate — generic',canSave:!snapshot&&!issues.length};
}

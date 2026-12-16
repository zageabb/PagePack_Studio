// These functions are serialised by chrome.scripting; no closure dependencies.
export function inspectPage(){
 const safeTitle=(document.title||'Untitled').slice(0,180);
 const scripts=[...document.scripts]; const pack=scripts.some(s=>/^\s*window\.PACK\s*=/.test(s.textContent));
 const frameList=[...document.querySelectorAll('iframe,frame')].filter(f=>f.getBoundingClientRect().width>80&&f.getBoundingClientRect().height>80).map(f=>({url:f.src||'',title:(f.title||'Embedded document').slice(0,180),inline:f.hasAttribute('srcdoc')}));
 const links=[...document.querySelectorAll('a[href]')].filter(a=>a.getClientRects().length&&(/\.html?(?:$|[?#])/i.test(a.href)||/\/attachments\/[^/]+\/file(?:$|[?#])/i.test(a.href)||/\.html?$/i.test(a.getAttribute('download')||a.textContent.trim()))).slice(0,30).map(a=>({url:a.href,title:a.textContent.trim().slice(0,180)||'HTML attachment'}));
 return {url:location.href,title:safeTitle,pack,controls:document.querySelectorAll('button,input,textarea,select').length,sections:document.querySelectorAll('section,[role=tabpanel]').length,frameList,links};
}
export async function readResource(url,maxBytes){
 const target=new URL(url,location.href);
 if(target.origin!==location.origin||!/^https?:$/.test(target.protocol)) throw Error('Only authorised same-origin reads are supported.');
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),12000);
 try{
 const response=await fetch(target.href,{credentials:'same-origin',redirect:'error',signal:controller.signal});
 if(!response.ok)throw Error('HTTP '+response.status);
 if(+response.headers.get('content-length')>maxBytes)throw Error('Resource too large');
 const reader=response.body.getReader();let chunks=[],n=0;
 while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>maxBytes){await reader.cancel();throw Error('Resource too large')}chunks.push(value)}
 const bytes=new Uint8Array(n);let at=0;for(const c of chunks){bytes.set(c,at);at+=c.length}
 let binary='';for(let i=0;i<n;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return {url:response.url,type:response.headers.get('content-type')||'',base64:btoa(binary),size:n};
 }finally{clearTimeout(timer)}
}
export function renderedSnapshot(){
 const root=document.documentElement.cloneNode(true);
 root.querySelectorAll('input,textarea,select,form,[contenteditable],script,iframe,frame,object,embed').forEach(x=>x.remove());
 return '<!doctype html>'+root.outerHTML;
}

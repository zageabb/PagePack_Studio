"""Generate original synthetic examples; no private training materials included."""
import json
from pathlib import Path
here=Path(__file__).parent
pack=dict(code="PPS-DEMO",title="Workshop planning",objectives=["Choose a safe workspace","Plan the work"],topics=[dict(id=f"step{i}",nav=f"Workshop step {i}",kind="activity",title=f"Workshop step {i}",blocks=[dict(t="text",label=f"Your notes for step {i}")]) for i in range(1,7)])
engine=r"""/* iO-Sphere student pack engine: pack.js — synthetic compatibility fixture */
(function(){
const P=window.PACK;const KEY='demo:'+P.code;
let store={};try{store=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(store))}catch(e){console.warn('storage failed')}};
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const inputs=[];
const pages=[{id:'start',nav:'Start'},...P.topics,{id:'goals',nav:'Goals'},{id:'summary',nav:'Summary',kind:'summary'}];
const body=pages.map((p,n)=>{
 let content='';
 if(p.blocks){let k=p.id;inputs.push({id:k,type:'text',label:p.nav});content='<label>Notes<textarea data-k="'+k+'">'+esc(store[k]||'')+'</textarea></label><details><summary>Reveal answer</summary>Plan before starting.</details>'}
 if(p.id==='goals'){inputs.push({id:'goal',type:'rating',label:'Confidence'});content='<div class="rate" data-k="goal">'+['Not yet','Ready'].map(v=>'<button class="'+(store.goal===v?'on':'')+'">'+v+'</button>').join('')+'</div>'}
 if(p.id==='summary')content='<pre id="sum"></pre><button id="copy">Copy summary</button><button id="print">Print</button>';
 return '<section data-n="'+n+'" class="page"><h1>'+esc(p.nav)+'</h1>'+content+(n?'<button data-go="'+(n-1)+'">Previous</button>':'')+(n<pages.length-1?'<button data-go="'+(n+1)+'">Next</button>':'')+'</section>';
}).join('');
document.body.innerHTML='<nav>'+pages.map((p,n)=>'<button data-go="'+n+'">'+esc(p.nav)+'</button>').join('')+'</nav>'+body;
function summary(){document.getElementById('sum').textContent=inputs.map(i=>i.label+': '+(store[i.id]||'')).join('\n')}
function go(n){store._page=n;document.querySelectorAll('.page').forEach(p=>p.hidden=+p.dataset.n!==n);save();if(pages[n].kind==='summary')summary()}
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(+b.dataset.go));
document.querySelectorAll('textarea').forEach(t=>t.oninput=()=>{store[t.dataset.k]=t.value;save()});
document.querySelectorAll('.rate button').forEach(b=>b.onclick=()=>{store.goal=b.textContent;b.parentElement.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));save()});
document.getElementById('copy').onclick=()=>{const s=document.getElementById('sum');const r=document.createRange();r.selectNodeContents(s);getSelection().removeAllRanges();getSelection().addRange(r);try{document.execCommand('copy')}catch(e){}};
document.getElementById('print').onclick=()=>window.print();
go(0);
})();"""
html='''<!doctype html><html><head><meta charset="utf-8"><title>Synthetic workshop workbook</title><link rel="stylesheet" href="https://fonts.googleapis.com/css?family=Inter"><style>body{font-family:Inter,system-ui;margin:25px}nav{display:flex;flex-wrap:wrap;gap:5px}textarea{display:block;width:90%;height:100px}button{padding:8px;margin:3px}.on{background:lightgreen}@media print{nav,button,.noprint{display:none}}</style></head><body><script>window.PACK='''+json.dumps(pack)+''';</script><script>'''+engine+'''</script><script data-io-sphere-pack-autosave="1">parent.postMessage({type:'synthetic-demo'},location.origin)</script></body></html>'''
(here/'workbook.html').write_text(html)

const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),os=require('os'),assert=require('assert/strict');
const root=path.resolve(__dirname,'..'),ext=path.join(root,'extension'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pagepack-'));
(async()=>{
 const context=await chromium.launchPersistentContext(path.join(tmp,'profile'),{executablePath:process.env.CHROMIUM||chromium.executablePath(),headless:true,ignoreDefaultArgs:['--disable-extensions'],args:['--no-sandbox','--disable-extensions-except='+ext,'--load-extension='+ext]});
 let count=0;const ok=n=>{count++;console.log('PASS',n)};
 try{
  let worker=context.serviceWorkers()[0];if(!worker)worker=await context.waitForEvent('serviceworker');
  const id=new URL(worker.url()).host;
  const p=await context.newPage();await p.goto('chrome-extension://'+id+'/studio.html');
  const prep=async(file,opts={})=>p.evaluate(async ({html,opts})=>(await import('./export.js')).prepare(html,opts),{html:fs.readFileSync(file,'utf8'),opts});
  const fixture=n=>path.join(root,'fixtures',n);
  const one=await prep(fixture('workbook.html')); assert(one.canSave,JSON.stringify(one.issues));assert(!one.html.includes('data-io-sphere-pack-autosave'));assert(!one.html.includes('fonts.googleapis.com'));ok('PACK conversion, exact bridge removed, font removed');
  const two=await prep(fixture('workbook.html'));assert.notEqual(one.html,two.html);ok('independent export identity');
  const other=await prep(fixture('alternate.html'));assert(other.canSave);ok('generic four-section candidate');
  const bad=await prep(fixture('server-dependent.html'));assert(!bad.canSave);ok('runtime dependency blocked');
  const asset=await prep(fixture('failed-asset.html'));assert(!asset.canSave);ok('missing asset reported');
  await assert.rejects(prep(fixture('login.html')),/Login/);ok('login rejected');
  const snap=await prep(fixture('server-dependent.html'),{snapshot:true});assert(!snap.html.includes('<script'));ok('snapshot strips scripts');
  const testFile=path.join(tmp,'offline.html');fs.writeFileSync(testFile,one.html);
  const offline=await context.newPage();let requests=[];offline.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});await context.setOffline(true);
  await offline.goto('file://'+testFile);assert.equal(await offline.locator('.page').count(),9);
  for(let i=0;i<9;i++){await offline.locator('nav button').nth(i).click();assert.equal(await offline.locator('.page:visible').count(),1)}
  ok('nine sections offline');
  await offline.locator('nav button').nth(1).click();const value='Café "hello" <script> & apostrophe\'';
  await offline.locator('textarea:visible').fill(value);await offline.locator('details:visible summary').click();assert(await offline.locator('details[open]').count());
  await offline.locator('nav button').nth(7).click();await offline.getByRole('button',{name:'Ready',exact:true}).click();
  await offline.locator('nav button').nth(8).click();assert((await offline.locator('#sum').textContent()).includes(value));assert((await offline.locator('#sum').textContent()).includes('Ready'));ok('Unicode, quotes, angle brackets, reveal, rating, summary');
  await offline.reload();assert(await offline.locator('#sum').isVisible());assert((await offline.locator('#sum').textContent()).includes(value));ok('reload persists answers and section');
  await offline.locator('nav button').nth(1).click();assert.equal(await offline.locator('textarea:visible').inputValue(),value);
  const dl=offline.waitForEvent('download');await offline.getByRole('button',{name:'Export answers'}).click();const backup=await dl;const backupPath=path.join(tmp,'answers.json');await backup.saveAs(backupPath);
  const second=path.join(tmp,'second.html');fs.writeFileSync(second,two.html);await offline.goto('file://'+second);await offline.locator('nav button').nth(1).click();assert.equal(await offline.locator('textarea:visible').inputValue(),'');ok('second export starts blank');
  offline.once('dialog',d=>d.accept());await offline.locator('input[type=file]').setInputFiles(backupPath);await offline.waitForLoadState();await offline.waitForFunction(v=>document.querySelector('textarea[data-k=step1]').value===v,value);ok('backup restores same workbook');
  const invalid=path.join(tmp,'invalid.json');fs.writeFileSync(invalid,'{"schema":1,"workbook":"wrong","answers":{}}');await offline.locator('input[type=file]').setInputFiles(invalid);await offline.getByRole('status').filter({hasText:'Import failed'}).waitFor();assert.equal(await offline.locator('textarea[data-k=step1]').inputValue(),value);ok('invalid backup does not overwrite');
  assert.deepEqual(requests,[]);ok('no HTTP requests from exported fixture');
  const sample=process.env.PRIVATE_SAMPLE;if(sample){const real=await prep(sample);assert(real.canSave,JSON.stringify(real.issues));fs.writeFileSync(path.join(tmp,'private.html'),real.html);await offline.goto('file://'+path.join(tmp,'private.html'));assert.equal(await offline.locator('.rail button').count(),9);await offline.locator('.rail button').nth(2).click();await offline.locator('textarea:visible').first().fill(value);await offline.locator('.rail button').last().click();assert((await offline.locator('#sum').textContent()).includes(value));ok('supplied offline sample: rekey, nine sections, summary (private)')}
  console.log('TOTAL',count,'passed');
 }finally{await context.close();fs.rmSync(tmp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});

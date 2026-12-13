/* Headless orchestration smoke test. Uses real app scripts and a disposable
   FastAPI instance, with DOM and speech recognition test doubles. Not a UI or
   microphone accuracy test. Run against a fresh test database only. */
const assert=require('node:assert/strict'), vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const base=process.env.HB_TEST_URL;
if(!base)throw Error('Set HB_TEST_URL to a disposable test server. Never use a live ledger.');
class Node {
 constructor(){this.children=[];this.dataset={};this.value='';this.textContent='';this.classList={add(){},remove(){},toggle(){},contains(){return false}};this.hidden=false;this.checked=false;this.style={};}
 get firstElementChild(){return this.children[0]||null} get lastElementChild(){return this.children.at(-1)||null}
 append(...nodes){for(const n of nodes)n.parent=this;this.children.push(...nodes)} remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this)} replaceChildren(...nodes){this.children=nodes;this._html=''}
 set innerHTML(v){this._html=v;this.children=[];} get innerHTML(){return this._html||''}
 setAttribute(){} removeAttribute(){} addEventListener(){} querySelectorAll(){return []} querySelector(){return null} getClientRects(){return [1]} scrollIntoView(){} focus(){} closest(){return null} showModal(){this.open=true} close(){this.open=false}
}
const nodes=new Map();const get=id=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id)};
get('conversation').append(new Node());get('lang').value='en-IN';
const documentEvents=new Map();
const doc={getElementById:get,querySelector:get,querySelectorAll:()=>[],createElement:()=>new Node(),createTreeWalker:()=>({nextNode:()=>null}),body:new Node(),documentElement:new Node(),addEventListener(name,fn){documentEvents.set(name,fn);},hidden:false};
class Recognition{start(){this.onstart?.()} stop(){this.onend?.()} abort(){}}
const env=vm.createContext({console,document:doc,localStorage:{getItem:()=>null,setItem(){}},location:{pathname:'/sandbox/',search:''},history:{replaceState(){}},navigator:{},NodeFilter:{SHOW_TEXT:4},MutationObserver:class{observe(){}},URLSearchParams,Intl,Date,FormData,fetch:(u,o)=>fetch(base+u,o),setTimeout,clearTimeout,setInterval,clearInterval,queueMicrotask,innerWidth:1200});
env.crypto=require('node:crypto').webcrypto;env.AbortSignal=AbortSignal;env.window=env;env.isSecureContext=true;env.SpeechRecognition=Recognition;env.scrollTo=()=>{};
const run=s=>vm.runInContext(s,env);const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(f){for(let i=0;i<200;i++){if(f())return;await wait(10)}throw Error('Timed out waiting for voice workflow');}
const maintenancePaths=new Set(['backup','restore','evaluation','reset-sandbox']);
const request=async(p,b)=>{
 const headers={'Content-Type':'application/json'};
 if(maintenancePaths.has(p)){
   assert(process.env.HISABBOL_ADMIN_TOKEN,'Set the disposable test server maintenance token');
   headers.Authorization='Bearer '+process.env.HISABBOL_ADMIN_TOKEN;
 }
 const options=b===undefined?{headers}:{method:'POST',headers,body:JSON.stringify(b)};
 const r=await fetch(base+'/sandbox/api/'+p,options);
 assert(r.ok,await r.clone().text());
 return r.json();
};
async function main(){
 await request('reset-sandbox',{confirm:true});
 for(const f of ['voice-flow.js','app.js','smart.js','live.js','examples.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../static',f),'utf8'),env,{filename:f});
 run('render=()=>{}; muted=true;');await until(()=>run('data.customers.length>0'));
 const send=t=>run('submit('+JSON.stringify(t)+')');
 const balance=async id=>(await request('dashboard')).customers.find(p=>p.id===id).balance;
 const b0=await balance('ramesh'),s0=await balance('sita');
 await send('Ramesh ko 300 rupaye udhaar likh do');assert.equal(run('draft.amount'),30000);assert.equal(await balance('ramesh'),b0);
 await send('Haan');assert.equal(run('draft'),null);assert.equal(await balance('ramesh'),b0+30000);
 await send('Haan');assert.equal(run('clarify'),null);assert.equal(await balance('ramesh'),b0+30000);
 await send('Usne abhi 200 wapas bhi diye');assert.equal(run('draft.customer_id'),'ramesh');await send('yes');assert.equal(await balance('ramesh'),b0+10000);
 await send('Sita paid 100');assert.equal(run('draft.customer_id'),'sita');await send('yes');assert.equal(await balance('sita'),s0-10000);
 await send('Udhaar likh do');assert.equal(run('nextField(clarify)'),'customer');await send('Ramesh');assert.equal(run('nextField(clarify)'),'amount');await send('Rs. 200');assert.equal(run('draft.amount'),20000);await send('no');assert.equal(run('draft'),null);assert.equal(await balance('ramesh'),b0+10000);
 await send('Ramesh ne paise wapas diye');assert.equal(run('nextField(clarify)'),'amount');await send('Sita paid 50');assert.equal(run('draft.customer_id'),'sita');await send('cancel');
 await send('Ramesh credit 100');await send('make it 125.50');assert.equal(run('draft.amount'),12550);await send('confirm transaction');assert.equal(await balance('ramesh'),b0+22550);
 await send('Sita paid 999999 rupees');assert.equal(run('nextField(clarify)'),'amount');await send('50');assert.equal(run('draft.amount'),5000);await send('cancel');
 // Fake speech-recognition events: complete utterance from multiple final results, no text-review step.
 run("$('mic').onclick();");const rec=run('recorder');const result=(text,confidence=.95)=>Object.assign([{transcript:text,confidence}],{isFinal:true});
 rec.onresult({resultIndex:0,results:[result('Ramesh credit')]});rec.onresult({resultIndex:1,results:[result('Ramesh credit'),result('150')]});rec.onend();
 await until(()=>run('!busy&&draft!==null'));assert.equal(run('draft.amount'),15000);assert.equal(await balance('ramesh'),b0+22550);
 // Uncertain voice confirmation must stay uncommitted and show review.
 run("$('mic').onclick();");const rec2=run('recorder');rec2.onresult({resultIndex:0,results:[result('yes',.4)]});rec2.onend();assert.equal(run('draft.amount'),15000);assert.equal(await balance('ramesh'),b0+22550);
 // Clear voice confirmation on next microphone press, without requiring reset.
 run("$('mic').onclick();");const rec3=run('recorder');rec3.onresult({resultIndex:0,results:[result('yes',.95)]});rec3.onend();await until(()=>run('!busy&&!draft'));assert.equal(await balance('ramesh'),b0+37550);
 // Harmless alternative wording should not force manual review; conflicting amounts must.
 function micResult(text, alternatives=[],confidence=.95){
   run("$('mic').onclick()");const rec=run('recorder');assert(rec);
   const row=Object.assign([{transcript:text,confidence},...alternatives.map(t=>({transcript:t,confidence:.85}))],{isFinal:true});
   rec.onresult({resultIndex:0,results:[row]});return rec.onend();
 }
 await micResult('Ramesh paid 100',['Receive 100 rupees from Ramesh Sharma']);await until(()=>run('!busy&&!!draft'));assert.equal(run('draft.amount'),10000);await send('cancel');
 await micResult('Ramesh credit 300',['Ramesh credit 500']);await until(()=>run('!voiceChecking'));assert.equal(run('draft'),null);assert.equal(run('reviewingVoice'),true);
 await micResult('Ramesh credit 100');await until(()=>run('!busy&&!!draft'));run("$('handsfree').checked=true");await micResult('yes');assert.equal(run('reviewingVoice'),true);assert.equal(run('draft.amount'),10000);await micResult('confirm transaction');await until(()=>run('!busy&&!draft'));run('endSession()');
 // 20 independent consecutive entries without clearing conversation state.
 for(let i=0;i<20;i++){
   const id=i%2?'sita':'ramesh',name=i%2?'Sita':'Ramesh',before=await balance(id),amount=10+i;
   await send(`${name} credit ${amount}`);assert.equal(run('draft.customer_id'),id);assert.equal(await balance(id),before);
   await send('yes');assert.equal(await balance(id),before+amount*100);await send('yes');assert.equal(await balance(id),before+amount*100);
 }
 // All 12 published examples execute through the frontend orchestration and real backend.
 await request('reset-sandbox',{confirm:true});await run('refresh()');
 for(let i=0;i<12;i++){
   await run(`runLibrary(${i})`);await until(()=>run('!busy'));
   if([0,1,2,3].includes(i)){assert.equal(run('draft.amount'),[30000,50000,25000,20000][i]);await send('cancel');}
   else if(i===4){assert.equal(run('selected'),'ramesh');assert.equal(run('draft'),null);}
   else if(i===5){assert.equal(run('draft'),null);assert.equal(run('clarify'),null);}
   else if(i===6){assert.equal(run('page'),'customers');}
   else if(i===7){assert.equal(run('nextField(clarify)'),'customer');await send('Ramesh');assert.equal(run('nextField(clarify)'),'amount');await send('350');assert.equal(run('draft.amount'),35000);await send('Haan');}
   else if(i===8){assert.equal(run('nextField(clarify)'),'customer');assert.equal(run('clarify.candidates.length'),2);await send('Amit Patel');assert.equal(run('draft.customer_id'),'amitp');await send('cancel');}
   else if(i===9){assert.equal(run('onboardingName'),'Rahul Verma');assert(run("$('action').innerHTML.includes('Rahul Verma')"));run("$('onboardName').value=onboardingName");await send('yes');assert(run('data.customers.some(p=>p.name==="Rahul Verma")'));}
   else if(i===10){assert.equal(run('page'),'promises');assert.equal(run("$('promiseWho').value"),'ramesh');assert.equal(run("$('promiseAmount').value"),500);assert.match(run("$('promiseDue').value"),/^\d{4}-\d{2}-\d{2}$/);}
   else if(i===11){assert(run('lastClosing&&lastClosing.date'));}
 }
 // Compare committed records, exact customer balance and server-side pending drafts.
 async function ledger(id) {
   const [backup, dashboard, evaluation] = await Promise.all([
     request('backup'), request('dashboard'), request('evaluation')
   ]);
   return [backup.tables.hb_entries.length, backup.tables.hb_receipts.length,
           dashboard.customers.find(p => p.id === id).balance, evaluation.pending_drafts];
 }
 const fiction = (await request('customers', {name:'Fiction Audit'})).id;
 await run('refresh()');
 const failures = [];
 for (const [command, reply, alt] of [
   ['Ramesh credit 5','confirm payment'],
   ['Ramesh paid 5','confirm credit'],
   ['Ramesh credit 5','confirm credit','confirm payment']
 ]) {
   await send(command);
   const original = run('draft.id');
   const before = await ledger('ramesh');
   if (alt) { await micResult(reply,[alt]); await until(()=>run('!busy&&!voiceChecking')); }
   else await send(reply);
   try {
     assert.deepEqual(await ledger('ramesh'),before);
     assert.equal(run('draft?.id'),original);
     assert.match(run("$('conversation').lastElementChild.textContent"),/type|kind|conflict/i);
   } catch (error) { failures.push(command+' / '+reply+': '+error.message); }
   await send('cancel');
 }
 for (const [command, exact, field] of [
   ['Fiction Audit paid 3 kg', 'Fiction Audit paid 3 kg','amount'],
   ['Credit 2 dozen','Credit 2 dozen','customer'],
   ['Paid 500 yesterday','Ramesh paid 500 yesterday','date']
 ]) {
   const before = await ledger(fiction);
   const parsed = await request('interpret',{text:command});
   await send(exact);
   try {
     assert.deepEqual(await ledger(fiction),before);
     assert.equal(run('draft'),null);
     assert.equal(parsed.status,'clarify');
     if (field==='date') assert.equal(parsed.reason,'date');
     else assert.equal(parsed.amount,null);
     assert.equal(run('clarify && nextField(clarify)'),field);
   } catch (error) { failures.push(command+': '+error.message); }
   await send('cancel');
 }
 assert.deepEqual(failures,[]);
 const accountBefore = await ledger('ramesh');
 await send('Ramesh paid 500 yesterday');
 await send('yes');
 assert.equal(run('nextField(clarify)'),'date');
 assert.deepEqual(await ledger('ramesh'),accountBefore);
 await send('record today');
 assert.equal(run('draft.amount'),50000);
 assert.equal(run('draft.kind'),'repayment');
 assert.deepEqual(await ledger('ramesh'),[...accountBefore.slice(0,3),accountBefore[3]+1]);
 await send('do not confirm payment');
 assert.equal(run('draft.amount'),50000);
 await send('confirm payment');
 await send('confirm payment');
 assert.deepEqual(await ledger('ramesh'),[accountBefore[0]+1,accountBefore[1]+1,accountBefore[2]-50000,accountBefore[3]]);
 await send('Ramesh bought 2 kg rice for 150 rupees on credit');
 assert.equal(run('draft.amount'),15000);
 await send('make it 3 kg');
 assert.equal(run('nextField(clarify)'),'amount');
 await send('125.50');
 assert.equal(run('draft.amount'),12550);
 const reviewed = await ledger('ramesh');
 await send('confirm credit');
 assert.deepEqual(await ledger('ramesh'),[reviewed[0]+1,reviewed[1]+1,reviewed[2]+12550,reviewed[3]-1]);
 await send('Ramesh credit 10');
 await send('make it 50 yesterday');
 assert.equal(run('nextField(clarify)'),'date');
 await send('record today');
 assert.equal(run('draft.amount'),5000);
 await send('cancel');
 await send('Ramesh credit 10');
 const staleRevision=run('draft.review_revision');
 const other=await request('drafts',{customer_id:'ramesh',kind:'credit',amount:100,operation_id:env.crypto.randomUUID()});
 await request('drafts/'+other.id+'/confirm',{confirm:true,reviewed_kind:other.kind,review_revision:other.review_revision});
 const changed=await ledger('ramesh');
 await send('confirm credit');
 assert.notEqual(run('draft.review_revision'),staleRevision);
 assert.deepEqual(await ledger('ramesh'),changed);
 run("$('mic').onclick()");
 run("recorder.onerror({error:'not-allowed'})");
 assert.deepEqual(await ledger('ramesh'),changed);
 await send('confirm credit');
 assert.deepEqual(await ledger('ramesh'),[changed[0]+1,changed[1]+1,changed[2]+1000,changed[3]-1]);
 await send('Ramesh credit 25');
 const held=await ledger('ramesh'), heldId=run('draft.id');
 run("voiceTimeouts.recognition=20; $('handsfree').checked=true; $('mic').onclick()");
 const expired=run('recorder');
 await until(()=>run('!recorder'));
 expired.onresult({results:[result('confirm credit')]});
 await expired.onend();
 assert.equal(run("$('handsfree').checked"),false);
 assert.equal(run('draft.id'),heldId);
 run("voiceTimeouts.recognition=15000; $('mic').onclick(); recorder.onerror({error:'aborted'})");
 assert.equal(run('recorder'),null);
 await micResult('confirm credit',[],0);
 assert.equal(run('reviewingVoice'),true);
 await micResult('confirm credit',['confirm transaction']);
 assert.equal(run('reviewingVoice'),true);
 run("$('handsfree').checked=true; $('mic').onclick()");
 doc.hidden=true;
 documentEvents.get('visibilitychange')();
 doc.hidden=false;
 assert.equal(run('recorder'),null);
 assert.equal(run("$('handsfree').checked"),false);
 let utterance;
 env.SpeechSynthesisUtterance=class{};
 env.speechSynthesis={getVoices:()=>[],cancel(){},speak(value){utterance=value;}};
 run("muted=false; voiceTimeouts.playback=20; $('handsfree').checked=true; say('Test response')");
 await until(()=>run("!$('handsfree').checked"));
 utterance.onend();
 assert.equal(run('recorder'),null);
 run("muted=true; $('handsfree').checked=true; $('mic').onclick()");
 await send('make it 30');
 assert.equal(run('draft.amount'),3000);
 assert.deepEqual(await ledger('ramesh'),held);
 run("$('handsfree').checked=true; $('mic').onclick()");
 await send('cancel');
 assert.equal(run('recorder'),null);
 assert.equal(run("$('handsfree').checked"),false);
 run("remember('ramesh'); contextTime=Date.now()-301000");
 await send('Usne abhi 200 wapas bhi diye');
 assert.equal(run('draft'),null);
 assert.equal(run('nextField(clarify)'),'customer');
 await send('cancel');
 assert.deepEqual(await ledger('ramesh'),[...held.slice(0,3),held[3]-1]);
 const realFetch=env.fetch;
 try {
   let comparisonAborted=false;
   run('voiceTimeouts.comparison=20');
   env.fetch=(path,options)=>path.endsWith('/voice/compare') ?
     new Promise((_,reject)=>{
       const watchdog=setTimeout(()=>reject(Error('Comparison abort callback did not arrive')),1000);
       options.signal.addEventListener('abort',()=>{
         comparisonAborted=true;
         clearTimeout(watchdog);
         reject(options.signal.reason);
       },{once:true});
     }) :
     realFetch(path,options);
   await micResult('Ramesh credit 40',['Sita credit 40']);
   assert.equal(comparisonAborted,true);
   assert.equal(run('voiceChecking'),false);
   assert.equal(run("$('text').value"),'Ramesh credit 40');
   assert.deepEqual(await ledger('ramesh'),[...held.slice(0,3),held[3]-1]);
   const operationIds=[];
   env.fetch=async(path,options)=>{
     if(path.endsWith('/drafts')){
       operationIds.push(JSON.parse(options.body).operation_id);
       if(operationIds.length<=3){
         if(operationIds.length===1)await realFetch(path,options);
         throw new TypeError('Simulated connection interruption');
       }
     }
     return realFetch(path,options);
   };
   await send('Ramesh credit 40');
   assert.equal(run('draft'),null);
   await send('Ramesh credit 40');
   assert.equal(new Set(operationIds).size,1);
   assert.deepEqual(await ledger('ramesh'),[...held.slice(0,3),held[3]]);
   await send('cancel');
 } finally {env.fetch=realFetch;}
 const beforeNatural=await ledger('ramesh');
 await send('Ramesh ne 500 nahi diye');
 await send('Ramesh ne 500 nahi, 300 diye');
 await send('Ramesh ko 500 aur Sita ko 200 udhaar do');
 assert.equal(run('draft'),null);
 assert.match(run("$('conversation').lastElementChild.textContent"),/each transaction separately/);
 assert.deepEqual(await ledger('ramesh'),beforeNatural);
 await send('Ramesh credit 500');
 const originalAmountDraft=run('draft.id');
 const originalRevision=run('draft.review_revision');
 await send('Amount 400 nahi, 300 hai');
 assert.equal(run('draft.id'),originalAmountDraft);
 await send('Amount 500 nahi, 300 hai');
 assert.equal(run('draft.amount'),30000);
 assert.notEqual(run('draft.id'),originalAmountDraft);
 const superseded=await fetch(base+'/sandbox/api/drafts/'+originalAmountDraft+'/confirm',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({confirm:true,reviewed_kind:'credit',review_revision:originalRevision})});
 assert.equal(superseded.status,409);
 await send('Nahi, 450 kar do');
 assert.equal(run('draft.amount'),45000);
 const revised=run('draft.id');
 await send('Nahi, Ramesh nahi, Sita ko.');
 await send('Customer change karo');
 assert.equal(run('draft.id'),revised);
 assert.match(run("$('conversation').lastElementChild.textContent"),/cancel this review/);
 assert.deepEqual(await ledger('ramesh'),[...beforeNatural.slice(0,3),beforeNatural[3]+1]);
 await send('cancel');
 const sitaBeforeSwitch=await balance('sita');
 await send('Sita credit 45');
 assert.equal(run('draft.customer_id'),'sita');
 await send('confirm credit');
 await send('He returned another 10 rupees');
 assert.equal(run('draft.customer_id'),'sita');
 assert.equal(run('draft.amount'),1000);
 await send('cancel');
 assert.equal(await balance('sita'),sitaBeforeSwitch+4500);
 assert.deepEqual(await ledger('ramesh'),[beforeNatural[0]+1,beforeNatural[1]+1,beforeNatural[2],beforeNatural[3]]);
 console.log('PASS Phase 3B natural correction, cancellation, customer switching and unsafe transcript checks.');
 const beforeDictation=await ledger('ramesh');
 const formSubmit=()=>run("$('command').onsubmit({preventDefault(){}})");
 run("$('typeDictate').onclick(); $('text').value='RAMESH\\n CREDIT ₹25.'; $('text').oninput()");
 run("$('mic').onclick()");
 assert.equal(run('recorder'),null);
 assert.equal(run("$('text').value"),'RAMESH\n CREDIT ₹25.');
 assert.deepEqual(await ledger('ramesh'),beforeDictation);
 run("$('text').value='  RAMESH\\n CREDIT ₹35.  '; $('text').oninput()");
 await Promise.all([formSubmit(),formSubmit()]);
 assert.equal(run('draft.amount'),3500);
 const dictatedDraft=run('draft.id');
 run("$('mic').onclick(); $('typeDictate').onclick()");
 assert.equal(run('recorder'),null);
 assert.equal(run('draft.id'),dictatedDraft);
 run("$('text').value='Confirm credit.'; $('text').oninput()");
 await formSubmit();
 assert.equal(run('draft.id'),dictatedDraft);
 assert.deepEqual(await ledger('ramesh'),[...beforeDictation.slice(0,3),beforeDictation[3]+1]);
 const confirmButton=run("$('confirm').onclick");
 await Promise.all([confirmButton(),confirmButton()]);
 assert.deepEqual(await ledger('ramesh'),[beforeDictation[0]+1,beforeDictation[1]+1,beforeDictation[2]+3500,beforeDictation[3]]);
 console.log('PASS external text editing, input switching, explicit review and duplicate submission safeguards.');
 await send('Kal kya mangwana chahiye?');
 await send('Kitne paise lagenge?');
 assert.ok(run("$('businessBriefing').innerHTML").includes('Estimated restock total'));
 await send('Ramesh credit 70');
 const beforeBriefing=await ledger('ramesh');
 const reviewId=run('draft.id'), reviewRevision=run('draft.review_revision');
 const reviewMarkup=run("$('action').innerHTML");
 const totals=await request('briefing');
 run('voiceTimeouts.comparison=5000');
 const commands=[
   ['Aaj mere dukaan ka haal batao','Credit recorded today'],
   ['Aaj kya kya becha?','No itemized sales recorded today'],
   ['Sabse zyada kya bika?','No itemized sales recorded today'],
   ['Kitna stock bacha hai?','Oil bottle'],
   ['Kya kya khatam hone wala hai?','Oil bottle'],
   ['Kal kya mangwana chahiye?','Estimated restock total'],
   ['Aaj dukaan ki kya situation hai?','Overdue open promises'],
   ['Aaj mujhe kya karna chahiye?','Overdue open promises'],
   ['Aaj ka business summary batao','Repayments recorded today'],
   ['How is my business doing today?','Total outstanding credit'],
   ["Give me today’s business summary.",'Open promises due today'],
   ['आज का हिसाब बताओ।','Customers with a balance'],
   ['आजचा हिशोब सांग.','Follow-up: credit older than 30 days'],
   ['How much credit did I give today?','Credit recorded today'],
   ['How much repayment did I collect today?','Repayments recorded today'],
   ['Who has the highest outstanding balance?','Highest outstanding balance'],
   ['Which payment promises are due today?','Open promises due today'],
   ['What is my total outstanding balance?','Total outstanding credit'],
   ['Which customers should I follow up with?','Follow-up: credit older than 30 days']
 ];
 for(const [command,label] of commands){
   await send(command);
   assert.ok(run("$('businessBriefing').innerHTML").includes(label),command);
   assert.equal(run('draft.id'),reviewId);
   assert.equal(run('draft.review_revision'),reviewRevision);
   assert.equal(run("$('action').innerHTML"),reviewMarkup);
 }
 run("$('lang').value='hi-IN'");
 await send('आज का हिसाब बताओ।');
 assert.ok(run("$('businessBriefing').innerHTML").includes('आज दर्ज भुगतान'));
 await send('आज क्या क्या बेचा?');
 assert.ok(run("$('businessBriefing').innerHTML").includes('उत्पादवार बिक्री दर्ज नहीं हुई'));
 run("$('lang').value='mr-IN'");
 await send('आजचा हिशोब सांग.');
 assert.ok(run("$('businessBriefing').innerHTML").includes('एकूण थकीत उधारी'));
 await send('उद्या कोणता माल मागवू?');
 assert.ok(run("$('businessBriefing').innerHTML").includes('अंदाजित एकूण खरेदी'));
 run("$('lang').value='en-IN'; muted=false; voiceTimeouts.playback=2000; voiceTimeouts.comparison=5000; $('handsfree').checked=true");
 env.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
 await micResult("Give me today's business summary.");
 await until(()=>run('!busy'));
 const shown=run("$('businessBriefing').innerHTML");
 const spoken=run("$('conversation').lastElementChild.textContent");
 for(const amount of [totals.credit,totals.collected,totals.outstanding]){
   const formatted=run('money('+amount+')');
   assert.ok(shown.includes(formatted));
   assert.ok(spoken.includes(formatted));
 }
 assert.equal(utterance.text,run('spokenText('+JSON.stringify(spoken)+')'));
 run("$('stopBriefing').onclick()");
 utterance.onend();
 assert.equal(run('recorder'),null);
 assert.equal(run("$('handsfree').checked"),false);
 assert.deepEqual(await ledger('ramesh'),beforeBriefing);
 run('muted=true');
 await send('close the day');
 assert.equal(run('draft.id'),reviewId);
 assert.equal(run("$('action').innerHTML"),reviewMarkup);
 assert.deepEqual(await ledger('ramesh'),beforeBriefing);
 await send('What should I restock with a budget of 500 rupees?');
 assert.match(run("$('businessBriefing').innerHTML"),/HisabPlan.*Oil bottle/s);
 assert.match(run("$('businessBriefing').innerHTML"),/₹24/);
 await send('HisabRecover');
 assert.match(run("$('businessBriefing').innerHTML"),/Outstanding credit is not cash/);
 await send('Agar Ramesh 500 rupaye de toh?');
 assert.match(run("$('businessBriefing').innerHTML"),/HisabWhatIf.*Outstanding if payment arrives/s);
 await send('What if I sell five more biscuit packets?');
 assert.match(run("$('businessBriefing').innerHTML"),/Stock after simulated sale.*19/s);
 assert.deepEqual(await ledger('ramesh'),beforeBriefing);
 assert.equal(run('draft.id'),reviewId);
 assert.equal(run('draft.review_revision'),reviewRevision);
 assert.equal(run("$('action').innerHTML"),reviewMarkup);
 await send('Biscuit ke 17 packet hain, stock check karo.');
 assert.match(run("$('businessBriefing').innerHTML"),/HisabProof.*Difference/s);
 await send('Correct count to 24');
 assert.match(run("$('businessBriefing').innerHTML"),/Matching products.*1/s);
 await send("Explain Ramesh's outstanding balance.");
 assert.match(run("$('businessBriefing').innerHTML"),/Recorded opening balance.*₹1,250/s);
 assert.deepEqual(await ledger('ramesh'),beforeBriefing);
 assert.equal(run('draft.id'),reviewId);
 assert.equal(run('draft.review_revision'),reviewRevision);
 assert.equal(run("$('action').innerHTML"),reviewMarkup);
 console.log('PASS HisabProof count, correction, recorded balance and pending-review preservation.');
 console.log('PASS HisabPlan, HisabRecover and read-only simulations with pending review.');
 await send('cancel');
 console.log('PASS 12 business query transcripts, localized briefing, consistent visual/spoken amounts and read-only pending review.');
 const beforeRelease=await ledger('ramesh');
 await send('Ramesh credit 41');
 const originalDraftId=run('draft.id');
 const retries=[];
 let replacementId;
 try {
   env.fetch=async(path,options)=>{
     if(path.endsWith('/correct')){
       retries.push(JSON.parse(options.body).operation_id);
       if(retries.length===1){
         const response=await realFetch(path,options);
         assert.equal(response.status,200);
         replacementId=(await response.json()).id;
       }
       if(retries.length<=3)throw new TypeError('Simulated lost correction response');
     }
     return realFetch(path,options);
   };
   await send('make it 42');
   assert.equal(run('draft.id'),originalDraftId);
   await send('make it 42');
   assert.equal(new Set(retries).size,1);
   assert.equal(run('draft.id'),replacementId);
   assert.equal(run('draft.amount'),4200);
   assert.deepEqual(await ledger('ramesh'),[...beforeRelease.slice(0,3),beforeRelease[3]+1]);
 } finally {env.fetch=realFetch;}
 await send('confirm credit');
 const originalReceipt=await request('receipts/'+replacementId);
 await send("Give me today's business summary.");
 await send('He returned another 10 rupees');
 assert.equal(run('draft.customer_id'),'ramesh');
 assert.equal(run('draft.amount'),1000);
 await send('cancel');
 await run('beginReverse('+JSON.stringify(replacementId)+')');
 const reversalId=run('draft.id');
 await send('confirm payment');
 const reversalReceipt=await request('receipts/'+reversalId);
 const retained=await request('receipts/'+replacementId);
 assert.equal(reversalReceipt.reversal_of,replacementId);
 assert.equal(reversalReceipt.after,originalReceipt.before);
 assert.equal(retained.reversed,true);
 assert.deepEqual([retained.before,retained.after],[originalReceipt.before,originalReceipt.after]);
 assert.deepEqual(await ledger('ramesh'),[beforeRelease[0]+2,beforeRelease[1]+2,beforeRelease[2],beforeRelease[3]]);
 console.log('PASS release integration: correction retry, read-only context, cancellation, reversal and retained receipt.');
 const beforeCore=await ledger('ramesh');
 for(const command of ['I paid Ramesh Sharma ₹70','Ramesh paid USD 50',
                       'रमेशला ९० रुपये उधारी देऊ नका','Sita ko 100 dollars credit']){
   await send(command);
   assert.equal(run('draft'),null,command);
   assert.deepEqual(await ledger('ramesh'),beforeCore);
   await send('cancel');
 }
 await send('Ramesh credit 25');
 const coreDraft=run('draft.id');
 await send('make it USD 90');
 assert.equal(run('draft.id'),coreDraft);
 assert.equal(run('draft.amount'),2500);
 await send('Nahi, INR35 kar do');
 assert.equal(run('draft.amount'),3500);
 await send('cancel');
 assert.deepEqual(await ledger('ramesh'),beforeCore);
 console.log('PASS HisabCore conversation blocked misleading proposals and rejected a foreign-currency correction without posting.');
 const p2Before=await ledger('sita');
 await send('Ramesh Sharma balance');
 await send('Who owes me the most?');
 assert.match(run("$('businessBriefing').innerHTML"),/Highest outstanding balance/);
 await send('Add another 64 rupees to his tab');
 assert.equal(run('draft.customer_id'),'ramesh');
 assert.equal(run('draft.amount'),6400);
 await send('राहू द्या');
 assert.equal(run('draft'),null);
 await send('Give him 20 rupees on credit');
 assert.equal(run('draft'),null);
 assert.equal(run('nextField(clarify)'),'customer');
 await send('Cancel that');
 await send('Sita Patil balance');
 await send('How much does this customer owe?');
 assert.equal(run('context'),'sita');
 await send('She just paid another 39 rupees');
 assert.equal(run('draft.customer_id'),'sita');
 assert.equal(run('draft.amount'),3900);
 const p2Original=run('draft.id');
 await send('Change it to 2k or 3k');
 assert.equal(run('draft.id'),p2Original);
 await send('Nahi, INR25 kar do');
 assert.equal(run('draft.amount'),2500);
 const p2Revised=run('draft.id');
 assert.notEqual(p2Revised,p2Original);
 assert.deepEqual((await ledger('sita')).slice(0,3),p2Before.slice(0,3));
 await send('confirm payment');
 await send('confirm payment');
 const p2After=await ledger('sita');
 assert.deepEqual(p2After,[p2Before[0]+1,p2Before[1]+1,p2Before[2]-2500,p2Before[3]]);
 assert.equal((await request('receipts/'+p2Revised)).customer_id,'sita');
 await send('Amit repaid 37 rupees');
 assert.equal(run('draft'),null);
 assert.equal(run('clarify.candidates.length'),2);
 assert.equal(run('context'),null);
 await send('discard this draft');
 assert.deepEqual(await ledger('sita'),p2After);
 console.log('PASS Phase 2 context switch, ambiguous identity, read-only report, correction, cancellation and single explicit receipt.');
 const beforeMicDiagnostics=await ledger('ramesh');
 await send('Ramesh credit 9');
 const diagnosticDraft=run('draft.id');
 env.isSecureContext=false;
 run("$('mic').onclick()");
 assert.match(run("$('voicePreview').textContent"),/trusted HTTPS/);
 env.isSecureContext=true;
 env.SpeechRecognition=undefined;
 run("$('mic').onclick()");
 assert.match(run("$('voicePreview').textContent"),/unavailable in this browser/);
 env.SpeechRecognition=Recognition;
 for(const [code,message] of [['not-allowed',/site’s browser settings/],['audio-capture',/No usable microphone/],
     ['network',/speech service could not connect/],['aborted',/Listening was interrupted/]]){
   run("$('mic').onclick(); recorder.onerror({error:"+JSON.stringify(code)+"})");
   assert.match(run("$('voicePreview').textContent"),message);
   assert.equal(run('recorder'),null);
   assert.equal(run('draft.id'),diagnosticDraft);
 }
 await send('cancel');
 assert.deepEqual(await ledger('ramesh'),beforeMicDiagnostics);
 console.log('PASS six microphone diagnostics preserved the pending draft and ledger.');
 const originalSpeech=env.speechSynthesis;
 env.speechSynthesis={...originalSpeech,speaking:true,cancel(){setTimeout(()=>{this.speaking=false;},100);}};
 run("$('mic').onclick()");
 assert.equal(run('recorder'),null);
 await until(()=>!!run('recorder'));
 const stoppedRecognition=run('recorder');
 run("$('mic').onclick()");
 stoppedRecognition.onresult({results:[result('Ramesh credit 999')]});
 await stoppedRecognition.onend();
 assert.equal(run('recorder'),null);
 assert.equal(run('draft'),null);
 env.speechSynthesis=originalSpeech;
 console.log('PASS mic waits for playback cancellation and ignores late results after stop.');
 await micResult('Ramesh ko 5 biscuit packet udhaar diye',['Ramesh ko five biscuit packets udhaar diye']);
 await until(()=>run('!busy&&!!draft?.sale'));
 assert.match(run("$('action').innerHTML"),/Projected remaining stock/);
 assert.equal((await request('briefing')).itemized_total,0);
 await send('cancel');
 assert.equal((await request('briefing')).itemized_total,0);
 await micResult('Ramesh ko 5 biscuit packet udhaar diye');
 await until(()=>run('!busy&&!!draft?.sale'));
 assert.equal(run('draft.sale.projected_stock'),19);
 await run("$('confirm').onclick()");
 await until(()=>run('!busy&&!draft'));
 await send('Aaj kya becha?');
 assert.match(run("$('businessBriefing').innerHTML"),/Biscuit packet/);
 assert.equal((await request('briefing')).itemized_total,7500);
 console.log('PASS itemized voice sale, cancellation, combined review and HisabPulse reporting.');
 console.log('PASS simulated lifecycle recovery, typed fallback, expired context and ledger/receipt invariants.');
 console.log('PASS: fresh approval after stale review, 6 HisabGuard cases, original conversation regression, 3 alternative/continuous speech cases, 20 consecutive workflows, all 12 library examples.');
}
let completed=false;
process.on('beforeExit',()=>{if(!completed&&!process.exitCode){console.error('Voice harness exited before completion');process.exitCode=1;}});
main().then(()=>{completed=true;}).catch(e=>{console.error(e);process.exitCode=1});

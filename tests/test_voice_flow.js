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
 setAttribute(){} addEventListener(){} querySelectorAll(){return []} querySelector(){return null} getClientRects(){return [1]} scrollIntoView(){} focus(){} closest(){return null} showModal(){this.open=true} close(){this.open=false}
}
const nodes=new Map();const get=id=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id)};
get('conversation').append(new Node());get('lang').value='en-IN';
const doc={getElementById:get,querySelector:get,querySelectorAll:()=>[],createElement:()=>new Node(),createTreeWalker:()=>({nextNode:()=>null}),body:new Node(),documentElement:new Node(),addEventListener(){},hidden:false};
class Recognition{start(){this.onstart?.()} stop(){this.onend?.()} abort(){}}
const env=vm.createContext({console,document:doc,localStorage:{getItem:()=>null,setItem(){}},location:{pathname:'/sandbox/',search:''},history:{replaceState(){}},navigator:{},NodeFilter:{SHOW_TEXT:4},MutationObserver:class{observe(){}},URLSearchParams,Intl,Date,FormData,fetch:(u,o)=>fetch(base+u,o),setTimeout,clearTimeout,setInterval,clearInterval,queueMicrotask,innerWidth:1200});
env.window=env;env.isSecureContext=true;env.SpeechRecognition=Recognition;env.scrollTo=()=>{};
const run=s=>vm.runInContext(s,env);const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(f){for(let i=0;i<200;i++){if(f())return;await wait(10)}throw Error('Timed out waiting for voice workflow');}
const request=async(p,b)=>{const r=await fetch(base+'/sandbox/api/'+p,b===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});assert(r.ok,await r.clone().text());return r.json();};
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
 console.log('PASS: original conversation regression, 3 alternative/continuous speech cases, 20 consecutive workflows, all 12 library examples.');
}
main().catch(e=>{console.error(e);process.exitCode=1});

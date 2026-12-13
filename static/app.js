const $ = id => document.getElementById(id), money = n => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(n / 100), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let context = null, contextTime = 0;
let speechSequence = 0, listenTimer = null;
let recognitionTimer, playbackTimer;
const voiceTimeouts = {recognition:15000, comparison:5000, playback:20000};
let reviewingVoice = false, voiceChecking = false;
let nativeTranscript = null, sendingCommand = false;
let data = { customers: [], history: [] }, page = 'home', draft = null, clarify = null, busy = false, recording = false, recorder, muted = false, selected = null;
async function api(path, body, signal) {
    const opts = body === undefined ? {} : {method:'POST',headers:body instanceof FormData?{}:{'Content-Type':'application/json'},body:body instanceof FormData?body:JSON.stringify(body)};
    let r;
    opts.signal = signal;
    for(let attempt=0;;attempt++){
        try { r=await fetch((location.pathname.startsWith('/sandbox/')?'/sandbox/api/':'/api/')+path,opts); }
        catch(error) { if(body?.operation_id&&attempt<2)continue;throw Object.assign(error,{connectionInterrupted:true}); }
        break;
    }
    const result=await r.json();
    if(!r.ok){
        const detail=result.detail;
        throw Object.assign(Error(typeof detail==='string'?detail:detail?.message||'Check your input and try again.'),{status:r.status,detail});
    }
    return result;
}
const operationId=()=>crypto.randomUUID();
let interruptedDraftAction;
async function draftAction(path, terms) {
    const key=JSON.stringify([path,terms]);
    const id=interruptedDraftAction?.key===key ? interruptedDraftAction.id : operationId();
    try {
        const result=await api(path,{...terms,operation_id:id});
        interruptedDraftAction=null;
        return result;
    } catch(error) {
        interruptedDraftAction=error.connectionInterrupted ? {key,id} : null;
        throw error;
    }
}
const locale = () => $('lang').value;
function phrase(en, hi, mr) { return locale() === 'en-IN' ? en : locale() === 'mr-IN' ? mr : hi; }
function state(s) { $('voiceState').textContent = s; document.querySelector('.assistant').dataset.state=s.startsWith('Speaking')?'speaking':s.startsWith('Listening')?'listening':s.includes('Understanding')||s.includes('Transcribing')?'processing':'idle'; }
function remember(id) {context=id;contextTime=Date.now();let p=data.customers.find(x=>x.id===id);$('contextTag').hidden=!p;$('contextTag').textContent=p?'Conversation context: '+p.name:'';}
function activeContext(){if(Date.now()-contextTime>300000) remember(null);return context;}
function revealAssistant(){document.querySelector('.assistant').scrollIntoView({behavior:'smooth',block:'nearest'});}
function bubble(s, user = false) { let div = document.createElement('div'); div.className = 'bubble' + (user ? ' user' : ''); div.textContent = s; $('conversation').append(div); $('conversation').scrollTop = $('conversation').scrollHeight; }
function stopSpeech() {
    speechSequence++;
    clearTimeout(playbackTimer);
    voiceChecking=false;
    window.speechSynthesis?.cancel();
    clearTimeout(listenTimer);
}
function releaseRecognition() {
    clearTimeout(recognitionTimer);
    const current=recorder;
    recorder=null;
    if(current){try{current.abort();}catch(_){} micUI(false);}
}
function voiceRecovery(stateText,message,focusText=true) {
    endSession();
    state(stateText);
    $('voicePreview').hidden=false;
    $('voicePreview').textContent=message;
    if(focusText)$('text').focus();
}
function spokenText(text) {
    const lang=locale();
    return text.replace(/₹([0-9,]+(?:\.[0-9]{1,2})?)/g, (_, n) => n.replaceAll(',', '') + (lang === 'en-IN' ? ' rupees' : lang === 'mr-IN' ? ' रुपये' : ' रुपये'));
}
function restingVoiceState(){return draft?'Awaiting confirmation':clarify?'Clarification needed':'Ready to listen';}
function browserSpeak(text, sequence) {
    if (sequence !== speechSequence || muted) return;
    if (!('speechSynthesis' in window)) { state('Read response · voice unavailable'); scheduleListen(sequence); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang=locale(); u.rate=.97; u.pitch=1;
    const voices=speechSynthesis.getVoices();
    const rank=v=> (v.lang.toLowerCase()===u.lang.toLowerCase()?100:v.lang.split('-')[0]===u.lang.split('-')[0]?50:0) + (/natural|neural|premium|enhanced|google/i.test(v.name)?10:0);
    const voice=voices.filter(v=>v.lang.split('-')[0]===u.lang.split('-')[0]).sort((a,b)=>rank(b)-rank(a))[0];
    if (voice) u.voice=voice;
    let finished=false;
    const finish=(ok)=>{
        if(finished||sequence!==speechSequence)return;
        finished=true;
        clearTimeout(playbackTimer);
        if(!ok)return voiceRecovery('Voice unavailable · read response',phrase('Playback stopped. Retry the mic or type.','आवाज़ रुक गई। फिर बोलें या लिखें।','आवाज थांबला. पुन्हा बोला किंवा लिहा.'),false);
        state(restingVoiceState());
        scheduleListen(sequence);
    };
    u.onend=()=>finish(true);
    u.onerror=()=>finish(false);
    playbackTimer=setTimeout(()=>finish(false),voiceTimeouts.playback);
    try{speechSynthesis.speak(u);}catch(_){finish(false);}
}
window.speechSynthesis?.getVoices();
async function say(s) {
    releaseRecognition();
    bubble(s); stopSpeech();
    if (muted) {state(restingVoiceState());scheduleListen(speechSequence);return;}
    const sequence=speechSequence, text=spokenText(s);
    state('Speaking…');
    browserSpeak(text,sequence);
}
async function refresh() { data = await api('dashboard'); render(); }
function tx(t) { const label=t.reversal_of?'Reversal':t.kind==='credit'?'Credit':'Repayment';return `<div class="item"><span class="typeicon ${t.reversal_of?'adjustment':t.kind}">${t.reversal_of?'↶':t.kind==='credit'?'↗':'↙'}</span><div class="info"><b>${esc(t.name)}</b><small>${label} · ${esc(new Date(t.created).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}))}${t.reversed?' · Reversed':''}</small>${t.reversal_of?`<small>Original #${esc(t.reversal_of.slice(0,8))}</small>`:''}<button class="mini" data-receipt="${esc(t.id)}">Receipt ↓</button>${t.can_reverse?`<button class="mini" data-reverse="${esc(t.id)}">Correct entry ↶</button>`:''}</div><span class="amt ${t.kind}">${t.kind==='credit'?'+':'−'}${money(t.amount)}</span></div>`; }
function reminder(p){return phrase(`Namaste ${p.name}, your outstanding balance at Sharma Kirana is ${money(p.balance)}. Please pay when convenient. Thank you!`,`नमस्ते ${p.name}, शर्मा किराना में आपका ${money(p.balance)} बकाया है। सुविधा होने पर भुगतान करें। धन्यवाद!`,`नमस्कार ${p.name}, शर्मा किराणा येथे आपली ${money(p.balance)} बाकी आहे. सोयीनुसार भरणा करा. धन्यवाद!`);}
function reminderPanel(p){return p.balance>0?`<div class="insight"><small>HISABREMINDER · REVIEW BEFORE SENDING</small><p>${esc(reminder(p))}</p><a class="primary share" href="https://wa.me/?text=${encodeURIComponent(reminder(p))}" target="_blank" rel="noopener noreferrer">Open WhatsApp ↗</a><small>Choose the customer in WhatsApp. Nothing is sent automatically.</small></div>`:'';}
function insightPanel(){const top=data.top||[],sum=top.reduce((n,p)=>n+p.balance,0);return `<div class="insight"><div class="sectionhead"><small>✧ HISABIQ · COLLECTION OPPORTUNITY</small><button class="link" data-go="insights">Explore →</button></div><strong>${top.length?`${money(sum)} across ${top.length} top accounts`:'No outstanding credit'}</strong><p>${top.length?`${data.pending_count} customers have balances. Review your largest accounts first.`:'All customer accounts are settled.'}</p></div>`;}
let reportPeriod=7;
function chartPanel(days){const max=Math.max(1,...days.flatMap(d=>[Math.abs(d.credit),Math.abs(d.collected)]));const total=k=>days.reduce((n,d)=>n+d[k],0);return `<div class="panel chartpanel"><div class="charttop"><div><small>Credit issued</small><b>${money(total('credit'))}</b></div><div><small>Repayments</small><b>${money(total('collected'))}</b></div><div class="legend"><span>● Credit</span><span>● Collected</span></div></div><div class="columns" aria-label="Daily credit and repayment magnitude">${days.map(d=>`<div class="daycol" title="${esc(d.date)}: credit ${money(d.credit)}, collected ${money(d.collected)}"><div class="bars"><i style="height:${Math.abs(d.credit)/max*100}%" class="creditbar"></i><i style="height:${Math.abs(d.collected)/max*100}%" class="collectedbar"></i></div><small>${days.length<=7||d.date.endsWith('01')||Number(d.date.slice(-2))%5===0?d.date.slice(-2):''}</small></div>`).join('')}</div><small>IST · Bar heights show magnitudes; net adjustments are included in totals and tooltips.</small></div>`;}
function reports(){const days=reportPeriod===30?data.month||[]:data.days||[];return `<div class="sectionhead"><h2>Collection trends</h2><div class="period"><button class="secondary" data-period="7" aria-pressed="${reportPeriod===7}">7 days</button><button class="secondary" data-period="30" aria-pressed="${reportPeriod===30}">30 days</button></div></div>${chartPanel(days)}${insightPanel()}<section id="hisabPulse" class="panel smartpanel"><div class="sectionhead"><h2>HisabPulse</h2><button class="link" data-example="Give me today's business summary.">🔊 Daily brief</button></div><p>${phrase('Collected today','आज वसूली','आजची वसुली')} <b>${money(data.collected)}</b> · ${phrase('Outstanding credit','बकाया उधार','थकीत उधारी')} <b>${money(data.outstanding)}</b> · ${phrase('Overdue promises','बकाया भुगतान वादे','थकीत वचने')} <b>${(data.promises||[]).filter(p=>p.overdue).length}</b></p><div class="flowrow"><button class="secondary" data-example="What should I restock with a budget of 500 rupees?">${phrase('Plan with ₹500','₹500 की खरीद योजना','₹500 ची खरेदी योजना')}</button><button class="secondary" data-example="HisabRecover">${phrase('Collection guide','वसूली मार्गदर्शन','वसुली मार्गदर्शन')}</button><button class="secondary" data-example="Mera stock verify karo">${phrase('Verify physical stock','स्टॉक की गिनती जाँचें','साठ्याची मोजणी तपासा')}</button></div><small>${phrase('See itemized credit sales, stock levels and restock estimates.','उत्पाद उधार बिक्री, स्टॉक और खरीद का अनुमान देखें।','उत्पादननिहाय उधार विक्री, साठा आणि खरेदीचा अंदाज पाहा.')}</small></section><div class="sectionhead"><h2>Priority collections</h2></div><div class="panel">${(data.top||[]).map(person).join('')||'<p class="empty">No outstanding balances</p>'}</div><details class="panel daydetail"><summary>Daily totals (exact values)</summary>${days.map(d=>`<div class="item"><span class="info">${esc(d.date)}</span><span>Credit ${money(d.credit)}</span><span>Paid ${money(d.collected)}</span></div>`).join('')}</details>`;}
function demoPanel(){const items=[['01','Record credit','Ramesh ko 300 rupaye udhaar likh do','Check that the balance changes only after confirmation.'],['02','Follow-up conversation','Usne abhi 200 wapas bhi diye','First confirm a Ramesh transaction, then use this command.'],['03','Uncertain customer','Amit ne 500 rupaye wapas diye','Choose the correct Amit.'],['04','Ambiguous amount','Ramesh ko 300 ya 500 udhaar do','Enter one exact amount or cancel.'],['05','Daily report','Aaj kitna udhaar diya?','Compare the spoken report with the dashboard.'],['06','Audit correction','Undo last transaction','Review and explicitly confirm the linked reversal.']];return `<div class="insight"><small>GUIDED EVALUATION · REAL LEDGER OPERATIONS</small><strong>Experience HisabBol in six steps</strong><p>Try each command by voice, or use the example to test the same backend. No simulated recognition or financial results. Sample accounts are fictional.</p><button class="link" data-go="voice">Open voice studio →</button></div><div class="demo-grid">${items.map(([n,t,cmd,desc])=>`<article class="tile"><small>SCENARIO ${n}</small><h2>${t}</h2><p>${desc}</p><code>${esc(cmd)}</code><button class="primary" data-example="${esc(cmd)}">Try command →</button></article>`).join('')}</div><p class="empty">Use a new conversation to clear context. Transactions persist across restarts.</p>`;}
function render() { let h = $('content'); if (page === 'home') {
    $('heading').textContent = phrase('Ledger overview','हिसाब का सारांश','हिशोबाचा सारांश');
    $('sub').textContent = phrase('Balances and today’s activity','बकाया और आज की एंट्री','बाकी आणि आजच्या नोंदी');
    h.innerHTML = `<div class="stat-grid"><div class="tile stat outstanding"><small>${phrase('Total outstanding','कुल बकाया','एकूण बाकी')}</small><strong>${money(data.outstanding||0)}</strong><small>${data.pending_count||0} ${phrase('customers with credit','ग्राहकों का बकाया','ग्राहकांची बाकी')}</small></div><div class="tile stat"><small>${phrase('Credit today','आज का उधार','आजची उधारी')}</small><strong>${money(data.credit||0)}</strong><small>${phrase('New credit issued','नया उधार दिया','नवीन उधारी दिली')}</small></div><div class="tile stat"><small>${phrase('Collected today','आज की वसूली','आजची वसुली')}</small><strong>${money(data.collected||0)}</strong><small>${phrase('Repayments received','भुगतान मिले','भरणा मिळाला')}</small></div><div class="tile stat"><small>${phrase('Entries today','आज की एंट्री','आजच्या नोंदी')}</small><strong>${data.count||0}</strong><small>${data.customers.length} ${phrase('customer accounts','ग्राहक खाते','ग्राहक खाती')}</small></div></div>
    <div class="sectionhead"><h2>Money movement</h2><button class="link" data-go="insights">Full report →</button></div>${chartPanel(data.days||[])}${insightPanel()}<div class="sectionhead"><h2>Recent activity</h2><button class="link" data-go="history">View all →</button></div><div class="panel">${data.history.slice(0,5).map(tx).join('')||'<p class="empty">No entries</p>'}</div>`;
}
else if (page === 'insights') { $('heading').textContent='HisabIQ · Business insights';$('sub').textContent=phrase('Credit, repayments and collection priorities','उधार, भुगतान और वसूली की प्राथमिकताएँ','उधारी, भरणा आणि वसुलीचे प्राधान्य');h.innerHTML=reports(); }
else if (page === 'inventory') {
    $('heading').textContent=phrase('Inventory','स्टॉक','साठा');
    $('sub').textContent=phrase('Fictional catalogue and current stock','काल्पनिक उत्पाद और वर्तमान स्टॉक','काल्पनिक उत्पाद आणि सध्याचा साठा');
    const inventoryMessage=Array.isArray(data.inventory)?phrase('No catalogue products.','सूची में कोई उत्पाद नहीं है।','यादीत उत्पादने नाहीत.'):
        phrase('Loading inventory…','स्टॉक लोड हो रहा है…','साठा लोड होत आहे…');
    h.innerHTML=`<p id="inventoryStatus" class="empty" role="status" ${data.inventory?.length?'hidden':''}>${esc(inventoryMessage)}</p>`+
        '<div class="caregrid">'+(data.inventory||[]).map(p=>`<article class="tile">
        <h2>${esc(p.name)}</h2>
        <strong>${p.stock} ${phrase('in stock','स्टॉक में','साठ्यात')}</strong>
        <p>${phrase('Sell','बिक्री','विक्री')} ${money(p.sell)} · ${phrase('Cost','खरीद','खरेदी')} ${p.cost>0?money(p.cost):phrase('Unknown','अज्ञात','अज्ञात')} · ${phrase('Minimum','न्यूनतम','किमान')} ${p.minimum}</p>
        ${p.reorder?`<p>${phrase('Suggested restock','सुझाई खरीद','सुचवलेली खरेदी')} ${p.reorder} · ${p.reorder_cost===null?phrase('Cost unknown','खरीद मूल्य उपलब्ध नहीं','खरेदी दर उपलब्ध नाही'):money(p.reorder_cost)}</p>`:''}
        </article>`).join('')+'</div>';
}
else if (page === 'demo') { $('heading').textContent='Try HisabBol';$('sub').textContent='A hands-on evaluation of the prototype.';h.innerHTML=demoPanel();}
else if (page === 'customers') {
    $('heading').textContent = 'Customer ledgers';
    $('sub').textContent = 'Every account, in one place.';
    h.innerHTML = `<div class="sectionhead"><h2>All customers</h2><button class="link" id="addCustomer">+ Add customer</button></div><input class="search" id="search" placeholder="Search customer name" aria-label="Search customers"><div class="panel" id="people">${data.customers.map(person).join('')}</div>`;
    $('search').oninput = e => $('people').innerHTML = data.customers.filter(p => p.name.toLowerCase().includes(e.target.value.toLowerCase())).map(person).join('') || '<p class="empty">No matching customer</p>';
    $('addCustomer').onclick = () => { let name = prompt('Customer full name'); if (name)
        api('customers', { name }).then(refresh).catch(e => alert(e.message)); };
}
else if (page === 'ledger') {
    let p = data.customers.find(x => x.id === selected);
    if (!p)
        return go('customers');
    $('heading').textContent = p.name;
    $('sub').textContent = 'Customer account history';
    h.innerHTML = `<button class="link" data-go="customers">← All customers</button><div class="hero"><small>Outstanding balance</small><div class="big">${money(p.balance)}</div></div>${reminderPanel(p)}<div class="sectionhead"><h2>Account history</h2></div><div class="panel">${data.history.filter(t => t.customer_id === p.id).map(tx).join('') || '<p class="empty">No entries</p>'}</div>`;
}
else {
    $('heading').textContent = 'Transaction history';
    $('sub').textContent = 'All confirmed entries and demo opening balances.';
    h.innerHTML = `<div class="panel">${data.history.map(tx).join('')}</div>`;
} }
function person(p) { return `<button class="item customerrow" data-person="${esc(p.id)}"><span class="avatar">${esc(p.name[0])}</span><span class="info"><b>${esc(p.name)}</b><small>${p.balance < 0 ? 'Advance balance' : 'Outstanding'}</small></span><span class="amt">${money(p.balance)}</span><span>›</span></button>`; }
function go(p) { clearTimeout(listenTimer); page = p; document.querySelectorAll('nav button').forEach(b => { const active=b.dataset.page === p || p === 'ledger' && b.dataset.page === 'customers'; b.classList.toggle('active',active); if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current'); }); render(); }
document.addEventListener('click', e => { const period=e.target.closest('[data-period]');if(period){reportPeriod=Number(period.dataset.period);render();return;} let b = e.target.closest('[data-page],[data-go],[data-person],[data-example],[data-reverse]'); if (!b)
    return; if (b.dataset.page || b.dataset.go)
    go(b.dataset.page || b.dataset.go); if (b.dataset.person) {
    selected = b.dataset.person;
    go('ledger');
} if (b.dataset.example){revealAssistant();submit(b.dataset.example);} if(b.dataset.reverse){revealAssistant();guard(()=>beginReverse(b.dataset.reverse));} });
function amountInput(s) { let n = String(s).trim(); if (!/^\d+(\.\d{1,2})?$/.test(n))
    return null; let [whole, frac = ''] = n.split('.'); let x = Number(whole) * 100 + Number(frac.padEnd(2, '0')); return Number.isSafeInteger(x) && x > 0 && x <= 100000000 ? x : null; }
async function openDraft(customer_id, kind, amount) { try {draft = await draftAction('drafts', {customer_id, kind, amount});} catch(e) {if(kind!=='repayment'||!e.message.includes('exceeds the outstanding balance'))throw e;clarify={intent:kind,amount:null,candidates:data.customers.filter(p=>p.id===customer_id),suggested:false};showClarify(clarify);return say(phrase('Payment is greater than the outstanding balance. Please give the correct amount.','भुगतान बकाया से अधिक है। सही रकम बताइए।','भरणा बाकीपेक्षा जास्त आहे. योग्य रक्कम सांगा.'));} clarify = null; if(context!==customer_id)remember(null); showDraft(); let d = draft; if(d.limit_exceeded) bubble(phrase('Credit limit exceeded. Additional approval required.','उधार सीमा पार हो रही है। अतिरिक्त अनुमति दें।','उधारी मर्यादा ओलांडली आहे. अतिरिक्त मंजुरी द्या.')); if(d.similar_recent) bubble('A similar entry was recently recorded. Confirm only if this is a separate transaction.'); await say(phrase(`Confirm ${money(d.amount)} ${d.kind} for ${d.name}?`, `${d.name} के खाते में ${money(d.amount)} ${d.kind === 'credit' ? 'उधार जोड़ दूँ' : 'जमा कर दूँ'}?`, `${d.name} यांच्या खात्यात ${money(d.amount)} ${d.kind === 'credit' ? 'उधारी नोंदवू' : 'जमा करू'} का?`)); }
async function beginReverse(id){if(draft||clarify)throw Error('Confirm or cancel the current draft first.');draft=await api('reverse/'+id,{});showDraft();await say(phrase(`Reverse the original ${money(draft.amount)} entry for ${draft.name}? This keeps the original in the history.`,`${draft.name} की ${money(draft.amount)} की पुरानी एंट्री उलट दूँ? पुरानी एंट्री इतिहास में रहेगी।`,`${draft.name} यांची ${money(draft.amount)} ची जुनी नोंद उलटवू का? मूळ नोंद इतिहासात राहील.`));}
function showDraft() { let d = draft; $('action').innerHTML = `<div class="draft"><small>HISABLOCK · AWAITING CONFIRMATION</small><b>${esc(d.name)} · ${d.reversal_of?'Reverse original entry':d.kind === 'credit' ? 'Credit' : 'Repayment'}</b><div class="amount">${money(d.amount)}</div><div class="line"><span>Current balance</span><b>${money(d.balance)}</b></div><div class="line"><span>Projected balance</span><b>${money(d.projected)}</b></div>${d.projected < 0 ? '<small>Note: repayment creates an advance balance.</small>' : ''}${d.similar_recent?'<div class="duplicate-warning">A matching entry was recorded in the last two minutes. Confirm only if this is a separate transaction.</div>':''}${d.limit_exceeded?`<div class="duplicate-warning"><b>${phrase('Credit limit exceeded','उधार सीमा पार','उधारी मर्यादा ओलांडली')}</b><p>${money(d.projected)} / ${money(d.credit_limit)}</p><label><input type="checkbox" id="limitApproval"> ${phrase('Allow this exception','इस अपवाद की अनुमति दें','या अपवादाला मंजुरी द्या')}</label></div>`:''}<button class="primary" id="confirm">✓ Confirm transaction</button>${d.reversal_of?'<small>Original entry stays in the audit history.</small>':'<button class="secondary" id="correct">Edit customer / amount / type</button>'}<button class="secondary" id="cancel">Cancel</button></div>`; $('confirm').onclick = () => guard(confirmDraft); $('cancel').onclick = () => {endSession();return guard(cancel);}; if($('correct')) $('correct').onclick = () => { let old = draft; clarify = { intent: old.kind, amount: old.amount, candidates: [{ id: old.customer_id, name: old.name }], reason: 'edit' }; showClarify(clarify); say(phrase('Tell me the corrected amount.', 'सही रकम बताइए।', 'योग्य रक्कम सांगा.')); }; }
function explainKindConflict() {
    return say(phrase('Transaction type conflict. Review the draft and confirm its type or cancel.',
        'लेनदेन का प्रकार मेल नहीं खाता। विवरण जाँचें और सही प्रकार की पुष्टि करें या रद्द करें।',
        'व्यवहाराचा प्रकार जुळत नाही. तपशील तपासा आणि योग्य प्रकाराची पुष्टी करा किंवा रद्द करा.'));
}
async function confirmDraft(reviewedKind = draft?.kind) { if (!draft)
    return; let d = draft; let r;
    try {
        r = await api('drafts/' + d.id + '/confirm', {confirm:true, reviewed_kind:reviewedKind,
            review_revision:d.review_revision,
            accept_limit:!!$('limitApproval')?.checked});
    } catch (error) {
        if(error.detail?.code==='review_changed'&&error.detail.draft){
            draft=error.detail.draft;
            showDraft();
            return say(phrase(error.detail.message,
                'खाते में बदलाव हुआ है। नई बाकी जाँचें और फिर से पुष्टि करें।',
                'खात्यात बदल झाला आहे. नवीन बाकी तपासा आणि पुन्हा पुष्टी करा.'));
        }
        if (error.status !== 409) throw error;
        return say(phrase('Financial validation blocked. ' + error.message,
            'वित्तीय जाँच में रोक लगी। बकाया, सीमा और मसौदे की स्थिति जाँचें।',
            'आर्थिक तपासणीत नोंद थांबली. बाकी, मर्यादा आणि मसुद्याची स्थिती तपासा.'));
    }
    draft = null; clarify = null; $('action').innerHTML = `<div class="draft success">✓ ${d.reversal_of?'Reversal recorded · original retained':'Transaction saved · verified'}<button class="secondary" data-receipt="${esc(r.id)}">Download receipt ↓</button></div>`; await refresh(); remember(d.customer_id); await say(phrase(`Saved. ${d.name}'s balance is ${money(r.balance)}.`, `हिसाब दर्ज हो गया। ${d.name} का बकाया ${money(r.balance)} है।`, `नोंद झाली. ${d.name} यांची बाकी ${money(r.balance)} आहे.`)); }
async function cancel() { endSession(); if (draft)
    await api('drafts/' + draft.id + '/cancel', {}); draft = null; clarify = null; interruptedDraftAction=null; remember(null); $('action').innerHTML = ''; await say(phrase('Cancelled. Nothing was saved.', 'रद्द कर दिया। कुछ दर्ज नहीं हुआ।', 'रद्द केले. कोणतीही नोंद झाली नाही.')); }
function separateTransactions() {
    return say(phrase('Give each transaction separately.', 'हर लेनदेन अलग से बताएं।', 'प्रत्येक व्यवहार वेगळा सांगा.'));
}
function correctedAmount(result, reviewedDraft) {
    if(result.previous_amount!==undefined && result.previous_amount!==reviewedDraft?.amount)return null;
    return result.amount;
}
function showClarify(r) { let choices = [...(r.candidates || []), ...data.customers.filter(p=>!(r.candidates||[]).some(q=>q.id===p.id))]; $('action').innerHTML = `<div class="draft"><small>NEED A LITTLE CLARIFICATION</small>${r.suggested ? '<p>Possible name match only. Choose or speak the exact customer name.</p>' : ''}<label>Customer<select id="who"><option value="">Select customer</option>${choices.map(p => `<option value="${esc(p.id)}" ${!r.suggested && r.candidates?.length === 1 && r.candidates[0].id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label><label>Action<select id="kind"><option value="credit" ${r.intent === 'credit' ? 'selected' : ''}>Credit</option><option value="repayment" ${r.intent === 'repayment' ? 'selected' : ''}>Repayment</option><option value="balance" ${r.intent === 'balance' ? 'selected' : ''}>Balance query</option><option value="" ${r.intent === 'unknown' ? 'selected' : ''}>Choose action</option></select></label><label>Amount (₹)<input id="amount" inputmode="decimal" value="${r.amount ? r.amount / 100 : ''}" placeholder="Enter exact amount"></label><button class="primary" id="continue">Continue</button><button class="secondary" id="abort">Cancel</button></div>`; $('continue').onclick = () => guard(async () => { let i = $('who').value, k = $('kind').value, a = amountInput($('amount').value); if (!i || !k || k !== 'balance' && !a)
    throw Error('Choose the customer, action and exact amount.'); if (draft)
    await api('drafts/' + draft.id + '/cancel', {}); draft = null; if (k === 'balance') {
    clarify = null;
    $('action').innerHTML = '';
    return answer({ intent: 'balance', customer: data.customers.find(p => p.id === i) });
} await openDraft(i, k, a); }); $('abort').onclick = () => {endSession();return guard(cancel);}; }
async function answer(r) { let s = r.stats || data; if (r.intent === 'today')
    await say(phrase(`Today you issued ${money(s.credit)} credit and collected ${money(s.collected)}.`, `आज ${money(s.credit)} उधार दिया और ${money(s.collected)} जमा हुआ।`, `आज ${money(s.credit)} उधारी दिली आणि ${money(s.collected)} जमा झाले.`));
else if (r.intent === 'pending') {
    go('customers');
    await say(phrase(`Total outstanding is ${money(s.outstanding)}.`, `कुल बकाया ${money(s.outstanding)} है।`, `एकूण बाकी ${money(s.outstanding)} आहे.`));
}
else {
    let p = r.customer;
    remember(p.id);
    selected = p.id;
    go('ledger');
    await say(phrase(`${p.name}'s balance is ${money(p.balance)}.`, `${p.name} का बकाया ${money(p.balance)} है।`, `${p.name} यांची बाकी ${money(p.balance)} आहे.`));
} }
async function guard(fn) { if (busy || recorder || voiceChecking)
    return; busy = true; reviewingVoice=false; try {
    await fn();
}
catch (e) {
    if(e.connectionInterrupted)voiceRecovery('Connection interrupted',phrase('Connection interrupted. Check the draft and retry or type.','कनेक्शन टूट गया। मसौदा जाँचें और फिर बोलें या लिखें।','कनेक्शन तुटले. मसुदा तपासा आणि पुन्हा बोला किंवा लिहा.'));
    else {bubble(e.message);state('Try again');}
}
finally {
    busy = false;
} }
const normalizeCommandText = text => text.replace(/[‘’]/g,"'").replace(/\s+/gu,' ').trim();
const cancellationPhrases = new Set([
    'cancel', 'no', 'nahi', 'नहीं', 'नको', 'नाही', 'रद्द', 'रद्द करा', 'रद्द कर दो',
    'cancel this entry', 'cancel transaction', 'cancel that', 'discard this draft',
    'leave it', 'रहने दो', 'राहू द्या'
]);
const isCancellation = text => cancellationPhrases.has(text);
const clean = s => normalizeCommandText(s).toLowerCase().normalize('NFKC').replace(/[०-९]/g, d => String(d.charCodeAt(0)-0x966)).replace(/[.!?।]+$/g, '').trim();
async function submit(text) { return guard(async () => { text = text.trim(); if (!text)
    return; bubble(text, true); $('text').value = ''; state('Understanding…'); let s = clean(text); if (isCancellation(s) && (draft || clarify))
    return cancel(); if (draft && !clarify && isConfirmation(s)) {
        const kind = approvalKind(s);
        if (kind && kind !== draft.kind) return explainKindConflict();
        if ($('handsfree').checked && !isExplicitLiveConfirmation(s))
            return say(phrase('Say “confirm transaction” or use Confirm.', '“हाँ पक्का करो” बोलें या पुष्टि दबाएँ।', '“हो नोंदवा” बोला किंवा पुष्टी दाबा.'));
        return confirmDraft(kind || draft.kind);
    } if (clarify) {
    if (/\b(?:not|never|mat|agar|if)\b|मत|नको|अगर/.test(s))return say(phrase('Please use one clear instruction or cancel.','एक स्पष्ट निर्देश दें या रद्द करें।','एक स्पष्ट सूचना द्या किंवा रद्द करा.'));
    let opts = data.customers;
    let chosen = opts.filter(p => clean(p.name) === s);
    if (!chosen.length) {
        const lookup = await api('interpret', {text, language:locale()});
        const ids = new Set(lookup.suggested || lookup.amount || lookup.reason==='unsafe' ? [] : lookup.candidates.map(p => p.id));
        chosen = opts.filter(p => ids.has(p.id));
    }
    let a = (await api('amount', {text})).amount;
    if (chosen.length === 1 && !a) {
        clarify.candidates = chosen; clarify.suggested = false;
        if (clarify.intent === 'balance') {
            let p = chosen[0];
            clarify = null;
            $('action').innerHTML = '';
            return answer({ intent: 'balance', customer: p });
        }
    }
    else if (a && !chosen.length)
        clarify.amount = a;
    else if (['credit','udhaar','udhar','उधार','उधारी','repayment','payment','paid','जमा','परत','भरणा'].includes(s)) clarify.intent=['credit','udhaar','udhar','उधार','उधारी'].includes(s)?'credit':'repayment';
    else {
        showClarify(clarify);
        state('Clarification needed');
        return say(phrase('Please say the full customer name or exact amount.', 'पूरा नाम या सही रकम बताइए।', 'पूर्ण नाव किंवा अचूक रक्कम सांगा.'));
    }
    if (!clarify.suggested && clarify.candidates.length === 1 && clarify.amount && ['credit', 'repayment'].includes(clarify.intent)) {
        let r = clarify;
        if (draft)
            await api('drafts/' + draft.id + '/cancel', {});
        draft = null;
        return openDraft(r.candidates[0].id, r.intent, r.amount);
    }
    showClarify(clarify);
    return askMissing(clarify);
} if (draft) {
    if(draft.reversal_of)return say('Confirm or cancel this reversal.');
    if(draft.sale)return say(phrase('Cancel and start a new sale to change the items.',
        'उत्पाद बदलने के लिए यह बिक्री रद्द करें और फिर शुरू करें।','उत्पादन बदलण्यासाठी विक्री रद्द करा आणि पुन्हा सुरू करा.'));
    if(/^(?:customer change karo|change (?:the )?customer|ग्राहक बदलो|ग्राहक बदला)$|^nahi[, ]+.+\s+nahi[, ]+.+\s+ko$/.test(s)){
        return say(phrase('To change the customer, cancel this review and start a new transaction.',
            'ग्राहक बदलने के लिए यह मसौदा रद्द करें और नया लेनदेन शुरू करें।',
            'ग्राहक बदलण्यासाठी हा मसुदा रद्द करा आणि नवीन व्यवहार सुरू करा.'));
    }
    const correction = await api('amount', {text});
    if (correction.reason) {
        clarify = {intent:draft.kind, candidates:[{id:draft.customer_id,name:draft.name}],
            amount:correction.proposed_amount ?? null, reason:correction.reason};
        showClarify(clarify);
        return askMissing(clarify);
    }
    const a = correctedAmount(correction,draft);
    if (a) {
        let d = draft;
        draft=await draftAction('drafts/'+d.id+'/correct',{amount:a});
        showDraft(); return say(phrase(`Review the corrected ${money(a)} ${d.kind} for ${d.name}.`,`${d.name} के लिए बदली हुई ${money(a)} रकम जाँचें।`,`${d.name} यांच्यासाठी बदललेली ${money(a)} रक्कम तपासा.`));
    }
    return say(phrase('Confirm, correct the amount or cancel this transaction first.', 'पहले पुष्टि करें, रकम सुधारें या रद्द करें।', 'आधी पुष्टी करा, रक्कम बदला किंवा रद्द करा.'));
} if(/^(undo|reverse|correct) (my |the )?last (transaction|entry)$|^(last transaction undo karo|पिछली एंट्री रद्द करो|शेवटची नोंद रद्द करा)$/.test(s)){const list=data.history.filter(t=>t.can_reverse);if(!list.length)return say('No confirmed non-demo transaction to reverse.');const newest=list[0].created;const tied=list.filter(t=>t.created===newest);if(tied.length!==1){go('history');return say('Multiple recent entries have the same time. Select the exact entry in Activity.');}return beginReverse(list[0].id);} let r = await api('interpret', { text, language: locale(),context_id:activeContext(),use_ai:false }); state(r.source); if(r.contextual) bubble('Using conversation context: '+(r.candidates[0]?.name||'unknown')+'. Verify the customer before confirming.'); if (r.status === 'answer') {
    await answer(r);
    return;
} if (r.status === 'ready') {
    await openDraft(r.customer.id, r.intent, r.amount);
    return;
} if(r.status==='sale'){
    draft=await draftAction('sales/draft',{text});
    remember(null);
    showDraft();
    const item=draft.sale;
    return say(phrase(
        `Review ${item.quantity} × ${item.name} for ${draft.name}, ${money(draft.amount)}. Stock after sale: ${item.projected_stock}.`,
        `${draft.name} के लिए ${item.quantity} × ${item.name}, ${money(draft.amount)}। बिक्री के बाद स्टॉक ${item.projected_stock}।`,
        `${draft.name} यांच्यासाठी ${item.quantity} × ${item.name}, ${money(draft.amount)}. विक्रीनंतर साठा ${item.projected_stock}.`));
} if(r.reason==='sale_terms')return say(phrase('Give the full customer name, a whole quantity and one catalogue product.',
    'ग्राहक का पूरा नाम, पूरी मात्रा और सूची से एक उत्पाद बताएं।',
    'ग्राहकाचे पूर्ण नाव, पूर्णांक संख्या आणि यादीतील एक उत्पादन सांगा.'));
if(r.reason==='multiple'){remember(null);return separateTransactions();}
if(r.reason==='unsafe'){remember(null);return say(phrase('No transaction proposed. Please give one clear, positive instruction.','कोई लेनदेन प्रस्तावित नहीं है। एक स्पष्ट निर्देश दें।','कोणताही व्यवहार प्रस्तावित नाही. एक स्पष्ट सूचना द्या.'));}
remember(null);
clarify = r; showClarify(r); return askMissing(r); }); }
$('handsfree').onchange=()=>{if(!$('handsfree').checked)clearTimeout(listenTimer);};
$('newChat').onclick=()=>{endSession();return guard(async()=>{if(draft)await api('drafts/'+draft.id+'/cancel',{});draft=null;clarify=null;interruptedDraftAction=null;remember(null);stopSpeech();$('action').replaceChildren();$('conversation').replaceChildren();$('voiceChoices').replaceChildren();$('voicePreview').hidden=true;$('text').value='';bubble(phrase('New conversation. Tell me what you would like to record.','नई बातचीत। क्या दर्ज करना है?','नवीन संवाद. काय नोंदवायचे आहे?'));state('Ready to listen');});};
$('lang').onchange=()=>{if(page==='ledger')render();};
const commandInput=$('text');
function hasUnsentText(){return !!commandInput.value.trim() && commandInput.value!==nativeTranscript;}
function focusCommand(){
    endSession();
    commandInput.focus();
}
$('typeDictate').onclick=focusCommand;
commandInput.oninput=()=>{
    nativeTranscript=null;
    if(recorder||voiceChecking||$('handsfree').checked)endSession();
};
commandInput.onkeydown=e=>{
    if(e.key!=='Enter'||e.shiftKey||e.isComposing||e.keyCode===229)return;
    e.preventDefault();
    if(!e.repeat)$('command').requestSubmit();
};
$('command').onsubmit=async e=>{
    e.preventDefault();
    if(sendingCommand||busy)return;
    const text=normalizeCommandText(commandInput.value);
    if(!text)return;
    if(recorder||voiceChecking||$('handsfree').checked)endSession();
    if(draft&&isConfirmation(text)){
        return say(phrase('Use Confirm on the review to save this transaction.',
            'लेनदेन दर्ज करने के लिए समीक्षा में पुष्टि दबाएँ।',
            'व्यवहार नोंदवण्यासाठी तपासणीमध्ये पुष्टी दाबा.'));
    }
    sendingCommand=true;
    try{
        nativeTranscript=null;
        reviewingVoice=false;
        $('voiceChoices').replaceChildren();
        await submit(text);
    }finally{sendingCommand=false;}
};
$('mute').onclick = () => { muted = !muted; $('mute').textContent = muted ? '🔇' : '🔊'; if (muted)
    stopSpeech(); };
function micUI(on) { recording = on; $('mic').classList.toggle('listening', on); $('micLabel').textContent = on ? 'Tap to stop' : 'Tap to speak'; $('mic').setAttribute('aria-label', on ? 'Stop recording' : 'Start voice recording'); state(on ? 'Listening…' : 'Ready to listen'); }
function speechSynthesisActive(){return !!(window.speechSynthesis?.speaking||window.speechSynthesis?.pending);}
function recoverMicrophone(reason) {
    const messages = {
        insecure:['Open the trusted HTTPS demo to use the mic. You can type or dictate here.','माइक के लिए सुरक्षित HTTPS डेमो खोलें। यहाँ लिख सकते हैं।','माइकसाठी सुरक्षित HTTPS डेमो उघडा. येथे मजकूर लिहू शकता.'],
        unsupported:['Speech recognition is unavailable in this browser or language. Use Type or dictate.','इस ब्राउज़र या भाषा में आवाज़ पहचान उपलब्ध नहीं है। लिखें या डिक्टेशन इस्तेमाल करें।','या ब्राउझरमध्ये किंवा भाषेत आवाज ओळख उपलब्ध नाही. लिहा किंवा डिक्टेशन वापरा.'],
        'not-allowed':['Allow microphone access in this site’s browser settings, or type or dictate.','ब्राउज़र की साइट सेटिंग में माइक की अनुमति दें या लिखें।','ब्राउझरच्या साइट सेटिंगमध्ये माइकला परवानगी द्या किंवा लिहा.'],
        'audio-capture':['No usable microphone was found. Connect one, close apps using it, or type.','माइक उपलब्ध नहीं है। माइक जोड़ें, उसे इस्तेमाल कर रहे ऐप बंद करें या लिखें।','माइक उपलब्ध नाही. तो जोडा, वापरणारे ॲप बंद करा किंवा लिहा.'],
        network:['The browser speech service could not connect. Check your connection or type.','ब्राउज़र की आवाज़ सेवा से संपर्क नहीं हुआ। इंटरनेट जाँचें या लिखें।','ब्राउझरच्या आवाज सेवेशी संपर्क झाला नाही. इंटरनेट तपासा किंवा लिहा.'],
        aborted:['Listening was interrupted. Tap the mic to retry, or type.','सुनना बीच में रुक गया। फिर माइक दबाएँ या लिखें।','ऐकणे मध्येच थांबले. पुन्हा माइक दाबा किंवा लिहा.'],
        'no-speech':['No speech was captured. Try the mic again, or type.','आवाज़ सुनाई नहीं दी। फिर माइक दबाएँ या लिखें।','आवाज ऐकू आला नाही. पुन्हा माइक दाबा किंवा लिहा.'],
        timeout:['Listening timed out. Tap the mic to retry, or type.','सुनने का समय पूरा हुआ। फिर माइक दबाएँ या लिखें।','ऐकण्याची वेळ संपली. पुन्हा माइक दाबा किंवा लिहा.']
    };
    const code=reason==='service-not-allowed'?'not-allowed':reason==='language-not-supported'?'unsupported':reason;
    voiceRecovery(code==='network'?'Connection interrupted':'Microphone unavailable',
        phrase(...(messages[code]||messages.aborted)));
}
function browserVoice() {
    if(hasUnsentText()){
        focusCommand();
        return say(phrase('Send or clear the text before using the microphone.',
            'माइक्रोफोन से पहले लिखा हुआ भेजें या हटाएँ।',
            'मायक्रोफोन वापरण्यापूर्वी मजकूर पाठवा किंवा पुसा.'));
    }
    if(busy || voiceChecking || recorder || reviewingVoice || document.hidden || speechSynthesisActive())return;
    if (!window.isSecureContext) return recoverMicrophone('insecure');
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (typeof SR !== 'function') return recoverMicrophone('unsupported');
    let rec;
    try { rec = new SR(); } catch (_) { return recoverMicrophone('unsupported'); }
    recorder = rec;
    rec.lang = locale();
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 3;
    let finalResult = null, alternatives = [];
    const preview = $('voicePreview');
    preview.hidden = false;
    preview.textContent = 'Waiting for speech…';
    $('voiceChoices').replaceChildren();
    rec.onstart = () => {if(recorder===rec)micUI(true);};
    rec.onresult = e => {if(recorder!==rec)return;
        const finals=[], interim=[];
        for(let i=0;i<e.results.length;i++){
            const row=e.results[i];
            if(row.isFinal)finals.push(Array.from(row));else interim.push(row[0].transcript.trim());
        }
        if(finals.length){
            const top=finals.map(r=>r[0].transcript.trim());
            finalResult={text:top.join(' '),confidence:Math.min(...finals.map(r=>Number(r[0].confidence)||0))};
            alternatives=finals.flatMap((r,i)=>r.slice(1).map(a=>top.map((t,j)=>i===j?a.transcript.trim():t).join(' '))).slice(0,8);
        }
        preview.textContent=[finalResult?.text,...interim].filter(Boolean).join(' ')||'Listening…';
    };
    const recover = error => {
        if(recorder===rec)recoverMicrophone(error);
    };
    rec.onerror=e=>recover(e.error);
    rec.onend = async () => {
        if(recorder!==rec)return;
        if(!finalResult?.text)return recover('no-speech');
        clearTimeout(recognitionTimer);
        micUI(false); recorder = null;
        if(document.hidden)return;
        const transcript = finalResult.text;
        $('text').value = transcript;
        nativeTranscript=transcript;
        const different=[...new Set(alternatives)].filter(t=>voiceSignature(t)!==voiceSignature(transcript));
        let disagree=different.length>0;
        if (draft && [transcript,...different].some(t => approvalKind(t) && approvalKind(t) !== draft.kind)) {
            reviewingVoice=true;
            $('text').value='';
            return explainKindConflict();
        }
        const low=!(finalResult.confidence>=.70 && finalResult.confidence<=1);
        const seq=speechSequence;
        if(disagree&&!low&&!$('reviewVoice').checked){
            voiceChecking=true;state('Understanding…');
            try{
                if(isConfirmation(transcript))disagree=true;
                else if(!draft&&!onboardingName&&!addingName&&(!clarify||nextField(clarify)==='amount')){
                    const amountReply=!!draft||!!(clarify&&nextField(clarify)==='amount');
                    const result=await api('voice/compare',{transcripts:[transcript,...different],context_id:activeContext(),amount_reply:amountReply},AbortSignal.timeout(voiceTimeouts.comparison));
                    disagree=!result.agree;
                }
            }catch(_){
                if(seq===speechSequence&&!document.hidden){
                    voiceRecovery('Connection interrupted',phrase('Could not compare speech. Check the text and send it manually.','आवाज़ की तुलना नहीं हुई। लिखे शब्द जाँचकर भेजें।','आवाजाची तुलना झाली नाही. मजकूर तपासून पाठवा.'));
                    reviewingVoice=true;
                }
                return;
            }finally{if(seq===speechSequence)voiceChecking=false;}
            if(seq!==speechSequence||document.hidden)return;
        }
        const uncertain=low||disagree;
        // In continuous mode, a background "yes" must not authorize money.
        const liveApproval=$('handsfree').checked&&isConfirmation(transcript)&&!isExplicitLiveConfirmation(transcript);
        if (uncertain || $('reviewVoice').checked || liveApproval || ((draft || onboardingName) && isConfirmation(transcript) && !(finalResult.confidence >= 0.75))) {
            reviewingVoice=true;clearTimeout(listenTimer);
            state('Review what I heard');
            preview.textContent = liveApproval ? phrase('To save, use the Confirm button or say “confirm transaction”.','दर्ज करने के लिए पुष्टि दबाएँ या बोलें “हाँ पक्का करो”।','नोंदवण्यासाठी पुष्टी दाबा किंवा “हो नोंदवा” म्हणा.') : uncertain ? phrase('Check what I heard, then send.','सुना हुआ जाँचें, फिर भेजें।','ऐकलेले तपासा, मग पाठवा.') : phrase('Review or send the transcript below.','नीचे सुना हुआ जाँचें।','खाली ऐकलेले तपासा.');
            const other=[...new Set(alternatives)].filter(t=>clean(t)!==clean(transcript));
            if(other.length){
                const options=document.createElement('details'), title=document.createElement('summary');
                title.textContent=phrase('Other possible transcripts','अन्य संभावित वाक्य','इतर संभाव्य वाक्ये');options.append(title);
                for (const text of other) {
                    const button = document.createElement('button'); button.type='button'; button.textContent=text;
                    button.onclick=()=>{ $('text').value=text; nativeTranscript=text; $('text').focus(); };
                    options.append(button);
                }
                $('voiceChoices').append(options);
            }
            return;
        }
        preview.textContent = 'Heard: ' + transcript;
        reviewingVoice=false;submit(transcript);
    };
    recognitionTimer=setTimeout(()=>recover('timeout'),voiceTimeouts.recognition);
    try { rec.start(); } catch (e) {
        recover({NotAllowedError:'not-allowed',NotFoundError:'audio-capture',
            NotReadableError:'audio-capture',NetworkError:'network',AbortError:'aborted'}[e.name]||'start');
    }
}
$('mic').onclick = () => {
    if(recorder||voiceChecking){endSession();state(restingVoiceState());return;}
    if(busy||document.hidden)return;
    reviewingVoice=false;stopSpeech();
    if(!speechSynthesisActive())return browserVoice();
    const sequence=speechSequence;
    const until=Date.now()+800;
    state('Waiting for playback to stop…');
    const startWhenQuiet=()=>{
        if(sequence!==speechSequence||document.hidden||busy||recorder||voiceChecking)return;
        if(!speechSynthesisActive())return browserVoice();
        if(Date.now()>=until){
            return voiceRecovery('Microphone unavailable',phrase(
                'Playback is still stopping. Tap the mic again or type.',
                'आवाज़ अभी रुक रही है। फिर माइक दबाएँ या लिखें।',
                'आवाज अजून थांबत आहे. पुन्हा माइक दाबा किंवा लिहा.'),false);
        }
        listenTimer=setTimeout(startWhenQuiet,50);
    };
    listenTimer=setTimeout(startWhenQuiet,50);
};
const applyTheme=mode=>{document.documentElement.dataset.theme=mode;localStorage.setItem('hb-theme',mode);};
applyTheme(localStorage.getItem('hb-theme')==='dark'?'dark':'light');
$('theme').onclick=()=>applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');
(async () => { try {
    const config = await api('config');
    $('provider').textContent = config.demo_mode==='local' ? 'Fictional finale demo' : 'Shared fictional demo';
    await refresh();
} catch (e) {
    $('provider').hidden = false;
    $('provider').textContent = 'Backend unavailable';
    $('content').innerHTML='<div class="panel empty" role="status"><p>'+esc(phrase('Ledger unavailable. Check your connection.','हिसाब उपलब्ध नहीं है। इंटरनेट जाँचें।','हिशोब उपलब्ध नाही. इंटरनेट तपासा.'))+'</p><button id="retryLedger" class="secondary">'+esc(phrase('Reload ledger','हिसाब फिर खोलें','हिशोब पुन्हा उघडा'))+'</button></div>';
    $('retryLedger').onclick=()=>location.reload();
    bubble(e.message);
} })();

const $ = id => document.getElementById(id), money = n => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(n / 100), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let context = null, contextTime = 0;
let speechSequence = 0, listenTimer = null;
let reviewingVoice = false, voiceChecking = false;
let data = { customers: [], history: [] }, page = 'home', draft = null, clarify = null, busy = false, recording = false, recorder, muted = false, selected = null;
async function api(path, body) { let opts = body === undefined ? {} : { method: 'POST', headers: body instanceof FormData ? {} : { 'Content-Type': 'application/json' }, body: body instanceof FormData ? body : JSON.stringify(body) }; let r = await fetch((location.pathname.startsWith('/sandbox/')?'/sandbox/api/':'/api/') + path, opts), j = await r.json(); if (!r.ok)
    throw Error(typeof j.detail === 'string' ? j.detail : 'Check your input and try again.'); return j; }
const locale = () => $('lang').value;
function phrase(en, hi, mr) { return locale() === 'en-IN' ? en : locale() === 'mr-IN' ? mr : hi; }
function state(s) { $('voiceState').textContent = s; document.querySelector('.assistant').dataset.state=s.startsWith('Speaking')?'speaking':s.startsWith('Listening')?'listening':s.includes('Understanding')||s.includes('Transcribing')?'processing':'idle'; }
function remember(id) {context=id;contextTime=Date.now();let p=data.customers.find(x=>x.id===id);$('contextTag').hidden=!p;$('contextTag').textContent=p?'Conversation context: '+p.name:'';}
function activeContext(){if(Date.now()-contextTime>300000) remember(null);return context;}
function revealAssistant(){document.querySelector('.assistant').scrollIntoView({behavior:'smooth',block:'nearest'});}
function bubble(s, user = false) { let div = document.createElement('div'); div.className = 'bubble' + (user ? ' user' : ''); div.textContent = s; $('conversation').append(div); $('conversation').scrollTop = $('conversation').scrollHeight; }
function stopSpeech() {
    speechSequence++;
    window.speechSynthesis?.cancel();
    clearTimeout(listenTimer);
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
    u.onend=()=>{if(sequence===speechSequence&&!recording){state(restingVoiceState()); scheduleListen(sequence);}};
    u.onerror=()=>{if(sequence===speechSequence&&!recording) {state('Voice unavailable · read response'); scheduleListen(sequence);}};
    speechSynthesis.speak(u);
}
window.speechSynthesis?.getVoices();
async function say(s) {
    if(recorder){const r=recorder;recorder=null;try{r.abort();}catch(_){}micUI(false);}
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
function reports(){const days=reportPeriod===30?data.month||[]:data.days||[];return `<div class="sectionhead"><h2>Collection trends</h2><div class="period"><button class="secondary" data-period="7" aria-pressed="${reportPeriod===7}">7 days</button><button class="secondary" data-period="30" aria-pressed="${reportPeriod===30}">30 days</button></div></div>${chartPanel(days)}${insightPanel()}<div class="sectionhead"><h2>Priority collections</h2><button class="link" data-example="Aaj kitna udhaar diya?">🔊 Daily brief</button></div><div class="panel">${(data.top||[]).map(person).join('')||'<p class="empty">No outstanding balances</p>'}</div><details class="panel daydetail"><summary>Daily totals (exact values)</summary>${days.map(d=>`<div class="item"><span class="info">${esc(d.date)}</span><span>Credit ${money(d.credit)}</span><span>Paid ${money(d.collected)}</span></div>`).join('')}</details>`;}
function demoPanel(){const items=[['01','Record credit','Ramesh ko 300 rupaye udhaar likh do','Check that the balance changes only after confirmation.'],['02','Follow-up conversation','Usne abhi 200 wapas bhi diye','First confirm a Ramesh transaction, then use this command.'],['03','Uncertain customer','Amit ne 500 rupaye wapas diye','Choose the correct Amit.'],['04','Ambiguous amount','Ramesh ko 300 ya 500 udhaar do','Enter one exact amount or cancel.'],['05','Daily report','Aaj kitna udhaar diya?','Compare the spoken report with the dashboard.'],['06','Audit correction','Undo last transaction','Review and explicitly confirm the linked reversal.']];return `<div class="insight"><small>GUIDED EVALUATION · REAL LEDGER OPERATIONS</small><strong>Experience HisabBol in six steps</strong><p>Try each command by voice, or use the example to test the same backend. No simulated recognition or financial results. Sample accounts are fictional.</p><button class="link" data-go="voice">Open voice studio →</button></div><div class="demo-grid">${items.map(([n,t,cmd,desc])=>`<article class="tile"><small>SCENARIO ${n}</small><h2>${t}</h2><p>${desc}</p><code>${esc(cmd)}</code><button class="primary" data-example="${esc(cmd)}">Try command →</button></article>`).join('')}</div><p class="empty">Use a new conversation to clear context. Transactions persist across restarts.</p>`;}
function render() { let h = $('content'); if (page === 'home') {
    $('heading').textContent = 'Your shop, in focus.';
    $('sub').textContent = "A clearer picture of your daily hisab.";
    h.innerHTML = `<div class="welcome"><div><span class="eyebrow">VOICE-FIRST BOOKKEEPING</span><h2>Less writing.<br>More business.</h2><p>Your daily accounts, one conversation away.</p><button class="primary" data-go="voice">◉ Start a conversation</button></div><div class="welcome-art" aria-hidden="true">₹<span>≋</span></div></div>
    <div class="stat-grid"><div class="tile stat outstanding"><small>Total outstanding</small><strong>${money(data.outstanding||0)}</strong><small>${data.pending_count||0} customers with credit</small></div><div class="tile stat"><small>Credit today ↗</small><strong>${money(data.credit||0)}</strong><small>New credit issued</small></div><div class="tile stat"><small>Collected today ↙</small><strong>${money(data.collected||0)}</strong><small>Repayments received</small></div><div class="tile stat"><small>Entries today</small><strong>${data.count||0}</strong><small>${data.customers.length} customer accounts</small></div></div>
    <div class="sectionhead"><h2>Money movement</h2><button class="link" data-go="insights">Full report →</button></div>${chartPanel(data.days||[])}${insightPanel()}<div class="sectionhead"><h2>Recent activity</h2><button class="link" data-go="history">View all →</button></div><div class="panel">${data.history.slice(0,5).map(tx).join('')||'<p class="empty">No entries</p>'}</div>`;
}
else if (page === 'insights') { $('heading').textContent='HisabIQ · Business insights';$('sub').textContent='Real calculations from your ledger, not AI guesses.';h.innerHTML=reports(); }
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
function go(p) { clearTimeout(listenTimer); page = p; document.querySelectorAll('nav button').forEach(b => b.classList.toggle('active', b.dataset.page === p || p === 'ledger' && b.dataset.page === 'customers')); render(); }
document.addEventListener('click', e => { const period=e.target.closest('[data-period]');if(period){reportPeriod=Number(period.dataset.period);render();return;} let b = e.target.closest('[data-page],[data-go],[data-person],[data-example],[data-reverse]'); if (!b)
    return; if (b.dataset.page || b.dataset.go)
    go(b.dataset.page || b.dataset.go); if (b.dataset.person) {
    selected = b.dataset.person;
    go('ledger');
} if (b.dataset.example){revealAssistant();submit(b.dataset.example);} if(b.dataset.reverse){revealAssistant();guard(()=>beginReverse(b.dataset.reverse));} });
function amountInput(s) { let n = String(s).trim(); if (!/^\d+(\.\d{1,2})?$/.test(n))
    return null; let [whole, frac = ''] = n.split('.'); let x = Number(whole) * 100 + Number(frac.padEnd(2, '0')); return Number.isSafeInteger(x) && x > 0 && x <= 100000000 ? x : null; }
async function openDraft(customer_id, kind, amount) { try {draft = await api('drafts', { customer_id, kind, amount });} catch(e) {if(kind!=='repayment'||!e.message.includes('exceeds the outstanding balance'))throw e;clarify={intent:kind,amount:null,candidates:data.customers.filter(p=>p.id===customer_id),suggested:false};showClarify(clarify);return say(phrase('Payment is greater than the outstanding balance. Please give the correct amount.','भुगतान बकाया से अधिक है। सही रकम बताइए।','भरणा बाकीपेक्षा जास्त आहे. योग्य रक्कम सांगा.'));} clarify = null; showDraft(); let d = draft; if(d.limit_exceeded) bubble(phrase('Credit limit exceeded. Additional approval required.','उधार सीमा पार हो रही है। अतिरिक्त अनुमति दें।','उधारी मर्यादा ओलांडली आहे. अतिरिक्त मंजुरी द्या.')); if(d.similar_recent) bubble('A similar entry was recently recorded. Confirm only if this is a separate transaction.'); await say(phrase(`Confirm ${money(d.amount)} ${d.kind} for ${d.name}?`, `${d.name} के खाते में ${money(d.amount)} ${d.kind === 'credit' ? 'उधार जोड़ दूँ' : 'जमा कर दूँ'}?`, `${d.name} यांच्या खात्यात ${money(d.amount)} ${d.kind === 'credit' ? 'उधारी नोंदवू' : 'जमा करू'} का?`)); }
async function beginReverse(id){if(draft||clarify)throw Error('Confirm or cancel the current draft first.');draft=await api('reverse/'+id,{});showDraft();await say(phrase(`Reverse the original ${money(draft.amount)} entry for ${draft.name}? This keeps the original in the history.`,`${draft.name} की ${money(draft.amount)} की पुरानी एंट्री उलट दूँ? पुरानी एंट्री इतिहास में रहेगी।`,`${draft.name} यांची ${money(draft.amount)} ची जुनी नोंद उलटवू का? मूळ नोंद इतिहासात राहील.`));}
function showDraft() { let d = draft; $('action').innerHTML = `<div class="draft"><small>HISABLOCK · AWAITING CONFIRMATION</small><b>${esc(d.name)} · ${d.reversal_of?'Reverse original entry':d.kind === 'credit' ? 'Credit' : 'Repayment'}</b><div class="amount">${money(d.amount)}</div><div class="line"><span>Current balance</span><b>${money(d.balance)}</b></div><div class="line"><span>Projected balance</span><b>${money(d.projected)}</b></div>${d.projected < 0 ? '<small>Note: repayment creates an advance balance.</small>' : ''}${d.similar_recent?'<div class="duplicate-warning">A matching entry was recorded in the last two minutes. Confirm only if this is a separate transaction.</div>':''}${d.limit_exceeded?`<div class="duplicate-warning"><b>${phrase('Credit limit exceeded','उधार सीमा पार','उधारी मर्यादा ओलांडली')}</b><p>${money(d.projected)} / ${money(d.credit_limit)}</p><label><input type="checkbox" id="limitApproval"> ${phrase('Allow this exception','इस अपवाद की अनुमति दें','या अपवादाला मंजुरी द्या')}</label></div>`:''}<button class="primary" id="confirm">✓ Confirm transaction</button>${d.reversal_of?'<small>Original entry stays in the audit history.</small>':'<button class="secondary" id="correct">Edit customer / amount / type</button>'}<button class="secondary" id="cancel">Cancel</button></div>`; $('confirm').onclick = () => guard(confirmDraft); $('cancel').onclick = () => guard(cancel); if($('correct')) $('correct').onclick = () => { let old = draft; clarify = { intent: old.kind, amount: old.amount, candidates: [{ id: old.customer_id, name: old.name }], reason: 'edit' }; showClarify(clarify); say(phrase('Tell me the corrected amount.', 'सही रकम बताइए।', 'योग्य रक्कम सांगा.')); }; }
async function confirmDraft() { if (!draft)
    return; let d = draft; let r = await api('drafts/' + d.id + '/confirm', { confirm: true, accept_limit:!!$('limitApproval')?.checked }); draft = null; clarify = null; $('action').innerHTML = `<div class="draft success">✓ ${d.reversal_of?'Reversal recorded · original retained':'Transaction saved · verified'}<button class="secondary" data-receipt="${esc(r.id)}">Download receipt ↓</button></div>`; await refresh(); remember(d.customer_id); await say(phrase(`Saved. ${d.name}'s balance is ${money(r.balance)}.`, `हिसाब दर्ज हो गया। ${d.name} का बकाया ${money(r.balance)} है।`, `नोंद झाली. ${d.name} यांची बाकी ${money(r.balance)} आहे.`)); }
async function cancel() { if (draft)
    await api('drafts/' + draft.id + '/cancel', {}); draft = null; clarify = null; $('action').innerHTML = ''; await say(phrase('Cancelled. Nothing was saved.', 'रद्द कर दिया। कुछ दर्ज नहीं हुआ।', 'रद्द केले. कोणतीही नोंद झाली नाही.')); }
function showClarify(r) { let choices = [...(r.candidates || []), ...data.customers.filter(p=>!(r.candidates||[]).some(q=>q.id===p.id))]; $('action').innerHTML = `<div class="draft"><small>NEED A LITTLE CLARIFICATION</small>${r.suggested ? '<p>Possible name match only. Choose or speak the exact customer name.</p>' : ''}<label>Customer<select id="who"><option value="">Select customer</option>${choices.map(p => `<option value="${esc(p.id)}" ${!r.suggested && r.candidates?.length === 1 && r.candidates[0].id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label><label>Action<select id="kind"><option value="credit" ${r.intent === 'credit' ? 'selected' : ''}>Credit</option><option value="repayment" ${r.intent === 'repayment' ? 'selected' : ''}>Repayment</option><option value="balance" ${r.intent === 'balance' ? 'selected' : ''}>Balance query</option><option value="" ${r.intent === 'unknown' ? 'selected' : ''}>Choose action</option></select></label><label>Amount (₹)<input id="amount" inputmode="decimal" value="${r.amount ? r.amount / 100 : ''}" placeholder="Enter exact amount"></label><button class="primary" id="continue">Continue</button><button class="secondary" id="abort">Cancel</button></div>`; $('continue').onclick = () => guard(async () => { let i = $('who').value, k = $('kind').value, a = amountInput($('amount').value); if (!i || !k || k !== 'balance' && !a)
    throw Error('Choose the customer, action and exact amount.'); if (draft)
    await api('drafts/' + draft.id + '/cancel', {}); draft = null; if (k === 'balance') {
    clarify = null;
    $('action').innerHTML = '';
    return answer({ intent: 'balance', customer: data.customers.find(p => p.id === i) });
} await openDraft(i, k, a); }); $('abort').onclick = () => guard(cancel); }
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
    bubble(e.message);
    state('Try again');
}
finally {
    busy = false;
} }
const clean = s => s.toLowerCase().normalize('NFKC').replace(/[०-९]/g, d => String(d.charCodeAt(0)-0x966)).trim().replace(/[!?।]+$|\.$/g, '').trim();
async function submit(text) { return guard(async () => { text = text.trim(); if (!text)
    return; bubble(text, true); $('text').value = ''; state('Understanding…'); let s = clean(text); if (['cancel', 'no', 'nahi', 'नहीं', 'नको', 'नाही', 'रद्द', 'रद्द करा','cancel this entry','cancel transaction','रद्द कर दो'].includes(s) && (draft || clarify))
    return cancel(); if (draft && !clarify && isConfirmation(s)) return confirmDraft(); if (clarify) {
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
    let a = (await api('amount', {text})).amount;
    if (a) {
        let d = draft;
        const replacement = await api('drafts', {customer_id:d.customer_id,kind:d.kind,amount:a});
        try { await api('drafts/' + d.id + '/cancel', {}); } catch(e) {await api('drafts/'+replacement.id+'/cancel',{}); throw e;}
        draft=replacement; showDraft(); return say(phrase(`Confirm ${money(a)} ${d.kind} for ${d.name}?`,`${d.name} के खाते में ${money(a)} की पुष्टि करें?`,`${d.name} यांच्यासाठी ${money(a)} ची पुष्टी करा?`));
    }
    return say(phrase('Confirm, correct the amount or cancel this transaction first.', 'पहले पुष्टि करें, रकम सुधारें या रद्द करें।', 'आधी पुष्टी करा, रक्कम बदला किंवा रद्द करा.'));
} if(/^(undo|reverse|correct) (my |the )?last (transaction|entry)$|^(last transaction undo karo|पिछली एंट्री रद्द करो|शेवटची नोंद रद्द करा)$/.test(s)){const list=data.history.filter(t=>t.can_reverse);if(!list.length)return say('No confirmed non-demo transaction to reverse.');const newest=list[0].created;const tied=list.filter(t=>t.created===newest);if(tied.length!==1){go('history');return say('Multiple recent entries have the same time. Select the exact entry in Activity.');}return beginReverse(list[0].id);} let r = await api('interpret', { text, language: locale(),context_id:activeContext(),use_ai:false }); state(r.source); if(r.contextual) bubble('Using conversation context: '+(r.candidates[0]?.name||'unknown')+'. Verify the customer before confirming.'); if (r.status === 'answer') {
    await answer(r);
    return;
} if (r.status === 'ready') {
    await openDraft(r.customer.id, r.intent, r.amount);
    return;
} if(r.reason==='unsafe')return say(phrase('No transaction proposed. Please give one clear, positive instruction.','कोई लेनदेन प्रस्तावित नहीं है। एक स्पष्ट निर्देश दें।','कोणताही व्यवहार प्रस्तावित नाही. एक स्पष्ट सूचना द्या.')); clarify = r; showClarify(r); return askMissing(r); }); }
$('handsfree').onchange=()=>{if(!$('handsfree').checked)clearTimeout(listenTimer);};
$('newChat').onclick=()=>guard(async()=>{if(draft)await api('drafts/'+draft.id+'/cancel',{});draft=null;clarify=null;remember(null);stopSpeech();$('action').replaceChildren();$('conversation').replaceChildren();$('voiceChoices').replaceChildren();$('voicePreview').hidden=true;$('text').value='';bubble(phrase('New conversation. Tell me what you would like to record.','नई बातचीत। क्या दर्ज करना है?','नवीन संवाद. काय नोंदवायचे आहे?'));state('Ready to listen');});
$('lang').onchange=()=>{if(page==='ledger')render();};
$('command').onsubmit = e => { e.preventDefault(); if (recorder || voiceChecking) return; reviewingVoice=false; $('voiceChoices').replaceChildren(); submit($('text').value); };
$('mute').onclick = () => { muted = !muted; $('mute').textContent = muted ? '🔇' : '🔊'; if (muted)
    stopSpeech(); };
function micUI(on) { recording = on; $('mic').classList.toggle('listening', on); $('micLabel').textContent = on ? 'Tap to stop' : 'Tap to speak'; $('mic').setAttribute('aria-label', on ? 'Stop recording' : 'Start voice recording'); state(on ? 'Listening…' : 'Ready to listen'); }
function browserVoice() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { bubble(phrase('Browser voice is unavailable. Try Chrome or type your command.','ब्राउज़र में आवाज़ उपलब्ध नहीं। Chrome या लिखकर कोशिश करें।','ब्राउझरमध्ये आवाज उपलब्ध नाही. Chrome किंवा लिहून प्रयत्न करा.')); state('Text mode'); return; }
    if (!window.isSecureContext) { bubble('Microphone requires localhost or HTTPS. Open localhost:8000 or type instead.'); return; }
    if(busy || voiceChecking || recorder || reviewingVoice || document.hidden)return;
    const rec = new SR();
    recorder = rec;
    rec.lang = locale();
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 3;
    let finalResult = null, alternatives = [], failed = false;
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
    rec.onerror = e => {if(recorder!==rec)return;
        failed = true;
        const help = {'not-allowed':'Microphone permission denied. Allow it in Chrome site settings.', 'audio-capture':'No microphone detected. Connect or select a microphone.', 'network':'Browser recognition service is unreachable. Check internet or type.', 'no-speech':'No speech detected. Speak closer to the microphone.', 'language-not-supported':'This recognition language is unavailable. Try Hindi or English.'};
        bubble(locale()==='en-IN'?(help[e.error] || ('Microphone: '+ e.error + '. Retry or type.')):phrase('', 'माइक्रोफोन में समस्या है। अनुमति और इंटरनेट जाँचें या लिखें।', 'मायक्रोफोनमध्ये अडचण आहे. परवानगी आणि इंटरनेट तपासा किंवा लिहा.'));
    };
    rec.onend = async () => {
        if(recorder!==rec)return;
        micUI(false); recorder = null;
        if (failed || !finalResult?.text) { if(typeof endSession==='function')endSession();preview.textContent = 'Tap the microphone to retry, or type below.'; return; }
        const transcript = finalResult.text;
        $('text').value = transcript;
        const different=[...new Set(alternatives)].filter(t=>voiceSignature(t)!==voiceSignature(transcript));
        let disagree=different.length>0;
        const low=finalResult.confidence>0&&finalResult.confidence<.70;
        const seq=speechSequence;
        if(disagree&&!low&&!$('reviewVoice').checked){
            voiceChecking=true;state('Understanding…');
            try{
                if(isConfirmation(transcript))disagree=!different.every(isConfirmation);
                else if(!draft&&!onboardingName&&!addingName || (draft&&!draft.reversal_of&&!isConfirmation(transcript))){
                    const amountReply=!!draft||!!(clarify&&nextField(clarify)==='amount');
                    const result=await api('voice/compare',{transcripts:[transcript,...different],context_id:activeContext(),amount_reply:amountReply});
                    disagree=!result.agree;
                }
            }catch(_){disagree=true;}finally{voiceChecking=false;}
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
                    button.onclick=()=>{ $('text').value=text; $('text').focus(); };
                    options.append(button);
                }
                $('voiceChoices').append(options);
            }
            return;
        }
        preview.textContent = 'Heard: ' + transcript;
        reviewingVoice=false;submit(transcript);
    };
    try { rec.start(); } catch (e) { recorder = null; micUI(false); bubble('Could not start microphone. Retry or type.'); }
}
$('mic').onclick = () => {
    if (busy || voiceChecking) return;
    reviewingVoice=false;stopSpeech();
    if (recorder) { try { recorder.stop(); } catch(e) {} return; }
    $('text').value='';
    browserVoice();
};
const applyTheme=mode=>{document.documentElement.dataset.theme=mode;localStorage.setItem('hb-theme',mode);};
applyTheme(localStorage.getItem('hb-theme')==='dark'?'dark':'light');
$('theme').onclick=()=>applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');
$('export').onclick=()=>{const cell=value=>{let str=String(value??'');if(/^[\s]*[=+@-]|^[\t\r\n]/.test(str))str="'"+str;return '"'+str.replaceAll('"','""')+'"';};const rows=[['Date (IST)','Customer','Type','Amount INR','Note','Original entry ID'],...data.history.map(t=>[t.created,t.name,t.kind,(t.amount/100).toFixed(2),t.note,t.reversal_of||''])];const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='hisabbol-ledger.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
(async () => { try {
    const config = await api('config');
    $('provider').hidden = true;
    await refresh();
} catch (e) {
    $('provider').hidden = false;
    $('provider').textContent = 'Backend unavailable';
    bubble(e.message);
} })();

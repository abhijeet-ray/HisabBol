/* V7 voice orchestration. No external AI service; all financial writes use the V6 draft API. */
const sandbox=location.pathname.startsWith('/sandbox/');
let sessionActive=false, sessionEntries=0, sessionCollected=0, noticeTimer, lastClosing=null, flowAt=0;
const localizedKind=k=>k==='credit'?tr('Credit','उधार','उधारी'):k==='repayment'?tr('Repayment','भुगतान','भरणा'):tr('Balance','बकाया','बाकी');
function notify(message){$('notice').textContent=message;$('notice').hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{$('notice').hidden=true;},4500);}
const baseBubble=bubble;
bubble=function(s,user=false){baseBubble(s,user);while($('conversation').children.length>24)$('conversation').firstElementChild.remove();};
function updateCurrentTurn(){
 const log=$('conversation'), last=log.lastElementChild, heard=[...log.children].reverse().find(e=>e.classList.contains('user'));
 const reply=$('lastReply'), input=$('lastHeard');
 input.hidden=true; input.textContent=heard?heard.textContent:'';
 reply.textContent=last&&!last.classList.contains('user')?last.textContent:'';
 const heading=$('action').querySelector('h2');
 const d=draft, normalConfirm=d&&!d.reversal_of?phrase(`Confirm ${money(d.amount)} ${d.kind} for ${d.name}?`,`${d.name} के खाते में ${money(d.amount)} ${d.kind === 'credit' ? 'उधार जोड़ दूँ' : 'जमा कर दूँ'}?`,`${d.name} यांच्या खात्यात ${money(d.amount)} ${d.kind === 'credit' ? 'उधारी नोंदवू' : 'जमा करू'} का?`):'';
 const success=$('action').querySelector('.flowcard.success');
 const savedReply=success&&/^(Saved\.|हिसाब दर्ज हो गया।|नोंद झाली\.)/.test(reply.textContent);
 reply.hidden=(!!$('action').querySelector('.flowcard')&&!!clarify&&reply.textContent===question(clarify))||!reply.textContent||(heading&&heading.textContent.trim()===reply.textContent.trim())||(normalConfirm===reply.textContent&&!!$('confirm'))||!!savedReply;
 $('currentTurn').hidden=input.hidden&&reply.hidden;
 const active=!!draft||!!clarify||!!$('action').querySelector('.flowcard');
 $('liveIntro').hidden=active;
 if(active)$('liveIntro').open=false;
}
const turnObserver=new MutationObserver(updateCurrentTurn);
turnObserver.observe($('conversation'),{childList:true});turnObserver.observe($('action'),{childList:true,subtree:true});updateCurrentTurn();

function abortMic(){reviewingVoice=false;releaseRecognition();stopSpeech();state(restingVoiceState());}
function updateSession(){const t=$('liveToggle');t.setAttribute('aria-pressed',String(sessionActive));t.textContent=sessionActive?tr('■ End session','■ सत्र बंद करें','■ सत्र बंद करा'):tr('▶ Khata Live','▶ खाता लाइव','▶ खाते लाइव्ह');$('sessionStats').hidden=!sessionActive;$('sessionStats').textContent=tr(`${sessionEntries} session entries · ${money(sessionCollected)} collected`,`${sessionEntries} सत्र एंट्री · ${money(sessionCollected)} जमा`,`${sessionEntries} सत्र नोंदी · ${money(sessionCollected)} जमा`);}
function endSession(){sessionActive=false;$('handsfree').checked=false;abortMic();updateSession();}
function focusFlowHeading(id){
    const heading=$(id);
    heading.focus({preventScroll:true});
    heading.scrollIntoView({block:innerWidth<=900?'start':'nearest',behavior:'instant'});
}
const oldGo=go;
let navigationGeneration=0;
go=function(p){
    if(p==='voice'){revealAssistant();return;}
    const generation=++navigationGeneration;
    if(p!==page){abortMic();$('voicePreview').hidden=true;$('voiceChoices').replaceChildren();}
    oldGo(p);
    window.scrollTo(0,0);
    if(p==='inventory')refreshInventory(generation,data);
};
async function refreshInventory(generation,viewData){
    try{
        const snapshot=await api('dashboard',undefined,AbortSignal.timeout(voiceTimeouts.comparison));
        if(generation!==navigationGeneration||page!=='inventory'||data!==viewData)return;
        data.inventory=snapshot.inventory;
        render();
    }catch(_){
        if(generation!==navigationGeneration||page!=='inventory'||data!==viewData)return;
        const status=$('inventoryStatus');
        status.textContent=phrase('Stock refresh failed. Reopen Inventory to retry.',
            'स्टॉक ताज़ा नहीं हुआ। फिर से Inventory खोलें।','साठा अद्ययावत झाला नाही. पुन्हा साठा उघडा.');
        status.hidden=false;
    }
}
revealAssistant=function(){
    const panel=$('voiceStudio');
    panel.focus({preventScroll:true});
    const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    panel.scrollIntoView({block:innerWidth<=900?'start':'nearest',behavior:reduce?'instant':'auto'});
};
$('voiceJump').onclick=()=>revealAssistant();
$('dockMic').onclick=()=>{revealAssistant();$('mic').click();};
$('voiceSettings').onclick=()=>{abortMic();$('voicePrefs').showModal();};$('closePrefs').onclick=()=>$('voicePrefs').close();
$('voicePrefs').addEventListener('close',()=>$('voiceSettings').focus());
$('liveToggle').onclick=()=>{if(sessionActive){endSession();return;}sessionActive=true;sessionEntries=0;sessionCollected=0;$('handsfree').checked=true;reviewingVoice=false;updateSession();if(!recorder&&!busy&&!voiceChecking){stopSpeech();browserVoice();}};
$('handsfree').addEventListener('change',()=>{if(!$('handsfree').checked){endSession();}else{sessionActive=true;sessionEntries=0;sessionCollected=0;updateSession();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)endSession();});
const oldState=state;
state=function(s){oldState(s);const d=document.querySelector('.assistant');if(s.includes('Clarification'))d.dataset.state='clarifying';if(s.includes('Review'))d.dataset.state='review';};
function localizeLive(){ $('liveGreeting').textContent=tr('Namaste! How can I help?','नमस्ते! मैं कैसे मदद करूँ?','नमस्कार! मी कशी मदत करू?');$('liveHint').textContent=tr('Speak naturally or choose a quick action.','बोलें या कोई काम चुनें।','बोला किंवा काम निवडा.');updateSession();}
const lastLang=$('lang').onchange;$('lang').onchange=()=>{lastLang();localizeLive();};
const oldMic=browserVoice;
browserVoice=function(){if(document.hidden||!$('mic').getClientRects().length)return;oldMic();};
const briefingCommands={
    daily:/^(?:aaj mer[ei] dukaan ka haal batao|aaj ka business summary batao|aaj dukaan ki kya situation hai|show hisabpulse|आज दुकान की क्या स्थिति है|आज दुकानाची स्थिती काय आहे|how is my business doing today|give me today's business summary|आज का हिसाब बताओ|आजचा हिशोब सांग|आजचा हिशोब सांगा)$/,
    sales:/^(?:aaj kya(?: kya)? becha|what did (?:i|we) sell today|today'?s sales|आज क्या(?: क्या)? बेचा|आज काय(?: काय)? विकले|आज काय विकलं)$/,
    bestsellers:/^(?:sabse (?:zyada|jyada) kya bika|what sold the most|best[- ]selling products|सबसे (?:ज़्यादा|ज्यादा|अधिक) क्या बिका|सर्वात जास्त काय विकले|सगळ्यात जास्त काय विकलं)$/,
    stock:/^(?:kitna stock bacha hai|kitn[ae] packets? (?:baaki|baki|bache) (?:hai|hain)|remaining stock|कितना स्टॉक बचा है|किती साठा शिल्लक आहे)$/,
    lowstock:/^(?:kaunsa stock kam hai|kya(?: kya)? khatam hone wala hai|low stock|out of stock products|what(?: stock)? is running low|कौन सा स्टॉक कम है|क्या(?: क्या)? खत्म होने वाला है|कोणता माल कमी आहे)$/,
    restock:/^(?:kal kya mangwana chahiye|what should i (?:restock|order tomorrow)|restock(?:ing)? (?:cost|recommendations)|कल क्या मंगवाना चाहिए|स्टॉक मंगाने में कितने पैसे लगेंगे|उद्या कोणता माल मागवू|माल मागवायला किती खर्च येईल)$/,
    actions:/^(?:aaj mujhe kya karna chahiye|what should i do today|आज मुझे क्या करना चाहिए|आज मी काय करावे|आज काय करू)$/,
    credit:/^(?:how much credit did i give today|aaj kitna udhaar diya|आज कितना उधार दिया|आज किती उधारी दिली)$/,
    collected:/^(?:how much (?:repayment )?did i collect today|aaj kitni vasooli hui|आज कितनी वसूली हुई|आज किती भरणा मिळाला)$/,
    highest:/^(?:who has the highest outstanding balance|who owes (?:me )?the most|sabse jyada udhaar kiska hai|सबसे ज्यादा उधार किसका है|सर्वात जास्त उधारी कोणाची)$/,
    promises:/^(?:which payment promises are due today|aaj kaun se payment promises due hain|आज कौन से भुगतान वादे बाकी हैं|आज कोणती भरण्याची वचने आहेत)$/,
    outstanding:/^(?:what is my total outstanding balance|aaj kul kitna baaki hai|कुल कितना बकाया है|एकूण किती बाकी आहे)$/,
    priorities:/^(?:which customers (?:should i follow up with|require follow[- ]up)|kin grahakon se follow up karun|किन ग्राहकों से संपर्क करूँ|कोणत्या ग्राहकांचा पाठपुरावा करू)$/
};
function briefingIntent(text){
    return Object.keys(briefingCommands).find(key=>briefingCommands[key].test(text));
}
function businessRows(report,topic){
    const rows=[];
    const add=(en,hi,mr,value)=>rows.push([tr(en,hi,mr),String(value)]);
    const includes=(...topics)=>topic==='daily'||topics.includes(topic);
    if(includes('credit'))add('Credit recorded today','आज दर्ज उधार','आज नोंदवलेली उधारी',money(report.credit));
    if(includes('collected'))add('Repayments recorded today','आज दर्ज भुगतान','आज नोंदवलेला भरणा',money(report.collected));
    if(includes('credit','collected')&&!report.entries_today)
        add('Daily activity','आज की गतिविधि','आजची नोंद',tr('No entries today','आज कोई एंट्री नहीं','आज नोंद नाही'));
    if(includes('outstanding')){
        add('Total outstanding credit','कुल बकाया उधार','एकूण थकीत उधारी',money(report.outstanding));
        add('Customers with a balance','बकाया वाले ग्राहक','बाकी असलेले ग्राहक',report.outstanding_customers);
    }
    if(topic==='highest')
        add('Highest outstanding balance','सबसे ज्यादा बकाया','सर्वाधिक बाकी',
            report.highest ? report.highest.name+' — '+money(report.highest.balance) :
                tr('No outstanding balances','कोई बकाया नहीं','बाकी नाही'));
    if(includes('promises')){
        add('Open promises due today','आज देय खुले भुगतान वादे','आज देय खुली भरणा वचने',
            report.due_count ? report.due_count+' — '+money(report.due_amount) :
                tr('None due today','आज कोई वादा देय नहीं','आज देय वचन नाही'));
        if(topic==='promises'&&report.due_count)
            add('Largest promises due today','आज के सबसे बड़े देय वादे','आजची सर्वात मोठी देय वचने',
                report.due_promises.map(p=>p.name+' — '+money(p.amount)).join('; '));
    }
    if(includes('priorities')){
        const list=topic==='daily'?report.priorities.slice(0,1):report.priorities;
        add('Follow-up: credit older than 30 days','संपर्क: 30 दिन से पुराना उधार','पाठपुरावा: 30 दिवसांपेक्षा जुनी उधारी',
            list.length ? list.map(p=>p.name+' — '+money(p.aged)).join('; ') :
                tr('No reconciled balances match','कोई सत्यापित बकाया नहीं मिला','जुळणारी बाकी सापडली नाही'));
    }
    if(includes('sales','bestsellers')){
        const items=topic==='bestsellers'?report.itemized_sales.slice(0,1):report.itemized_sales;
        if(topic!=='bestsellers')
            add('Itemized credit sales today','आज उत्पाद उधार बिक्री','आजची उत्पादननिहाय उधार विक्री',money(report.itemized_total));
        if(items.length)
            for(const item of items)add(item.name,item.name,item.name,item.quantity+' × · '+money(item.value));
        else add('Product sales','उत्पादों की बिक्री','उत्पादनांची विक्री',
            tr('No itemized sales recorded today. Older ledger entries have no product detail.',
                'आज उत्पादवार बिक्री दर्ज नहीं हुई। पुराने उधार में उत्पाद की जानकारी नहीं है।',
                'आज उत्पादननिहाय विक्री नोंदली नाही. जुन्या उधारीत उत्पादनाचा तपशील नाही.'));
    }
    const shortage=report.inventory.filter(p=>p.reorder).sort((a,b)=>(a.stock>0)-(b.stock>0)||b.reorder-a.reorder);
    if(topic==='stock'||topic==='lowstock'){
        const items=topic==='stock'?report.inventory:shortage;
        for(const p of items)add(p.name,p.name,p.name,p.stock+' '+tr('in stock','स्टॉक में','साठ्यात'));
        if(!items.length)add('Stock','स्टॉक','साठा',tr('No stock alerts.','कोई स्टॉक चेतावनी नहीं।','साठ्याची सूचना नाही.'));
    }
    if(includes('restock')){
        for(const p of shortage)add(p.name,p.name,p.name,
            tr('Buy suggestion: ','सुझाई खरीद: ','सुचवलेली खरेदी: ')+p.reorder+' · '+(p.reorder_cost===null?tr('cost unknown','मूल्य उपलब्ध नहीं','दर उपलब्ध नाही'):money(p.reorder_cost)));
        if(shortage.length)add('Estimated restock total','अनुमानित कुल खरीद','अंदाजित एकूण खरेदी',money(shortage.reduce((sum,p)=>sum+p.reorder_cost,0)));
        else add('Restock','खरीद','खरेदी',tr('All products meet their minimum stock.','सभी उत्पाद न्यूनतम स्टॉक पर हैं।','सर्व उत्पादने किमान साठ्यावर आहेत.'));
    }
    if(includes('actions','promises')){
        add('Overdue open promises','समय से बकाया भुगतान वादे','मुदत उलटलेली खुली वचने',
            report.overdue_count ? report.overdue_count+' — '+money(report.overdue_amount) :
                tr('None overdue','कोई वादा बकाया नहीं','मुदत उलटलेले वचन नाही'));
        for(const promise of report.overdue_promises.slice(0,topic==='daily'?1:3))
            add('Review overdue promise','बकाया वादे की जाँच करें','थकीत वचन तपासा',
                promise.name+' — '+money(promise.amount)+' ('+promise.due+')');
        if(topic!=='promises'&&report.priorities.length)
            add('Follow up on aged credit','पुराने उधार के लिए संपर्क करें','जुन्या उधारीचा पाठपुरावा करा',
                report.priorities[0].name+' — '+money(report.priorities[0].aged));
        else if(topic!=='promises'&&report.highest)
            add('Review the largest outstanding account','सबसे बड़ा बकाया खाता देखें','सर्वाधिक बाकी असलेले खाते तपासा',
                report.highest.name+' — '+money(report.highest.balance));
        else if(topic==='actions'&&!report.overdue_count)
            add('Collection priorities','वसूली की प्राथमिकताएँ','वसुलीचे प्राधान्य',tr(
                'No overdue promises or outstanding credit to review.',
                'समीक्षा के लिए कोई बकाया वादा या उधार नहीं है।',
                'तपासण्यासाठी थकीत वचन किंवा उधारी नाही.'));
    }
    return rows;
}
async function showBusinessBriefing(topic){
    endSession();
    const report=await api('briefing',undefined,AbortSignal.timeout(voiceTimeouts.comparison));
    const rows=[[tr('Ledger date','हिसाब की तारीख','हिशोबाची तारीख'),report.date+' IST'],...businessRows(report,topic)];
    const title=topic==='daily'||['sales','bestsellers','stock','lowstock','restock','actions'].includes(topic)?'HisabPulse':tr('Business briefing','व्यापार का सारांश','व्यवसायाचा सारांश');
    return renderBriefing(title,rows);
}
function renderBriefing(title,rows){
    const spoken=rows.map(([label,value])=>label+': '+value+'.').join(' ');
    const panel=$('businessBriefing');
    panel.innerHTML=`<h2 id="briefingTitle" tabindex="-1">${esc(title)}</h2>
        ${rows.map(([label,value])=>`<div class="line"><span>${esc(label)}</span><b>${esc(value)}</b></div>`).join('')}
        <div class="flowrow"><button class="secondary" id="replayBriefing">${tr('Listen again','फिर सुनें','पुन्हा ऐका')}</button>
        <button class="secondary" id="stopBriefing">${tr('Stop speech','आवाज़ रोकें','आवाज थांबवा')}</button></div>`;
    panel.hidden=false;
    $('replayBriefing').onclick=()=>guard(()=>{endSession();return say(spoken);});
    $('stopBriefing').onclick=()=>{endSession();state(restingVoiceState());};
    if(!draft&&!clarify)focusFlowHeading('briefingTitle');
    return say(spoken);
}
function advisorCandidate(text){
    return /^(?:what if|suppose|imagine|hypothetically|if|agar|अगर|यदि|जर)(?:\s|$)/.test(text)||
        /^(?:what should i restock with a budget|plan restocking with|mere paas|मेरे पास|माझ्याकडे|stock ka budget|स्टॉक का बजट|साठ्याचे बजेट|how would collecting|hisabrecover|how can collections help fund restocking|who should i follow up with to restock|baki vasooli se stock kaise mangwau|बकाया वसूली से स्टॉक कैसे मंगवाऊँ|वसुलीतून साठा कसा भरू|kitne paise lagenge stock mangwane mei?n?|how much will it cost to restock)/.test(text)||
        /^(?:स्टॉक मंगाने में कितने पैसे लगेंगे|माल मागवायला किती खर्च येईल)$/.test(text);
}
async function showAdvisor(text){
    endSession();
    const report=await api('advisor',{text},AbortSignal.timeout(voiceTimeouts.comparison));
    const rows=[];
    const add=(en,hi,mr,value)=>rows.push([tr(en,hi,mr),String(value)]);
    let title='HisabPlan';
    if(report.simulation)add('What-if simulation','काल्पनिक अनुमान','काल्पनिक अंदाज',
        tr('No transaction or stock change.','कोई लेनदेन या स्टॉक में बदलाव नहीं।','व्यवहार किंवा साठ्यात बदल नाही.'));
    if(report.kind==='unsupported'){
        add('Ask about a restock budget, a customer payment, or selling a catalogue item',
            'खरीद बजट, ग्राहक भुगतान या सूची से सामान की बिक्री पूछें',
            'खरेदी बजेट, ग्राहकाचा भरणा किंवा यादीतील उत्पादनाची विक्री विचारा',
            tr('No changes made.','कोई बदलाव नहीं।','बदल केला नाही.'));
    }
    if(report.kind==='customer_needed')
        add('Say the exact customer name','ग्राहक का पूरा नाम कहें','ग्राहकाचे पूर्ण नाव सांगा',
            tr('Customer was not uniquely identified.','ग्राहक की पक्की पहचान नहीं हुई।','ग्राहकाची निश्चित ओळख झाली नाही.'));
    if(report.kind==='payment'){
        add('Customer','ग्राहक','ग्राहक',report.name);
        add('Current outstanding','वर्तमान बकाया','सध्याची बाकी',money(report.balance));
        if(report.projected_balance===null)
            add('Payment exceeds the balance or is zero','भुगतान शून्य है या बकाया से अधिक है','भरणा शून्य किंवा बाकीपेक्षा अधिक आहे',money(report.amount));
        else add('Outstanding if payment arrives','भुगतान मिलने पर बकाया','भरणा मिळाल्यास बाकी',money(report.projected_balance));
    }
    if(report.kind==='sale'){
        add('Recorded stock today','वर्तमान स्टॉक','सध्याचा साठा',report.product+' · '+report.stock);
        if(report.projected_stock===null)
            add('Not enough stock for the simulated quantity','अनुमानित मात्रा के लिए स्टॉक कम है','अंदाजित संख्येसाठी साठा कमी आहे',report.quantity);
        else {
            add('Stock after simulated sale','अनुमानित बिक्री के बाद स्टॉक','अंदाजित विक्रीनंतर साठा',report.projected_stock);
            add('Simulated sale value','अनुमानित बिक्री मूल्य','अंदाजित विक्री मूल्य',money(report.sale_value));
        }
    }
    if(report.kind==='recover'){
        title='HisabRecover';
        add('Known restock cost','ज्ञात खरीद खर्च','ज्ञात खरेदी खर्च',money(report.estimate));
        add('Payments recorded today','आज दर्ज भुगतान','आज नोंदवलेला भरणा',money(report.collected));
        for(const p of report.candidates){
            const reason={
                overdue:tr('Review overdue promise','बकाया वादा देखें','थकीत वचन तपासा'),
                aged:tr('Follow up on aged credit','पुराने उधार के लिए संपर्क करें','जुन्या उधारीचा पाठपुरावा करा'),
                outstanding:tr('Review outstanding credit','बकाया उधार देखें','थकीत उधारी तपासा')
            }[p.reason];
            rows.push([reason,p.name+' · '+money(p.amount)]);
        }
    }
    if(report.kind==='recover'||report.kind==='payment')
        add('Funding is conditional','खरीद की रकम सशर्त है','खरेदीची रक्कम सशर्त आहे',tr(
            'Outstanding credit is not cash. Use these funds only if received; collection is not guaranteed.',
            'बकाया उधार नकद नहीं है। रकम मिलने पर ही उपयोग करें; वसूली तय नहीं है।',
            'थकीत उधारी म्हणजे रोख रक्कम नाही. पैसे मिळाल्यावरच वापरा; वसुलीची हमी नाही.'));
    if(report.plan){
        const plan=report.plan;
        if(plan.budget!==null)
            add(report.kind==='recover'||report.kind==='payment'?'Budget if collected':'Budget',
                'खरीद बजट','खरेदी बजेट',money(plan.budget));
        for(const p of plan.items)rows.push([p.name,p.quantity+' × · '+money(p.cost)]);
        add('Estimated purchase cost','अनुमानित खरीद खर्च','अंदाजित खरेदी खर्च',money(plan.estimated_cost));
        if(plan.remaining!==null)add('Remaining budget','शेष बजट','उरलेले बजेट',money(plan.remaining));
        if(plan.unmet.length)
            add('Unmet stock needs','बाकी स्टॉक जरूरतें','बाकी साठा गरज',
                plan.unmet.map(p=>p.name+' '+p.quantity+' ('+(p.reason==='missing_cost'?
                    tr('cost unknown','खरीद मूल्य उपलब्ध नहीं','खरेदी दर उपलब्ध नाही'):
                    tr('budget limit','बजट सीमा','बजेट मर्यादा'))+')').join(' · '));
        else if(!plan.items.length)add('Stock meets minimum levels','स्टॉक न्यूनतम स्तर पर है','साठा किमान पातळीवर आहे','✓');
    }
    if(report.simulation)title='HisabWhatIf';
    return renderBriefing(title,rows);
}
let proofContext=null;
function proofCandidate(text){
    return /^(?:check physical stock|verify (?:my )?stock|mera stock verify karo|hisabproof|explain(?:\s|$)|(?:correct(?: the)? count|count correction|ginti sudharo|गिनती सुधारो|मोजणी दुरुस्त करा)(?:\s|$))|(?:stock check karo|स्टॉक चेक करो|साठा तपासा|ka stock itna kaise hua|ka itna udhaar kaise hua|का इतना उधार कैसे हुआ|चा साठा कसा झाला)$/.test(text);
}
async function showProof(text){
    endSession();
    const report=await api('proof',{text,product_context:proofContext},AbortSignal.timeout(voiceTimeouts.comparison));
    const rows=[];
    const add=(en,hi,mr,value)=>rows.push([tr(en,hi,mr),String(value)]);
    if(report.kind==='count'){
        proofContext=report.id;
        add('Product checked','जाँचा गया उत्पाद','तपासलेले उत्पादन',report.name);
        add('Expected quantity','दर्ज मात्रा','नोंदलेले प्रमाण',report.expected);
        add('Physical count reported','बताई गई गिनती','सांगितलेली मोजणी',report.reported);
        add('Matching products','मेल खाते उत्पाद','जुळणारी उत्पादने',Number(report.difference===0));
        add('Products to verify','फिर जाँचने वाले उत्पाद','पुन्हा तपासायची उत्पादने',Number(report.difference!==0));
        if(report.difference){
            add('Difference (reported − recorded)','अंतर (बताया − दर्ज)','फरक (सांगितलेले − नोंदलेले)',report.difference);
            add('Next action','अगला काम','पुढील कृती',tr('Recount and review recent sales.','फिर गिनें और हाल की बिक्री देखें।','पुन्हा मोजा आणि अलीकडील विक्री तपासा.'));
        }
        add('Correct the count by voice','बोलकर गिनती सुधारें','बोलून मोजणी दुरुस्त करा',
            tr('Say “Correct count to 18” with the updated number.','सही संख्या के साथ “गिनती सुधारो 18” कहें।','योग्य संख्येसह “मोजणी दुरुस्त करा 18” म्हणा.'));
    }else if(report.kind==='stock'){
        add('Recorded stock','दर्ज स्टॉक','नोंदलेला साठा',report.name+' · '+report.expected);
        add('Units in linked sales','जुड़ी बिक्री की मात्रा','जोडलेल्या विक्रीतील संख्या',report.units_sold);
        add('Units restored by reversals','उलटी एंट्री से लौटी मात्रा','उलट नोंदींनी परत आलेली संख्या',report.units_restored);
    }else if(report.kind==='customer'){
        add('Current outstanding','वर्तमान बकाया','सध्याची बाकी',report.name+' · '+money(report.balance));
        add('Recorded opening balance','दर्ज शुरुआती बकाया','नोंदलेली सुरुवातीची बाकी',report.opening===null?
            tr('No separate opening entry recorded.','शुरुआती बकाया अलग से दर्ज नहीं है।','सुरुवातीची बाकी स्वतंत्र नोंदलेली नाही.'):money(report.opening));
        add('Other recorded credits','अन्य दर्ज उधार','इतर नोंदवलेली उधारी',money(report.credit));
        add('Recorded repayments','दर्ज भुगतान','नोंदवलेला भरणा',money(report.payments));
        add('Net reversal adjustment','उलटी एंट्री का कुल असर','उलट नोंदींचा एकूण परिणाम',money(report.adjustments));
    }else if(report.kind==='product_needed'||report.kind==='customer_needed'){
        add('Say the exact catalogue product or customer name','सूची का सही उत्पाद या पूरा ग्राहक नाम कहें','यादीतील अचूक उत्पादन किंवा पूर्ण ग्राहक नाव सांगा',
            tr('No unique match found.','एक पक्का मेल नहीं मिला।','एक निश्चित जुळणी आढळली नाही.'));
    }else{
        add('Give one product and a whole physical count','एक उत्पाद और उसकी पूरी गिनती बताएं','एक उत्पादन आणि त्याची पूर्णांक मोजणी सांगा',
            tr('Try “Check physical stock: 17 biscuit packets.”','कहें “Biscuit ke 17 packet hain, stock check karo.”','म्हणा “बिस्किटचे 17 पाकिटे आहेत, साठा तपासा.”'));
    }
    for(const row of report.evidence||[]){
        const label=row.reversal?tr('Reversal','उलटी एंट्री','उलट नोंद'):
            row.opening?tr('Opening entry','शुरुआती एंट्री','सुरुवातीची नोंद'):localizedKind(row.kind);
        add(label,label,label,row.date+' · #'+row.ref+' · '+money(row.amount)+
            (row.units===null?'':' · '+row.units+' × '+row.product));
    }
    if(report.kind==='stock'||report.kind==='count')
        add('Evidence scope','उपलब्ध रिकॉर्ड','उपलब्ध नोंदी',tr(
            'Only linked sales and reversals are traceable here. Earlier stock movements and physical losses are not inferred.',
            'यहाँ केवल जुड़ी बिक्री और उलटी एंट्री दिखती हैं। पुरानी स्टॉक आवाजाही या घाटे का अनुमान नहीं लगाया गया है।',
            'इथे फक्त जोडलेल्या विक्री व उलट नोंदी दिसतात. जुन्या साठ्यातील बदल किंवा नुकसान गृहीत धरलेले नाही.'));
    if(report.kind==='customer')
        add('Evidence scope','उपलब्ध रिकॉर्ड','उपलब्ध नोंदी',report.count?tr(
            'The latest recorded entries are shown. Activity outside this ledger is unavailable.',
            'नवीनतम दर्ज एंट्री दिखाई गई हैं। इस खाते के बाहर की जानकारी उपलब्ध नहीं है।',
            'अलीकडील नोंदी दाखवल्या आहेत. या खात्याबाहेरील व्यवहार उपलब्ध नाहीत.'):tr(
            'No transactions recorded for this customer.','इस ग्राहक की कोई एंट्री नहीं है।','या ग्राहकाची कोणतीही नोंद नाही.'));
    return renderBriefing('HisabProof',rows);
}
let purchaseBriefingAt=0;
const previousSubmit=submit;
const previousCancel=cancel;
cancel=async function(){flowAt=0;await previousCancel();$('typeDictate').focus();};
const newChatHandler=$('newChat').onclick;$('newChat').onclick=()=>{endSession();flowAt=0;purchaseBriefingAt=0;proofContext=null;newChatHandler();if($('voicePrefs').open)$('voicePrefs').close();$('liveIntro').hidden=false;$('historyDrawer').open=false;};
function known(r){const p=!r.suggested&&r.candidates?.length===1?r.candidates[0]:null;return `<div class="flowknown">${p?`<span>✓ ${esc(p.name)}</span>`:''}${['credit','repayment','balance'].includes(r.intent)?`<span>✓ ${localizedKind(r.intent)}</span>`:''}${r.amount?`<span>✓ ${money(r.amount)}</span>`:''}</div>`;}
function nextField(r){if(r.reason==='date')return 'date';if(!['credit','repayment','balance'].includes(r.intent))return 'intent';if(r.suggested||r.candidates?.length!==1)return 'customer';if(r.intent!=='balance'&&!r.amount)return 'amount';return 'ready';}
function question(r){switch(nextField(r)){case 'date':return tr('Only today’s transactions can be recorded. Record today or cancel?', 'केवल आज की तारीख में दर्ज कर सकते हैं। आज दर्ज करें या रद्द करें?', 'फक्त आजच्या तारखेला नोंद करता येते. आज नोंदवायची की रद्द करायची?');case 'intent':return tr('Was this credit, a payment received, or a balance check?','उधार देना है, मिला हुआ भुगतान दर्ज करना है, या बकाया देखना है?','उधारी द्यायची, मिळालेले पैसे नोंदवायचे, की बाकी पाहायची?');case 'customer':return tr('Whose account?','किसका हिसाब?','कोणाचा हिशोब?');case 'amount':{const n=r.candidates[0].name;return tr('Enter one positive rupee amount for '+n+' (for example ₹150.50).',n+' के लिए रुपये में एक सही रकम दें, जैसे ₹150.50।',n+' यांच्यासाठी रुपयांत एक योग्य रक्कम द्या, उदा. ₹150.50.');}default:return tr('Review the entry','एंट्री जाँचें','नोंद तपासा');}}
function buttonsHTML(choices){return `<div class="flowchoices">${choices.map(([key,label])=>`<button data-flow-choice="${esc(key)}">${esc(label)}</button>`).join('')}</div>`;}
function keypadHTML(){return `<input class="amountfield" id="flowAmount" inputmode="decimal" autocomplete="off" placeholder="₹ 0" aria-label="Amount (₹)"><div class="quickvalues">${[100,200,500,1000].map(n=>`<button class="secondary" data-flow-value="${n}">₹${n}</button>`).join('')}</div><details class="keypad-drawer"><summary>${tr('Open numeric keypad','नंबर कीपैड खोलें','अंक कीपॅड उघडा')}</summary><div class="keypad">${['1','2','3','4','5','6','7','8','9','.','0','⌫'].map(k=>`<button data-key="${k}">${k}</button>`).join('')}</div></details><button class="primary" id="flowContinue">${tr('Review entry','एंट्री जाँचें','नोंद तपासा')}</button>`;}
showClarify=function(r){$('liveIntro').hidden=true;flowAt=Date.now();const stage=nextField(r);let fields='';if(stage==='date')fields=buttonsHTML([['today',tr('Record today','आज दर्ज करें','आज नोंदवा')]]);if(stage==='intent')fields=buttonsHTML(['credit','repayment','balance'].map(k=>[k,localizedKind(k)]));if(stage==='customer'){const choices=[...(r.candidates||[]),...data.customers.filter(p=>!(r.candidates||[]).some(x=>x.id===p.id))];fields=`<input id="flowSearch" placeholder="${tr('Search customer','ग्राहक खोजें','ग्राहक शोधा')}" aria-label="${tr('Search customer','ग्राहक खोजें','ग्राहक शोधा')}">${buttonsHTML(choices.map(p=>[p.id,p.name]))}`;}if(stage==='amount')fields=keypadHTML();$('action').innerHTML=`<div class="flowcard" role="group" aria-labelledby="clarificationTitle">${known(r)}<h2 id="clarificationTitle" tabindex="-1">${esc(question(r))}</h2>${r.suggested?`<p>${tr('Possible match. Please choose the correct person.','संभावित नाम। सही ग्राहक चुनें।','संभाव्य नाव. योग्य ग्राहक निवडा.')}</p>`:''}${fields}<button id="abort" class="secondary">${tr('Cancel','रद्द करें','रद्द करा')}</button></div>`;$('abort').onclick=()=>{endSession();return guard(cancel);};if($('flowSearch'))$('flowSearch').oninput=e=>{for(const b of $('action').querySelectorAll('[data-flow-choice]'))b.hidden=!clean(b.textContent).includes(clean(e.target.value));};if($('flowContinue')){$('flowAmount').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('flowContinue').click();}};$('flowContinue').onclick=()=>guard(async()=>{const a=amountInput($('flowAmount').value);if(!a)return say(tr('Enter one positive amount.','एक सही रकम दें।','एक योग्य रक्कम द्या.'));clarify.amount=a;return advance();});}focusFlowHeading('clarificationTitle');};
askMissing=function(r){state('Clarification needed');return say(question(r));};
async function advance(){const r=clarify;if(!r)return;const field=nextField(r);if(field!=='ready'){showClarify(r);return askMissing(r);}if(draft&&r.reason==='edit'&&r.intent===draft.kind&&r.candidates[0]?.id===draft.customer_id){try{draft=await draftAction('drafts/'+draft.id+'/correct',{amount:r.amount});}catch(error){r.amount=null;showClarify(r);throw error;}clarify=null;showDraft();return say(tr('Review the corrected amount before confirming.','बदली हुई रकम जाँचें, फिर पुष्टि करें।','बदललेली रक्कम तपासा आणि मग पुष्टी करा.'));}if(draft){await api('drafts/'+draft.id+'/cancel',{});draft=null;}if(r.intent==='balance'){const customer=data.customers.find(p=>p.id===r.candidates[0].id);clarify=null;$('action').replaceChildren();return answer({intent:'balance',customer});}try{await openDraft(r.candidates[0].id,r.intent,r.amount);}catch(e){clarify=r;clarify.amount=null;showClarify(r);await say(e.message);}}
function selectFlow(value){return guard(async()=>{if(!clarify)return;const r=clarify,field=nextField(r);if(field==='date'&&value==='today')r.reason=null;else if(field==='intent'&&['credit','repayment','balance'].includes(value))r.intent=value;else if(field==='customer'){const p=data.customers.find(p=>p.id===value);if(!p)return;r.candidates=[p];r.suggested=false;}else return;return advance();});}
$('action').addEventListener('click',e=>{const b=e.target.closest('[data-flow-choice],[data-key],[data-flow-value]');if(!b)return;if(b.dataset.flowChoice)selectFlow(b.dataset.flowChoice);else if($('flowAmount')){const a=$('flowAmount');if(b.dataset.flowValue)a.value=b.dataset.flowValue;else{const k=b.dataset.key;if(k==='⌫')a.value=a.value.slice(0,-1);else if(!(k==='.'&&a.value.includes('.'))&&a.value.length<10)a.value+=k;}}});
showDraft=function(){
    const d=draft;
    const title=d.reversal_of
        ? tr('Review reversal','लेनदेन उलटने की समीक्षा','व्यवहार उलटण्याची तपासणी')
        : tr('Review transaction','लेनदेन की समीक्षा','व्यवहार तपासा');
    const confirmLabel=d.reversal_of
        ? tr('Confirm reversal','लेनदेन उलटने की पुष्टि करें','व्यवहार उलटण्याची पुष्टी करा')
        : tr('Confirm transaction','लेनदेन पक्का करें','व्यवहार पक्का करा');
    const warnings=[];
    if(d.similar_recent)warnings.push(
        tr('A similar entry was recorded recently. Confirm only if this is a separate transaction.',
           'ऐसी एंट्री हाल में हुई है। अलग लेनदेन हो तभी पुष्टि करें।',
           'अशी नोंद नुकतीच झाली. वेगळा व्यवहार असेल तरच पुष्टी करा.'));
    if(d.limit_exceeded)warnings.push(
        tr('Credit limit exceeded','उधार सीमा पार','उधारी मर्यादा ओलांडली')+
        ` (${money(d.projected)} / ${money(d.credit_limit)})`);
    const terms=[
        [tr('Customer','ग्राहक','ग्राहक'),d.name],
        [tr('Transaction type','लेनदेन का प्रकार','व्यवहाराचा प्रकार'),localizedKind(d.kind)],
        [tr('Amount','रकम','रक्कम'),money(d.amount)],
        [tr('Current outstanding','वर्तमान बकाया','सध्याची बाकी'),money(d.balance)],
        [tr('Projected outstanding','नया बकाया','नवीन बाकी'),money(d.projected)]
    ];
    if(d.sale)terms.push(
        [tr('Product and quantity','उत्पाद और मात्रा','उत्पादन आणि संख्या'),d.sale.quantity+' × '+d.sale.name],
        [tr('Stock now','वर्तमान स्टॉक','सध्याचा साठा'),String(d.sale.stock)],
        [tr('Projected remaining stock','अनुमानित शेष स्टॉक','अपेक्षित उर्वरित साठा'),String(d.sale.projected_stock)]);
    $('liveIntro').hidden=true;
    $('action').innerHTML=`<div class="flowcard transaction-review" role="group" aria-labelledby="reviewTitle">
        <h2 id="reviewTitle" tabindex="-1" aria-describedby="reviewTerms${warnings.length?' reviewWarnings':''}">${title}</h2>
        <dl id="reviewTerms">${terms.map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
        ${warnings.length?`<div id="reviewWarnings" class="duplicate-warning">${warnings.map(w=>`<p>${esc(w)}</p>`).join('')}</div>`:''}
        ${d.limit_exceeded?`<label class="limit-choice"><input type="checkbox" id="limitApproval"> ${tr('Allow this exception','इस अपवाद की अनुमति दें','या अपवादाला मंजुरी द्या')}</label>`:''}
        <small>${tr('Nothing has been saved yet.','अभी कुछ दर्ज नहीं हुआ।','अजून कोणतीही नोंद झाली नाही.')}</small>
        <button class="primary" id="confirm" ${warnings.length?'aria-describedby="reviewWarnings"':''}>${confirmLabel}</button>
        ${d.reversal_of||d.sale?'':`<details class="editdrawer"><summary>${tr('Edit details','जानकारी बदलें','तपशील बदला')}</summary><div class="flowrow">
             <button id="correct" class="secondary">${tr('Change amount','रकम बदलें','रक्कम बदला')}</button>
             <button id="changeWho" class="secondary">${tr('Change customer','ग्राहक बदलें','ग्राहक बदला')}</button>
             <button id="changeKind" class="secondary">${tr('Change type','प्रकार बदलें','प्रकार बदला')}</button>
        </div></details>`}
        <button id="cancel" class="quiet cancel-inline">${tr('Cancel','रद्द करें','रद्द करा')}</button>
    </div>`;
    $('confirm').onclick=()=>guard(confirmDraft);
    $('cancel').onclick=()=>{endSession();return guard(cancel);};
    for(const [id,key] of [['correct','amount'],['changeWho','customer'],['changeKind','intent']]){
        if(!$(id))continue;
        $(id).onclick=()=>guard(async()=>{
            const old=draft;
            clarify={intent:key==='intent'?'unknown':old.kind,amount:key==='amount'?null:old.amount,
                candidates:key==='customer'?[]:[{id:old.customer_id,name:old.name}],
                suggested:false,reason:key==='amount'?'edit':undefined};
            showClarify(clarify);
            return askMissing(clarify);
        });
    }
    focusFlowHeading('reviewTitle');
};
const oldConfirm=confirmDraft;
confirmDraft=async function(reviewedKind=draft?.kind){if(!draft)return;const d={...draft};await oldConfirm(reviewedKind);if(!draft){if(sessionActive){sessionEntries++;if(d.kind==='repayment'&&!d.reversal_of)sessionCollected+=d.amount;updateSession();}$('action').innerHTML=`<div class="flowcard success"><h2 id="savedTitle" tabindex="-1">${tr('Confirmed and saved','पुष्टि हुई, दर्ज हुआ','पुष्टी झाली, नोंद झाली')}</h2><div class="successsummary"><h2>${esc(d.name)}</h2><strong>${money(d.amount)}</strong></div><div class="line"><span>${tr('Updated balance','नया बकाया','नवीन बाकी')}</span><b>${money(data.customers.find(p=>p.id===d.customer_id)?.balance??d.projected)}</b></div><button class="secondary" data-receipt="${esc(d.id)}">↓ ${tr('Download receipt','रसीद डाउनलोड','पावती डाउनलोड')}</button></div>`;$('savedTitle').focus();}};
function voiceNav(s){const routes=[['customers',/^(show (my )?customers|open customers|mere customers dikhao|मेरे ग्राहक दिखाओ|ग्राहक दिखाओ|ग्राहक दाखवा)$/],['promises',/^(show (payment )?promises|open promises|kiske paise aane wale hain|भुगतान के वादे दिखाओ|वचने दाखवा)$/],['home',/^(go home|open dashboard|ghar wapas jao|घर वापस जाओ|मुख्य पान)$/],['history',/^(show (my )?(last entry|transactions|activity)|pichli entry dikhao|पिछली एंट्री दिखाओ|शेवटची नोंद दाखवा)$/],['insights',/^(show insights|open reports|reports dikhao|रिपोर्ट दिखाओ|अहवाल दाखवा)$/]];return routes.find(([,r])=>r.test(s))?.[0];}
submit=async function(text){const s=clean(text);if(!s||busy)return;if(recorder||voiceChecking)endSession();reviewingVoice=false;stopSpeech();
if(proofCandidate(s))return guard(async()=>{
    purchaseBriefingAt=0;
    bubble(text,true);
    $('text').value='';
    return showProof(text);
});
proofContext=null;
if(advisorCandidate(s))return guard(async()=>{
    purchaseBriefingAt=0;
    bubble(text,true);
    $('text').value='';
    return showAdvisor(text);
});
const itemStockQuery=s.match(/^(.+?) ke kitne packets? (?:baaki|baki|bache) (?:hain|hai)$/)||
    s.match(/^how many (.+?) (?:are |is )?(?:left|in stock)$/)||
    s.match(/^(.+?) के कितने पैकेट (?:बाकी|बचे) हैं$/);
if(itemStockQuery)return guard(async()=>{
    purchaseBriefingAt=0;
    bubble(text,true);
    $('text').value='';
    endSession();
    const result=await api('proof',{text:'Explain '+itemStockQuery[1]+' stock'},AbortSignal.timeout(voiceTimeouts.comparison));
    const rows=result.kind==='stock'?
        [[result.name,result.expected+' '+tr('in stock','स्टॉक में','साठ्यात')]]:
        [[tr('Product not found','उत्पाद नहीं मिला','उत्पादन सापडले नाही'),
          tr('Use the name shown in Inventory.','स्टॉक सूची में दिया नाम बोलें।','साठा यादीतील नाव सांगा.')]];
    return renderBriefing('HisabPulse',rows);
});
const purchaseFollowUp=!draft&&!clarify&&!addingName&&!onboardingName&&Date.now()-purchaseBriefingAt<60000&&
    /^(?:kitne paise lagenge|how much will it cost|कितने पैसे लगेंगे|किती खर्च येईल)$/.test(s);
const reportTopic=briefingIntent(s)||(purchaseFollowUp?'restock':null);
purchaseBriefingAt=0;
const closingQuery=/^(aaj ka hisab band karo|आज का हिसाब बंद करो|close (the )?day|daily closing|आजचा हिशोब बंद करा|kal ka hisab batao|कल का हिसाब बताओ|yesterday's report|कालचा हिशोब सांगा)$/.test(s);
if(reportTopic||closingQuery)return guard(async()=>{
    bubble(text,true);
    $('text').value='';
    if(!reportTopic)return showClosing(/kal|कल|yesterday|काल/.test(s));
    await showBusinessBriefing(reportTopic);
    if(['stock','lowstock','restock'].includes(reportTopic))purchaseBriefingAt=Date.now();
});
$('businessBriefing').hidden=true;
if(!draft&&!clarify&&!addingName&&!onboardingName){$('action').replaceChildren();if(isConfirmation(s)||isCancellation(s)){if(!isConfirmation(s)){endSession();remember(null);interruptedDraftAction=null;}return guard(async()=>{$('text').value='';$('voicePreview').hidden=true;$('voiceChoices').replaceChildren();return say(tr('No pending entry. Tell me your next transaction.','कोई एंट्री बाकी नहीं। अगला लेनदेन बताइए।','कोणतीही नोंद बाकी नाही. पुढील व्यवहार सांगा.'));});}} $('liveIntro').hidden=true;$('voicePreview').hidden=true;$('voiceChoices').replaceChildren();if(clarify&&flowAt&&Date.now()-flowAt>300000){return guard(async()=>{await cancel();remember(null);await say(tr('Previous request expired. Tap to speak again.','पिछला अनुरोध समाप्त हुआ। फिर बोलें।','मागील विनंती संपली. पुन्हा बोला.'));});}if(clarify&&!isCancellation(s)){return guard(async()=>{bubble(text,true);$('text').value='';const r=clarify,field=nextField(r);
if(field==='date'){
    if(!['record today','record it today','आज दर्ज करें','आज नोंदवा'].includes(s))return askMissing(r);
    r.reason=null;
    return advance();
}
if(!draft){const fresh=await api('interpret',{text,language:locale()});
if(fresh.reason==='sale_terms')return say(tr('Cancel the current clarification before starting an itemized sale.','नई उत्पाद बिक्री से पहले मौजूदा सवाल रद्द करें।','उत्पादन विक्रीपूर्वी सध्याचा प्रश्न रद्द करा.'));
if(fresh.reason==='date'){
    const reply=await api('amount',{text});
    if(field==='amount'&&reply.proposed_amount){
        r.amount=reply.proposed_amount;
        r.reason='date';
    }else clarify=fresh;
    showClarify(clarify);
    return askMissing(clarify);
}
if(fresh.reason==='multiple'){remember(null);return separateTransactions();}if(fresh.status==='ready'){clarify=null;return openDraft(fresh.customer.id,fresh.intent,fresh.amount);}if(fresh.status==='answer'){clarify=null;$('action').replaceChildren();return answer(fresh);}if(['credit','repayment'].includes(fresh.intent)&&fresh.candidates?.length&&!fresh.suggested&&(!r.candidates?.length||fresh.intent!==r.intent||fresh.candidates.some(p=>!r.candidates.some(q=>q.id===p.id)))){clarify=fresh;showClarify(fresh);return askMissing(fresh);}if(fresh.reason==='unsafe')return say(tr('Please give one clear instruction or cancel.','एक स्पष्ट निर्देश दें या रद्द करें।','एक स्पष्ट सूचना द्या किंवा रद्द करा.'));}if(/\b(?:not|never|mat|agar|if)\b|मत|नको|अगर/.test(s))return say(tr('Please give one clear answer or cancel.','एक स्पष्ट जवाब दें या रद्द करें।','एक स्पष्ट उत्तर द्या किंवा रद्द करा.'));if(field==='amount'){const a=correctedAmount(await api('amount',{text}),draft);if(a)r.amount=a;else return askMissing(r);}else if(field==='customer'){const nameReply=s.replace(/^(?:it is |it's |customer |the customer is |naam |नाम )/,'').replace(/(?: ji| जी| bhai| भाई)$/,'').trim();const matches=data.customers.filter(p=>[p.name,...(p.aliases||'').split('|'),p.name.split(' ')[0]].some(a=>clean(a)===nameReply));if(matches.length===1){r.candidates=matches;r.suggested=false;}else{if(matches.length){r.candidates=matches;r.suggested=false;}showClarify(r);return askMissing(r);}}else if(field==='intent'){const q=await api('interpret',{text,language:locale()});if(!['credit','repayment','balance'].includes(q.intent)||q.reason==='unsafe')return askMissing(r);r.intent=q.intent;if(!r.amount&&q.amount)r.amount=q.amount;if(!r.candidates?.length&&q.candidates?.length){r.candidates=q.candidates;r.suggested=q.suggested;}}return advance();});}if(!draft&&!clarify&&!addingName&&!onboardingName){const route=voiceNav(s);if(route){go(route);return say(tr('Opened.','खोल दिया।','उघडले.'));}const ll=/^(hindi mein baat karo|switch to hindi|हिंदी में बात करो|हिन्दी में बात करो)$/.test(s)?'hi-IN':/^(switch to marathi|marathi mein baat karo|मराठीमध्ये बोला|मराठी में बात करो)$/.test(s)?'mr-IN':/^(switch to english|english mein baat karo|अंग्रेजी में बात करो)$/.test(s)?'en-IN':null;if(ll){$('lang').value=ll;$('lang').onchange();return say(tr('Language changed.','भाषा बदल दी।','भाषा बदलली.'));}if(/^(dark mode|dark mode lagao|डार्क मोड लगाओ)$/.test(s)){applyTheme('dark');return say(tr('Dark mode enabled.','डार्क मोड चालू।','डार्क मोड सुरू.'));}const account=s.match(/^(?:open (?:the )?account (?:of |for )?(.+)|(.+) ka account kholo|(.+) का खाता खोलो|(.+) चे खाते उघडा)$/);if(account){const name=account.slice(1).find(Boolean);const p=data.customers.filter(p=>[p.name,...p.aliases.split('|'),p.name.split(' ')[0]].some(a=>clean(a)===name));if(p.length===1){selected=p[0].id;remember(selected);go('ledger');return say(tr(`Opened ${p[0].name}'s account.`,`${p[0].name} का खाता खुल गया।`,`${p[0].name} यांचे खाते उघडले.`));}remember(null);return say(tr('Say the exact customer name.','ग्राहक का पूरा नाम बोलें।','ग्राहकाचे पूर्ण नाव सांगा.'));}}
return previousSubmit(text);};
function closingText(r){return tr(`Closing for ${r.date}: credit ${money(r.credit)}, payments ${money(r.collected)}, ${r.count} entries, outstanding ${money(r.outstanding)}.`,`${r.date} का हिसाब: उधार ${money(r.credit)}, जमा ${money(r.collected)}, ${r.count} एंट्री, बकाया ${money(r.outstanding)}।`,`${r.date} चा हिशोब: उधारी ${money(r.credit)}, जमा ${money(r.collected)}, ${r.count} नोंदी, बाकी ${money(r.outstanding)}.`);}
function closingRows(r){return [[tr('Opening outstanding','शुरुआती बकाया','सुरुवातीची बाकी'),money(r.opening)],[tr('Credit issued (net)','कुल उधार (शुद्ध)','उधारी (निव्वळ)'),money(r.credit)],[tr('Payments collected (net)','जमा रकम (शुद्ध)','भरणा (निव्वळ)'),money(r.collected)],[tr('Entries','एंट्री','नोंदी'),r.count],[tr('Customers','ग्राहक','ग्राहक'),r.customers],[tr('Reversals','सुधार','दुरुस्त्या'),r.reversals],[tr('Closing outstanding','अंतिम बकाया','अंतिम बाकी'),money(r.outstanding)]];}
async function showClosing(yesterday=false){const day=yesterday?new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(Date.now()-86400000)):null;const r=await api('closing'+(day?'?day='+day:''));lastClosing=r;endSession();go('voice');const panel=$('businessBriefing');panel.innerHTML=`<div class="flowcard"><small>${esc(r.date)} · IST · ${sandbox?'DEMO':''}</small><h2 id="briefingTitle" tabindex="-1">${tr('Daily closing report','दिन का अंतिम हिसाब','दिवसाचा अंतिम हिशोब')}</h2>${closingRows(r).map(([k,v])=>`<div class="line"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}<small>${tr('Report only. Later corrections remain possible.','यह केवल रिपोर्ट है। बाद में सुधार कर सकते हैं।','हा फक्त अहवाल आहे. नंतर दुरुस्ती शक्य आहे.')}</small><button class="primary" id="downloadClosing">↓ ${tr('Download report','रिपोर्ट डाउनलोड','अहवाल डाउनलोड')}</button><button class="secondary" id="listenClosing">🔊 ${tr('Listen again','फिर सुनें','पुन्हा ऐका')}</button></div>`;panel.hidden=false;if(!draft&&!clarify)focusFlowHeading('briefingTitle');$('downloadClosing').onclick=()=>downloadFile('hisabbol-closing-'+r.date+'.txt',`HisabBol | ${r.date} | ${r.workspace}\n`+closingRows(r).map(([k,v])=>`${k}: ${v}`).join('\n'),'text/plain;charset=utf-8');$('listenClosing').onclick=()=>guard(()=>{endSession();return say(closingText(r));});return say(closingText(r));}
let careGeneration=0;
async function addCare(){const generation=++careGeneration;const host=$('careHost');if(!host)return;try{const r=await api('care');if(generation!==careGeneration||!host.isConnected)return;const collection=[...r.missed,...r.today];const sum=collection.reduce((s,p)=>s+p.amount,0);const cards=[['◷',tr('Due and missed promises','आज और छूटे वादे','आजची व चुकलेली वचने'),money(sum),collection.length?collection.map(p=>`${p.name} · ${money(p.amount)} · ${p.due}`).join(' · '):tr('No payment promises due.','आज कोई भुगतान वादा बाकी नहीं।','आज कोणतेही भरणा वचन बाकी नाही.'),'promises'],['◎',tr('Credit limit watch','उधार सीमा पर नज़र','उधारी मर्यादेवर लक्ष'),String(r.limits.length),r.limits.length?r.limits.map(p=>`${p.name} · ${money(p.balance)} / ${money(p.credit_limit)}`).join(' · '):tr('No customers above 80% of their limit.','कोई ग्राहक सीमा के 80% से ऊपर नहीं।','कोणताही ग्राहक मर्यादेच्या 80% वर नाही.'),'customers'],['↗',tr('Collected in last 7 days','पिछले 7 दिन में जमा','मागील 7 दिवसांत जमा'),money(r.this_week),tr(`Previous 7 days: ${money(r.last_week)}`,`उससे पहले 7 दिन: ${money(r.last_week)}`,`त्याआधीचे 7 दिवस: ${money(r.last_week)}`),'insights'],['◴',tr('Credit older than 30 days','30 दिन से पुराना उधार','30 दिवसांपेक्षा जुनी उधारी'),money(r.aged.reduce((s,p)=>s+p.amount,0)),tr('Oldest credit settled first; reconciled accounts only.','पहले पुराना उधार चुकता; केवल मिले हुए खाते।','जुनी उधारी आधी फेडली; जुळलेली खातीच.'),'customers']];host.innerHTML=`<div class="sectionhead"><h2>HisabCare</h2><button id="closingButton" class="secondary">${tr('Close the day','दिन का हिसाब','दिवसाचा हिशोब')}</button></div><div class="caregrid">${cards.map(([icon,title,figure,desc,route])=>`<div class="tile"><small>${icon} ${esc(title)}</small><strong>${esc(figure)}</strong><p>${esc(desc)}</p><button data-go="${route}" class="link">${tr('View details','जानकारी देखें','तपशील पहा')} →</button></div>`).join('')}</div>`;$('closingButton').onclick=()=>guard(()=>showClosing());}catch(e){if(host.isConnected)host.textContent=tr('Insights unavailable. Retry by reopening this screen.','जानकारी उपलब्ध नहीं। स्क्रीन फिर खोलें।','माहिती उपलब्ध नाही. स्क्रीन पुन्हा उघडा.');}}
const priorRender=render;
render=function(){priorRender();if(page==='home'&&!localStorage.getItem('hb-tour-v7')){$('content').insertAdjacentHTML('afterbegin',`<div class="sandboxbar"><strong>${tr('New to HisabBol?','पहली बार HisabBol?','पहिल्यांदा HisabBol?')}</strong><button class="secondary" id="startGuide">${tr('Start guide','मार्गदर्शिका शुरू करें','मार्गदर्शक सुरू करा')}</button></div>`);$('startGuide').onclick=()=>{step=0;welcomeTour();};}if(page==='home'||page==='insights'){$('content').insertAdjacentHTML('beforeend','<section id="careHost"></section>');addCare();}if(page==='demo'){const h=$('content');h.insertAdjacentHTML('afterbegin',`<div class="sandboxbar"><strong>${sandbox?tr('Isolated practice workspace','अलग अभ्यास खाता','स्वतंत्र सराव खाते'):tr('Practice without changing this ledger','इस हिसाब को बदले बिना अभ्यास','हा हिशोब न बदलता सराव')}</strong>${sandbox?`<a href="/">${tr('Return to main ledger','मुख्य हिसाब','मुख्य हिशोब')}</a>`:`<a class="primary share" href="/sandbox/">${tr('Open isolated demo','अलग डेमो खोलें','स्वतंत्र डेमो उघडा')} →</a>`}</div>`);h.insertAdjacentHTML('beforeend',`<div class="panel smartpanel old-demo-challenges"><h2>${tr('More evaluation challenges','और परीक्षण','अधिक चाचण्या')}</h2><div class="flowrow"><button class="secondary" data-example="Aaj ka hisab band karo">${tr('Daily closing','दिन का हिसाब','दिवसाचा हिशोब')}</button><button class="secondary" data-example="Hindi mein baat karo">हिन्दी</button><button class="secondary" data-example="Switch to Marathi">मराठी</button><button class="secondary" data-example="Who owes the most">${tr('Largest balance','सबसे बड़ा बकाया','सर्वात मोठी बाकी')}</button></div></div>`);}translateUI();};
document.querySelector('.brand').addEventListener('click',e=>{e.preventDefault();go('home');});
if(sandbox){document.querySelector('.assistanthead b').textContent='Voice studio · DEMO';document.querySelector('.shop small').textContent='Isolated practice';document.querySelector('.eyebrow').textContent='HISABBOL / PRACTICE';document.querySelector('.asidefoot .version').textContent='';}
let step=0;
function welcomeTour(){let dialog=$('tourDialog');if(!dialog){dialog=document.createElement('dialog');dialog.id='tourDialog';dialog.className='tour';document.body.append(dialog);}const titles=[tr('Welcome to HisabBol','हिसाबबोल में स्वागत','हिसाबबोलमध्ये स्वागत'),tr('Choose your language','अपनी भाषा चुनें','आपली भाषा निवडा'),tr('Choose your experience','अपना मोड चुनें','आपला मोड निवडा'),tr('Try your first transaction','पहला लेनदेन आज़माएँ','पहिला व्यवहार करून पहा')];const text=[tr('Your talking ledger. Every financial entry requires approval.','आपका बोलता बहीखाता। हर एंट्री पर पुष्टि जरूरी है।','आपला बोलता हिशोब. प्रत्येक नोंदीची पुष्टी आवश्यक.'),tr('You can change this at any time.','आप इसे कभी भी बदल सकते हैं।','हे कधीही बदलता येते.'),tr('Simple for quick daily work, Pro for detailed business insights.','दैनिक काम के लिए सरल, विस्तृत जानकारी के लिए प्रो।','रोजच्या कामासाठी सोपा, सविस्तर माहितीसाठी प्रो.'),tr('Open the isolated sample workspace to try a real draft, without changing your main ledger.','मुख्य खाते को बदले बिना अलग डेमो में अभ्यास करें।','मुख्य हिशोब न बदलता स्वतंत्र डेमोमध्ये सराव करा.')];dialog.innerHTML=`<small>KHATA LIVE · ${step+1}/4</small><h2>${titles[step]}</h2><p>${text[step]}</p>${step===1?`<div class="flowrow">${[['en-IN','English'],['hi-IN','हिन्दी'],['mr-IN','मराठी']].map(([k,n])=>`<button class="secondary" data-tourlang="${k}">${n}${locale()===k?' ✓':''}</button>`).join('')}</div>`:''}${step===2?`<div class="flowrow"><button id="tourSimple" class="secondary">${tr('Simple','सरल','सोपा')}${simple?' ✓':''}</button><button id="tourPro" class="secondary">Pro${!simple?' ✓':''}</button></div>`:''}<div class="tourbuttons"><button id="tourClose" class="secondary">${tr('Skip','छोड़ें','वगळा')}</button><button id="tourNext" class="primary">${step===3?tr('Try it','आज़माएँ','प्रयत्न करा'):tr('Next','आगे','पुढे')}</button></div>`;dialog.querySelectorAll('[data-tourlang]').forEach(b=>b.onclick=()=>{$('lang').value=b.dataset.tourlang;$('lang').onchange();welcomeTour();});for(const [id,v] of [['tourSimple',true],['tourPro',false]])if($(id))$(id).onclick=()=>{simple=v;localStorage.setItem('hb-simple',v);render();welcomeTour();};$('tourClose').onclick=()=>{localStorage.setItem('hb-tour-v7','done');dialog.close();};$('tourNext').onclick=()=>{if(step<3){step++;welcomeTour();return;}localStorage.setItem('hb-tour-v7','done');dialog.close();if(!sandbox){location.href='/sandbox/?practice=1';}else{go('voice');startQuick('credit');}};if(!dialog.open)dialog.showModal();}
$('walk').onclick=()=>{step=0;welcomeTour();};
Object.assign(dictionary,{'Microphone':['माइक्रोफोन','मायक्रोफोन'],'Balances and today’s activity':['बकाया और आज की एंट्री','बाकी आणि आजच्या नोंदी'],'Connection interrupted':['कनेक्शन टूट गया','कनेक्शन तुटले'],'Microphone unavailable':['माइक्रोफोन उपलब्ध नहीं','मायक्रोफोन उपलब्ध नाही'],'Voice unavailable · read response':['आवाज़ उपलब्ध नहीं · जवाब पढ़ें','आवाज उपलब्ध नाही · उत्तर वाचा'],'Go to voice assistant':['आवाज़ सहायक खोलें','आवाज सहाय्यक उघडा'],'Workspace navigation':['कार्यस्थल नेविगेशन','कार्यक्षेत्र नेव्हिगेशन'],'Type or dictate':['लिखें या बोलकर लिखवाएँ','लिहा किंवा बोलून लिहा'],'Type or dictate a command…':['कमांड लिखें या बोलकर लिखवाएँ…','कमांड लिहा किंवा बोलून लिहा…'],'Type or dictate a command':['कमांड लिखें या बोलकर लिखवाएँ','कमांड लिहा किंवा बोलून लिहा'],'Focus the field, then use your installed dictation app. Review the text before sending.':['फ़ील्ड चुनें और अपना डिक्टेशन ऐप इस्तेमाल करें। भेजने से पहले टेक्स्ट जाँचें।','फील्ड निवडा आणि तुमचे डिक्टेशन ॲप वापरा. पाठवण्यापूर्वी मजकूर तपासा.'],'Shared fictional demo':['साझा काल्पनिक डेमो','सामायिक काल्पनिक डेमो'],'Fictional finale demo':['काल्पनिक फिनाले डेमो','काल्पनिक अंतिम फेरी डेमो'],'Fictional demo · no real records':['काल्पनिक डेमो · वास्तविक रिकॉर्ड नहीं','काल्पनिक डेमो · खऱ्या नोंदी नाहीत'],'Reset conversation':['बातचीत रीसेट करें','संवाद रीसेट करा'],'↑ Overview':['↑ सारांश','↑ आढावा'],'Voice studio · DEMO':['वॉइस स्टूडियो · डेमो','व्हॉइस स्टुडिओ · डेमो'],'← Overview':['← सारांश','← आढावा'],'⚙ Settings':['⚙ सेटिंग','⚙ सेटिंग'],'Voice settings':['आवाज़ सेटिंग','आवाज सेटिंग'],'↗ Record credit':['↗ उधार जोड़ें','↗ उधारी नोंदवा'],'↙ Receive payment':['↙ भुगतान लें','↙ भरणा घ्या'],'◎ Check balance':['◎ बकाया देखें','◎ बाकी पहा'],'Verify every amount before saving. Browser recognition may need internet.':['हर रकम की पुष्टि करें। आवाज़ के लिए इंटरनेट लग सकता है।','प्रत्येक रक्कम तपासा. आवाजासाठी इंटरनेट लागू शकते.'],'Ready to listen':['सुनने के लिए तैयार','ऐकण्यासाठी तयार'],'Clarification needed':['जानकारी चाहिए','माहिती आवश्यक'],'Review what I heard':['सुनी हुई बात जाँचें','ऐकलेले तपासा'],'KHATA LIVE / V7':['खाता लाइव / V7','खाते लाइव्ह / V7'],'Isolated practice':['अलग अभ्यास','स्वतंत्र सराव'],'HISABBOL / PRACTICE':['हिसाबबोल / अभ्यास','हिसाबबोल / सराव'],'Judge Mode 3.0 · Test real workflows':['जज मोड 3.0 · वास्तविक परीक्षण','जज मोड 3.0 · प्रत्यक्ष चाचणी'],'Voice language':['आवाज़ की भाषा','आवाजाची भाषा'],'Close the day':['दिन का हिसाब','दिवसाचा हिशोब'],'Done':['पूरा','पूर्ण'],'◐ Theme':['◐ थीम','◐ थीम'],'Toggle dark mode':['डार्क मोड बदलें','डार्क मोड बदला'],'Toggle spoken responses':['बोले गए जवाब चालू या बंद करें','बोललेली उत्तरे सुरू किंवा बंद करा'],'Voice assistant':['आवाज़ सहायक','आवाज सहाय्यक'],'Daily credit and repayment magnitude':['दैनिक उधार और जमा','दैनिक उधारी व भरणा'],'Connecting…':['जुड़ रहा है…','जोडत आहे…'],'Backend unavailable':['सर्वर उपलब्ध नहीं','सर्व्हर उपलब्ध नाही'],'Khata Live · DEMO':['खाता लाइव · डेमो','खाते लाइव्ह · डेमो'],'Print / Save PDF':['प्रिंट / PDF सहेजें','प्रिंट / PDF जतन करा'],'V7 · NO API KEYS':['V7 · API कुंजी नहीं','V7 · API की नाही'],'V7 · ISOLATED DEMO':['V7 · अलग डेमो','V7 · स्वतंत्र डेमो'],'SHARMA KIRANA / WORKSPACE':['शर्मा किराना / कार्यक्षेत्र','शर्मा किराणा / कार्यक्षेत्र'],'Voice unavailable · read response':['आवाज़ उपलब्ध नहीं · जवाब पढ़ें','आवाज उपलब्ध नाही · उत्तर वाचा']});
localizeLive();translateUI();
if(sandbox&&new URLSearchParams(location.search).has('practice')){const timer=setInterval(()=>{if(data.customers.length){clearInterval(timer);go('voice');startQuick('credit');}},100);setTimeout(()=>clearInterval(timer),10000);}

Object.assign(dictionary,{'Try HisabBol':['हिसाबबोल आज़माएँ','हिसाबबोल वापरून पहा'],'Conversation history':['बातचीत का इतिहास','संवादाचा इतिहास'],'Speak or type below':['बोलें या नीचे लिखें','बोला किंवा खाली लिहा'],'Open numeric keypad':['नंबर कीपैड खोलें','अंक कीपॅड उघडा'],'Edit details':['जानकारी बदलें','तपशील बदला'],'Quick actions':['जल्दी काम करें','झटपट कामे']});translateUI();

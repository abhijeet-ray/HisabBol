/* V6: Local-first accessibility, guided workflows and portable ledger. */
const tr=(en,hi,mr)=>phrase(en,hi,mr);
let simple=localStorage.getItem('hb-simple')==='true', onboardingName=null, addingName=false;
const baseRender=render, baseSubmit=submit, baseDemo=demoPanel;
function downloadFile(name,content,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function askMissing(r){
    if(!['credit','repayment','balance'].includes(r.intent))return say(tr('Credit, repayment or balance?','उधार, भुगतान या बकाया?','उधारी, भरणा की बाकी?'));
    if(r.suggested||r.candidates.length!==1){const n=r.candidates.map(p=>p.name).join(' / ');return say(n?tr(`Which customer: ${n}?`,`कौन से ग्राहक: ${n}?`,`कोणते ग्राहक: ${n}?`):tr('Whose account? Say the full name.','किसके खाते में? पूरा नाम बोलिए।','कोणाच्या खात्यात? पूर्ण नाव सांगा.'));}
    return say(tr('What is the exact amount?','सही रकम कितनी है?','अचूक रक्कम किती?'));
}
function simpleHome(){return `<div class="simplehero"><small>${tr('SHOPKEEPER MODE','दुकानदार मोड','दुकानदार मोड')}</small><h2>${tr('Namaste! Let’s do your hisab.','नमस्ते! आज का हिसाब करें।','नमस्कार! आजचा हिशोब करूया.')}</h2><small>${tr('Total outstanding','कुल बकाया','एकूण बाकी')}</small><strong>${money(data.outstanding||0)}</strong><button class="bigvoice" id="simpleMic">◉ ${tr('Tap to speak','बोलने के लिए दबाएँ','बोलण्यासाठी दाबा')}</button></div><div class="quickgrid">${[['credit','↗','Record credit','उधार जोड़ें','उधारी नोंदवा'],['repayment','↙','Receive payment','पैसे जमा करें','पैसे जमा करा'],['balance','₹','Check balance','बकाया देखें','बाकी पहा'],['today','◷','Today’s summary','आज का हिसाब','आजचा हिशोब']].map(([k,i,...v])=>`<button class="quicktile" data-quick="${k}"><span>${i}</span>${tr(...v)}</button>`).join('')}</div><div class="panel"><h2>${tr('Your customers','आपके ग्राहक','आपले ग्राहक')}</h2>${data.customers.slice(0,6).map(person).join('')}</div>`;}
function profilePanel(p){return `<div class="panel smartpanel"><h2>${tr('Customer preferences','ग्राहक सेटिंग','ग्राहक सेटिंग')}</h2><form id="profileForm"><label>${tr('Nicknames / aliases (comma separated)','उपनाम (कॉमा से अलग)','टोपणनावे (स्वल्पविरामाने वेगळी)')}<input id="aliases" maxlength="400" value="${esc((p.aliases||'').replaceAll('|',', '))}"></label><label>${tr('Credit limit in rupees (blank = no limit)','उधार सीमा रुपये में (खाली = कोई सीमा नहीं)','उधारी मर्यादा रुपयांत (रिकामे = मर्यादा नाही)')}<input id="creditLimit" inputmode="decimal" value="${p.credit_limit==null?'':p.credit_limit/100}"></label><button class="primary">${tr('Save preferences','सेटिंग सहेजें','सेटिंग जतन करा')}</button></form>${p.credit_limit!=null?`<p>${money(p.balance)} / ${money(p.credit_limit)} · ${p.balance>p.credit_limit?tr('Over limit','सीमा पार','मर्यादेपेक्षा जास्त'):tr('Within limit','सीमा के भीतर','मर्यादेत')}</p>`:''}<button class="secondary" data-promise="${esc(p.id)}">${tr('Set payment promise','भुगतान का वादा जोड़ें','भरण्याचे वचन नोंदवा')}</button></div>`;}
function promisePanel(){const rows=data.promises||[];return `<div class="insight"><strong>${tr('Payment promises are not payments','भुगतान के वादे भुगतान नहीं हैं','भरण्याची वचने म्हणजे भरणा नाही')}</strong><p>${tr('Track commitments separately. Record an actual repayment only when money arrives.','वादे अलग रखें। पैसे मिलने पर ही भुगतान दर्ज करें।','वचने स्वतंत्र ठेवा. पैसे मिळाल्यावरच भरणा नोंदवा.')}</p></div><div class="panel smartpanel"><form id="promiseForm"><label>${tr('Customer','ग्राहक','ग्राहक')}<select id="promiseWho" required><option value="">${tr('Select customer','ग्राहक चुनें','ग्राहक निवडा')}</option>${data.customers.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label><label>${tr('Amount (₹)','रकम (₹)','रक्कम (₹)')}<input id="promiseAmount" inputmode="decimal" required></label><label>${tr('Promised date','वादा की तारीख','वचनाची तारीख')}<input id="promiseDue" type="date" required></label><button class="primary">${tr('Review and save promise','वादा जाँचें और सहेजें','वचन तपासा व जतन करा')}</button></form></div><div class="panel">${rows.map(p=>`<div class="item"><div class="info"><b>${esc(p.name)} · ${money(p.amount)}</b><small>${esc(p.due)} · ${p.overdue?tr('Missed','समय बीत गया','मुदत संपली'):p.status==='open'?tr('Upcoming','आगामी','आगामी'):p.status==='fulfilled'?tr('Fulfilled','पूरा हुआ','पूर्ण झाले'):tr('Cancelled','रद्द','रद्द')}</small>${p.status==='open'?`<button class="mini" data-closepromise="${esc(p.id)}" data-status="fulfilled">${tr('Mark fulfilled','पूरा हुआ','पूर्ण झाले')}</button> <button class="mini" data-closepromise="${esc(p.id)}" data-status="cancelled">${tr('Cancel promise','वादा रद्द करें','वचन रद्द करा')}</button>`:''}</div></div>`).join('')||`<p>${tr('No promises yet','अभी कोई वादा नहीं','अद्याप वचन नाही')}</p>`}</div>`;}
const judgeItems=[['Record credit','उधार जोड़ें','उधारी नोंदवा','Ramesh ko 300 rupaye udhaar likh do'],['Guided conversation','बातचीत से हिसाब','संवादातून हिशोब','Udhaar likh do'],['Ambiguous amount','अस्पष्ट रकम','संदिग्ध रक्कम','Ramesh ko 300 ya 500 udhaar do'],['Customer ambiguity','ग्राहक का चयन','ग्राहक निवड','Amit ne 500 rupaye wapas diye'],['Voice onboarding','बोलकर नया ग्राहक','बोलून नवीन ग्राहक','Add new customer Rahul Verma'],['Daily brief','आज का हिसाब','आजचा हिशोब','Aaj kitna udhaar diya?'],['Audit reversal','एंट्री सुधारें','नोंद सुधारा','Undo last transaction']];
function judgePanel(){return `<div class="insight"><strong>${tr('Judge Mode 3.0 · Test real workflows','जज मोड 2.0 · वास्तविक परीक्षण','जज मोड 2.0 · प्रत्यक्ष चाचणी')}</strong><p>${tr('Examples run real local workflows. Voice tests require your microphone. Use the isolated practice workspace to protect the main ledger.','उदाहरण स्थानीय पार्सर पर वास्तविक कमांड चलाते हैं। आवाज़ के लिए माइक्रोफोन चाहिए।','उदाहरण स्थानिक पार्सरवर प्रत्यक्ष कमांड चालवतात. आवाजासाठी मायक्रोफोन आवश्यक.')}</p><button id="checkIntegrity" class="secondary">${tr('Run database check','डेटाबेस जाँचें','डेटाबेस तपासा')}</button><div id="evaluationResult" role="status"></div></div><div class="demo-grid">${judgeItems.map(([en,hi,mr,cmd],i)=>`<article class="tile"><small>0${i+1}</small><h2>${tr(en,hi,mr)}</h2><code>${esc(cmd)}</code><button class="primary" data-example="${esc(cmd)}">${tr('Try command →','आज़माएँ →','प्रयत्न करा →')}</button></article>`).join('')}</div><div class="panel smartpanel"><h2>${tr('Data ownership','डेटा आपके पास','डेटा आपल्या मालकीचा')}</h2><p>${tr('Download a backup before restoring. Restore replaces the entire local ledger.','बहाली से पहले बैकअप लें। बहाली पूरा स्थानीय हिसाब बदलती है।','पुनर्संचयित करण्यापूर्वी बॅकअप घ्या. संपूर्ण स्थानिक हिशोब बदलतो.')}</p><a class="primary share" href="${location.pathname.startsWith('/sandbox/')?'/sandbox/api/backup':'/api/backup'}" download>${tr('Download backup','बैकअप डाउनलोड','बॅकअप डाउनलोड')}</a><label>${tr('Restore a V6 backup','V6 बैकअप बहाल करें','V6 बॅकअप पुनर्संचयित करा')}<input id="restoreFile" type="file" accept="application/json,.json"></label><button id="restoreBtn" class="secondary">${tr('Review restore','बहाली जाँचें','पुनर्संचयन तपासा')}</button></div>`;}
render=function(){baseRender();const h=$('content');$('mode').textContent=simple?tr('Pro mode','प्रो मोड','प्रो मोड'):tr('Simple mode','सरल मोड','सोपा मोड');document.body.classList.toggle('simple-mode',simple);if(page==='home'&&simple){$('heading').textContent=tr('Your daily hisab','आपका दैनिक हिसाब','आपला रोजचा हिशोब');$('sub').textContent=tr('Speak or tap. No complicated forms.','बोलें या दबाएँ। आसान हिसाब।','बोला किंवा दाबा. सोपा हिशोब.');h.innerHTML=simpleHome();$('simpleMic').onclick=()=>{revealAssistant();$('mic').click();};}if(page==='ledger'){const p=data.customers.find(p=>p.id===selected);if(p){h.insertAdjacentHTML('beforeend',profilePanel(p));$('profileForm').onsubmit=e=>{e.preventDefault();guard(async()=>{const v=$('creditLimit').value.trim();let limit=v===''?null:v==='0'?0:amountInput(v);if(v!==''&&limit===null)throw Error(tr('Enter a valid limit','सही सीमा दर्ज करें','योग्य मर्यादा द्या'));await api('customers/'+p.id+'/profile',{aliases:$('aliases').value,credit_limit:limit});await refresh();bubble(tr('Preferences saved','सेटिंग सहेजी गई','सेटिंग जतन झाली'));});};}}if(page==='promises'){$('heading').textContent=tr('Payment promises','भुगतान के वादे','भरण्याची वचने');$('sub').textContent=tr('Plan collections without changing balances','बिना बकाया बदले वसूली की योजना','बाकी न बदलता वसुलीचे नियोजन');h.innerHTML=promisePanel();$('promiseForm').onsubmit=e=>{e.preventDefault();guard(async()=>{const a=amountInput($('promiseAmount').value),i=$('promiseWho').value,d=$('promiseDue').value;if(!a||!i||!d)throw Error(tr('Complete the details','जानकारी पूरी करें','माहिती पूर्ण करा'));if(!window.confirm(tr(`Save promise for ${money(a)} on ${d}? No payment is recorded.`,` ${d} को ${money(a)} का वादा दर्ज करें? भुगतान दर्ज नहीं होगा।`,`${d} रोजी ${money(a)} चे वचन नोंदवू? भरणा नोंदला जाणार नाही.`)))return;await api('promises',{customer_id:i,amount:a,due:d,confirm:true});await refresh();});};}if(page==='demo'){h.innerHTML=judgePanel();$('checkIntegrity').onclick=async()=>{try{const r=await api('evaluation');$('evaluationResult').textContent=`${tr('Database integrity','डेटाबेस अखंडता','डेटाबेस अखंडता')}: ${r.integrity} · ${tr('Entries','एंट्री','नोंदी')}: ${r.entries} · ${tr('Confirmed','पुष्टि','पुष्टी')}: ${r.saved_drafts} · ${tr('Reversals','सुधार','दुरुस्ती')}: ${r.reversals}`;}catch(e){bubble(e.message);}};$('restoreBtn').onclick=()=>guard(async()=>{const f=$('restoreFile').files[0];if(!f||f.size>10000000)throw Error(tr('Choose a backup under 10 MB','10 MB से छोटा बैकअप चुनें','10 MB पेक्षा लहान बॅकअप निवडा'));if(draft||clarify||onboardingName||addingName)throw Error(tr('Finish or cancel the current conversation first','पहले वर्तमान बातचीत पूरी या रद्द करें','आधी सध्याचा संवाद पूर्ण किंवा रद्द करा'));const backup=JSON.parse(await f.text());if(!window.confirm(tr('Replace the entire local ledger with this backup?','पूरा स्थानीय हिसाब इस बैकअप से बदलें?','संपूर्ण स्थानिक हिशोब या बॅकअपने बदलायचा?')))return;await api('restore',{backup,confirm:true});remember(null);await refresh();bubble(tr('Backup restored','बैकअप बहाल हुआ','बॅकअप पुनर्संचयित झाला'));});}translateUI();};
function startQuick(k){revealAssistant();guard(async()=>{if(draft||clarify||addingName||onboardingName)return say(tr('Finish or cancel the current conversation.','पहले वर्तमान बातचीत पूरी या रद्द करें।','आधी सध्याचा संवाद पूर्ण किंवा रद्द करा.'));if(k==='today')return answer({intent:'today',stats:data});clarify={intent:k,candidates:[],amount:null,suggested:false};showClarify(clarify);return askMissing(clarify);});}
function showNewName(name){onboardingName=name;addingName=false;$('action').innerHTML=`<div class="draft"><small>${tr('CONFIRM NEW CUSTOMER','नए ग्राहक की पुष्टि','नवीन ग्राहकाची पुष्टी')}</small><label>${tr('Full name','पूरा नाम','पूर्ण नाव')}<input id="onboardName" maxlength="100" value="${esc(name)}"></label><button id="saveNew" class="primary">${tr('Create customer','ग्राहक जोड़ें','ग्राहक जोडा')}</button><button id="cancelNew" class="secondary">${tr('Cancel','रद्द करें','रद्द करा')}</button></div>`;$('saveNew').onclick=()=>guard(saveNew);$('cancelNew').onclick=()=>guard(cancelNew);return say(tr(`Create customer ${name}?`,`${name} के नाम नया ग्राहक जोड़ें?`,`${name} नावाचा नवीन ग्राहक जोडू का?`));}
async function cancelNew(){onboardingName=null;addingName=false;$('action').replaceChildren();await say(tr('Cancelled. No customer created.','रद्द किया। ग्राहक नहीं जोड़ा।','रद्द केले. ग्राहक जोडला नाही.'));}
async function saveNew(){const name=$('onboardName')?.value.trim()||'';if(name.length<2)throw Error(tr('Enter a full name','पूरा नाम दें','पूर्ण नाव द्या'));const p=await api('customers',{name});onboardingName=null;addingName=false;$('action').replaceChildren();await refresh();remember(p.id);selected=p.id;go('ledger');await say(tr(`Customer ${p.name} created.`,`${p.name} ग्राहक जोड़ दिया।`,`${p.name} ग्राहक जोडला.`));}
submit=async function(text){const s=clean(text);if(!draft&&!clarify&&!addingName&&!onboardingName&&!/\b(?:not|never|mat|agar|if)\b|मत|नको|अगर/.test(s)&&/(?:\b(?:promise|will pay|dega|degi|dene ka wada)\b|वादा|देगा|देगी|देणार|वचन)/i.test(s))return guard(async()=>{bubble(text,true);$('text').value='';const dateMatch=s.match(/\b\d{4}-\d{2}-\d{2}\b/);const lookup=await api('interpret',{text:dateMatch?s.replace(dateMatch[0],''):s,language:locale(),purpose:'promise'});go('promises');if(!lookup.suggested&&lookup.candidates.length===1)$('promiseWho').value=lookup.candidates[0].id;if(lookup.amount)$('promiseAmount').value=lookup.amount/100;if(dateMatch)$('promiseDue').value=dateMatch[0];else if(/\btomorrow\b|\bkal\b|कल|उद्या/.test(s)){const t=new Date(Date.now()+86400000);$('promiseDue').value=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(t);}await say(tr('Review the customer, amount and promised date in the form. No payment will be recorded.','फॉर्म में ग्राहक, रकम और वादे की तारीख जाँचें। भुगतान दर्ज नहीं होगा।','फॉर्ममध्ये ग्राहक, रक्कम आणि वचनाची तारीख तपासा. भरणा नोंदला जाणार नाही.'));});if(!draft&&!clarify){const match=text.trim().match(/^(?:add (?:a )?(?:new )?customer|new customer|naya customer|नया ग्राहक|नवीन ग्राहक)\s*(.*?)\s*(?:add karo|जोड़ो|जोडा|जोड़ें|add कर दो)?[.!?।]*$/iu);if(match||addingName||onboardingName)return guard(async()=>{bubble(text,true);$('text').value='';if(['cancel','no','nahi','नहीं','नाही','नको','रद्द'].includes(s))return cancelNew();if(onboardingName){if(isConfirmation(s))return saveNew();return showNewName(text.trim());}const name=(match?match[1]:text).trim();if(name.length<2){addingName=true;return say(tr('What is the new customer’s full name?','नए ग्राहक का पूरा नाम क्या है?','नवीन ग्राहकाचे पूर्ण नाव काय?'));}return showNewName(name);});}return baseSubmit(text);};
const oldNewChat=$('newChat').onclick;$('newChat').onclick=()=>{onboardingName=null;addingName=false;oldNewChat();};
$('mode').onclick=()=>{simple=!simple;localStorage.setItem('hb-simple',simple);go('home');};
const oldLang=$('lang').onchange;$('lang').value=localStorage.getItem('hb-language')||'en-IN';$('lang').onchange=()=>{localStorage.setItem('hb-language',locale());document.documentElement.lang=locale().slice(0,2);oldLang();render();if(draft&&!clarify)showDraft();if(clarify)showClarify(clarify);translateUI();};
document.addEventListener('click',e=>{const b=e.target.closest('[data-quick],[data-promise],[data-closepromise],[data-receipt]');if(!b)return;if(b.dataset.quick)startQuick(b.dataset.quick);if(b.dataset.promise){go('promises');$('promiseWho').value=b.dataset.promise;}if(b.dataset.closepromise)guard(async()=>{if(!window.confirm(tr('Change promise status? This does not record money.','वादे की स्थिति बदलें? भुगतान दर्ज नहीं होगा।','वचनाची स्थिती बदलायची? भरणा नोंदला जाणार नाही.')))return;await api('promises/'+b.dataset.closepromise+'/close',{status:b.dataset.status,confirm:true});await refresh();});if(b.dataset.receipt)guard(async()=>{const r=await api('receipts/'+b.dataset.receipt);const title=tr('Transaction receipt','लेनदेन रसीद','व्यवहार पावती');const line=(l,v)=>`<dt>${esc(l)}</dt><dd>${esc(v)}</dd>`;const content=`<!doctype html><html lang="${locale().slice(0,2)}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title><style>body{font:16px system-ui,sans-serif;background:#edf3f1;color:#183734;padding:24px}main{max-width:400px;margin:auto;background:white;border-radius:16px;padding:28px}h1{color:#116b58}dt{color:#536963;font-size:13px}dd{margin:4px 0 12px;font-weight:600}button{padding:12px}@media print{button{display:none}body{background:white}}</style><main><h1>hisabbol.</h1><h2>${esc(title)}</h2><h1>${money(r.amount)}</h1><dl>${line(tr('Customer','ग्राहक','ग्राहक'),r.name)}${line(tr('Type','प्रकार','प्रकार'),r.reversal_of?tr('Reversal','सुधार','दुरुस्ती'):r.kind==='credit'?tr('Credit','उधार','उधारी'):tr('Repayment','भुगतान','भरणा'))}${line(tr('Previous balance','पिछला बकाया','मागील बाकी'),r.before==null?tr('Not captured (older entry)','उपलब्ध नहीं (पुरानी एंट्री)','उपलब्ध नाही (जुनी नोंद)'):money(r.before))}${line(tr('Balance after entry','एंट्री के बाद बकाया','नोंदीनंतर बाकी'),r.after==null?'—':money(r.after))}${line(tr('Date','तारीख','दिनांक'),r.created)}${line(tr('Receipt ID','रसीद आईडी','पावती आयडी'),r.receipt_id)}${line(tr('Status','स्थिति','स्थिती'),r.reversed?tr('Reversed','सुधारा गया','दुरुस्त केले'):r.note.startsWith('Demo')?tr('Fictional demo entry','काल्पनिक एंट्री','काल्पनिक नोंद'):tr('Confirmed ledger entry','पुष्टि की गई एंट्री','पुष्टी केलेली नोंद'))}</dl><p>Sharma Kirana · HisabLock</p><button onclick="window.print()">Print / Save PDF</button></main></html>`;downloadFile(r.receipt_id+'.html',content,'text/html;charset=utf-8');});});
let tourStep=0;const tour=[['Choose your language','अपनी भाषा चुनें','आपली भाषा निवडा','Select Hindi, English or Marathi in the voice panel.','वॉइस पैनल में भाषा चुनें।','व्हॉइस पॅनेलमध्ये भाषा निवडा.'],['Speak or type','बोलें या लिखें','बोला किंवा लिहा','Try a credit entry, then check its name and amount.','उधार बोलें, नाम और रकम जाँचें।','उधारी बोला, नाव व रक्कम तपासा.'],['Confirm and get a receipt','पुष्टि करें और रसीद लें','पुष्टी करा आणि पावती घ्या','Nothing is saved until you confirm. Download a receipt afterwards.','पुष्टि से पहले कुछ नहीं जुड़ता। फिर रसीद लें।','पुष्टीपूर्वी नोंद होत नाही. नंतर पावती घ्या.'],['Own your data','डेटा आपके पास','डेटा आपल्या मालकीचा','Open Try it for real tests and a downloadable backup.','परीक्षण और बैकअप के लिए Try it खोलें।','चाचणी व बॅकअपसाठी Try it उघडा.']];
function showTour(){let dialog=$('tourDialog');if(!dialog){dialog=document.createElement('dialog');dialog.id='tourDialog';dialog.className='tour';document.body.append(dialog);}const q=tour[tourStep];dialog.innerHTML=`<small>SMART KHATA · ${tourStep+1}/${tour.length}</small><h2>${tr(...q.slice(0,3))}</h2><p>${tr(...q.slice(3))}</p><div class="tourbuttons"><button class="secondary" id="tourClose">${tr('Skip','छोड़ें','वगळा')}</button><button class="primary" id="tourNext">${tourStep===tour.length-1?tr('Done','पूरा','पूर्ण'):tr('Next','आगे','पुढे')}</button></div>`;$('tourClose').onclick=()=>{dialog.close();localStorage.setItem('hb-tour','done');};$('tourNext').onclick=()=>{if(++tourStep===tour.length){dialog.close();localStorage.setItem('hb-tour','done');}else showTour();};if(!dialog.open)dialog.showModal();}
$('walk').onclick=()=>{tourStep=0;showTour();};
// Static UI localization. Original English text is retained for switching languages;
// customer names, commands and financial values are never translated.
const dictionary={};
const pairs=`Overview|सारांश|आढावा
Voice studio|वॉइस स्टूडियो|व्हॉइस स्टुडिओ
Customers|ग्राहक|ग्राहक
Activity|लेनदेन|व्यवहार
Insights|जानकारी|विश्लेषण
Promises|वादे|वचने
Try it|आज़माएँ|प्रयत्न करा
Guide|मार्गदर्शिका|मार्गदर्शक
Theme|थीम|थीम
Demo workspace|डेमो कार्यक्षेत्र|डेमो कार्यक्षेत्र
WORKSPACE|कार्यक्षेत्र|कार्यक्षेत्र
HisabLock active|हिसाबलॉक सक्रिय|हिशोबलॉक सक्रिय
Every financial entry is confirmed.|हर वित्तीय एंट्री की पुष्टि होती है।|प्रत्येक आर्थिक नोंदीची पुष्टी होते.
Your shop, in focus.|आपकी दुकान, आपका हिसाब।|आपले दुकान, आपला हिशोब.
A clearer picture of your daily hisab.|दैनिक हिसाब की साफ जानकारी।|दैनंदिन हिशोबाचे स्पष्ट चित्र.
VOICE-FIRST BOOKKEEPING|बोलकर बहीखाता|बोलून हिशोब
Less writing.|कम लिखें।|कमी लेखन.
More business.|ज़्यादा व्यापार।|अधिक व्यवसाय.
Your daily accounts, one conversation away.|बातचीत से अपना दैनिक हिसाब रखें।|संवादातून रोजचा हिशोब ठेवा.
◉ Start a conversation|◉ बातचीत शुरू करें|◉ संवाद सुरू करा
Total outstanding|कुल बकाया|एकूण बाकी
Credit today ↗|आज का उधार ↗|आजची उधारी ↗
New credit issued|नया उधार दिया|नवीन उधारी दिली
Collected today ↙|आज जमा ↙|आज जमा ↙
Repayments received|प्राप्त भुगतान|मिळालेले भरणे
Entries today|आज की एंट्री|आजच्या नोंदी
Money movement|पैसों का हिसाब|पैशांची ये-जा
Full report →|पूरी रिपोर्ट →|संपूर्ण अहवाल →
Credit issued|दिया गया उधार|दिलेली उधारी
Repayments|भुगतान|भरणे
● Credit|● उधार|● उधारी
● Collected|● जमा|● जमा
Recent activity|हाल की एंट्री|अलीकडील व्यवहार
View all →|सब देखें →|सर्व पहा →
Explore →|देखें →|पहा →
No outstanding credit|कोई बकाया नहीं|बाकी नाही
All customer accounts are settled.|सभी ग्राहकों का हिसाब पूरा है।|सर्व ग्राहकांचे हिशोब पूर्ण आहेत.
Collection trends|वसूली का रुझान|वसुलीचा कल
7 days|7 दिन|7 दिवस
30 days|30 दिन|30 दिवस
Priority collections|प्राथमिक वसूली|प्राधान्य वसुली
🔊 Daily brief|🔊 आज का हिसाब|🔊 आजचा हिशोब
Daily totals (exact values)|दैनिक कुल (सही रकम)|दैनिक एकूण (अचूक रक्कम)
No outstanding balances|कोई बकाया नहीं|बाकी नाही
Customer ledgers|ग्राहकों का हिसाब|ग्राहकांचा हिशोब
Every account, in one place.|सभी खाते एक जगह।|सर्व खाती एकाच ठिकाणी.
All customers|सभी ग्राहक|सर्व ग्राहक
+ Add customer|+ ग्राहक जोड़ें|+ ग्राहक जोडा
Search customer name|ग्राहक का नाम खोजें|ग्राहकाचे नाव शोधा
Search customers|ग्राहक खोजें|ग्राहक शोधा
No matching customer|ग्राहक नहीं मिला|ग्राहक सापडला नाही
Outstanding|बकाया|बाकी
Advance balance|अग्रिम रकम|आगाऊ रक्कम
Customer account history|ग्राहक के खाते का इतिहास|ग्राहक खात्याचा इतिहास
← All customers|← सभी ग्राहक|← सर्व ग्राहक
Outstanding balance|बकाया रकम|बाकी रक्कम
Account history|खाते का इतिहास|खात्याचा इतिहास
No entries|कोई एंट्री नहीं|नोंदी नाहीत
Transaction history|लेनदेन का इतिहास|व्यवहाराचा इतिहास
All confirmed entries and demo opening balances.|सभी पुष्ट एंट्री और डेमो की शुरुआती रकम।|सर्व पुष्टी नोंदी आणि डेमोची प्रारंभिक बाकी.
Credit|उधार|उधारी
Repayment|भुगतान|भरणा
Reversal|सुधार|दुरुस्ती
Receipt ↓|रसीद ↓|पावती ↓
Correct entry ↶|एंट्री सुधारें ↶|नोंद दुरुस्त करा ↶
HISABREMINDER · REVIEW BEFORE SENDING|याद दिलाएँ · भेजने से पहले जाँचें|आठवण · पाठवण्यापूर्वी तपासा
Open WhatsApp ↗|व्हाट्सऐप खोलें ↗|व्हॉट्सॲप उघडा ↗
Choose the customer in WhatsApp. Nothing is sent automatically.|व्हाट्सऐप में ग्राहक चुनें। कुछ अपने आप नहीं भेजा जाता।|व्हॉट्सॲपमध्ये ग्राहक निवडा. आपोआप काही पाठवले जात नाही.
YOUR TALKING LEDGER|आपका बोलता बहीखाता|आपला बोलका हिशोब
Ready to listen|सुनने के लिए तैयार|ऐकण्यासाठी तयार
Listening…|सुन रहा है…|ऐकत आहे…
Speaking…|बोल रहा है…|बोलत आहे…
Understanding…|समझ रहा है…|समजून घेत आहे…
Tap to speak|बोलने के लिए दबाएँ|बोलण्यासाठी दाबा
Tap to stop|रोकने के लिए दबाएँ|थांबवण्यासाठी दाबा
Review transcript before sending|भेजने से पहले सुना हुआ जाँचें|पाठवण्यापूर्वी ऐकलेले तपासा
Continue listening after responses|जवाब के बाद फिर सुनें|उत्तरानंतर पुन्हा ऐका
Browser recognition may need internet.|ब्राउज़र की आवाज़ पहचान को इंटरनेट चाहिए हो सकता है।|ब्राउझरच्या आवाज ओळखीसाठी इंटरनेट लागू शकते.
Or type a command…|या निर्देश लिखें…|किंवा सूचना लिहा…
Type a command|निर्देश लिखें|सूचना लिहा
Send command|निर्देश भेजें|सूचना पाठवा
Start voice recording|आवाज़ रिकॉर्ड करें|आवाज नोंदवा
Stop recording|रिकॉर्डिंग रोकें|रेकॉर्डिंग थांबवा
TRY SAYING|बोलकर देखें|बोलून पहा
+ Ramesh · ₹300 credit|+ Ramesh · ₹300 उधार|+ Ramesh · ₹300 उधारी
↙ Sita · ₹500 repayment|↙ Sita · ₹500 भुगतान|↙ Sita · ₹500 भरणा
◷ Today's summary|◷ आज का हिसाब|◷ आजचा हिशोब
New conversation|नई बातचीत|नवीन संवाद
Fictional demo data · Verify every amount before saving.|काल्पनिक डेमो डेटा · सहेजने से पहले रकम जाँचें।|काल्पनिक डेमो डेटा · जतन करण्यापूर्वी रक्कम तपासा.
Speak, review, confirm. Your ledger does the rest.|बोलें, जाँचें, पुष्टि करें।|बोला, तपासा, पुष्टी करा.
Speak naturally|सहज बोलें|नैसर्गिकपणे बोला
Choose a language, then tap the microphone. For hands-free follow-ups, switch on continuous listening after spoken responses. Every transaction still needs confirmation.|भाषा चुनें और माइक्रोफोन दबाएँ। लगातार बातचीत के लिए फिर सुनने का विकल्प चालू करें। हर लेनदेन की पुष्टि जरूरी है।|भाषा निवडा आणि मायक्रोफोन दाबा. सलग संवादासाठी पुन्हा ऐकणे सुरू करा. प्रत्येक व्यवहाराची पुष्टी आवश्यक आहे.
HisabIQ · Business insights|HisabIQ · व्यापार की जानकारी|HisabIQ · व्यवसाय विश्लेषण
Real calculations from your ledger, not AI guesses.|हिसाब से वास्तविक गणना, कोई AI अनुमान नहीं।|हिशोबातून प्रत्यक्ष गणना, AI अंदाज नाही.
Try HisabBol|HisabBol आज़माएँ|HisabBol वापरून पहा
A hands-on evaluation of the prototype.|प्रोटोटाइप का वास्तविक परीक्षण।|प्रोटोटाइपची प्रत्यक्ष चाचणी.
HISABLOCK · AWAITING CONFIRMATION|हिसाबलॉक · पुष्टि बाकी|हिशोबलॉक · पुष्टी बाकी
Current balance|मौजूदा बकाया|सध्याची बाकी
Projected balance|नया बकाया|नवीन बाकी
✓ Confirm transaction|✓ लेनदेन की पुष्टि|✓ व्यवहाराची पुष्टी
Edit customer / amount / type|ग्राहक / रकम / प्रकार बदलें|ग्राहक / रक्कम / प्रकार बदला
Cancel|रद्द करें|रद्द करा
NEED A LITTLE CLARIFICATION|थोड़ी जानकारी चाहिए|थोडी माहिती हवी
Possible name match only. Choose or speak the exact customer name.|नाम का संभावित मिलान। सही ग्राहक चुनें या बोलें।|नावाचा संभाव्य जुळव. योग्य ग्राहक निवडा किंवा सांगा.
Customer|ग्राहक|ग्राहक
Select customer|ग्राहक चुनें|ग्राहक निवडा
Action|कार्रवाई|कृती
Balance query|बकाया पूछें|बाकी विचारा
Choose action|कार्रवाई चुनें|कृती निवडा
Amount (₹)|रकम (₹)|रक्कम (₹)
Enter exact amount|सही रकम लिखें|अचूक रक्कम लिहा
Continue|आगे बढ़ें|पुढे चला
Download receipt ↓|रसीद डाउनलोड ↓|पावती डाउनलोड ↓
A matching entry was recorded in the last two minutes. Confirm only if this is a separate transaction.|दो मिनट में ऐसी एंट्री दर्ज हुई है। अलग लेनदेन होने पर ही पुष्टि करें।|गेल्या दोन मिनिटांत अशी नोंद झाली आहे. वेगळा व्यवहार असल्यासच पुष्टी करा.
Original entry stays in the audit history.|मूल एंट्री इतिहास में रहेगी।|मूळ नोंद इतिहासात राहील.
Waiting for speech…|आवाज़ की प्रतीक्षा…|आवाजाची प्रतीक्षा…
Review what I heard|सुना हुआ जाँचें|ऐकलेले तपासा
Speech may be unclear. Check the transcript below.|आवाज़ अस्पष्ट हो सकती है। नीचे लिखे शब्द जाँचें।|आवाज अस्पष्ट असू शकतो. खालील शब्द तपासा.
Review or send the transcript below.|नीचे लिखे शब्द जाँचें या भेजें।|खालील शब्द तपासा किंवा पाठवा.
Tap the microphone to retry, or type below.|फिर माइक्रोफोन दबाएँ या लिखें।|पुन्हा मायक्रोफोन दाबा किंवा लिहा.
Namaste! Tell me whose hisab you'd like to update.|नमस्ते! किसका हिसाब करना है?|नमस्कार! कोणाचा हिशोब करायचा आहे?
Try again|फिर कोशिश करें|पुन्हा प्रयत्न करा
Text mode|लिखने का मोड|लेखन मोड
GUIDED EVALUATION · REAL LEDGER OPERATIONS|वास्तविक हिसाब परीक्षण|प्रत्यक्ष हिशोब चाचणी
Experience HisabBol in six steps|छह चरणों में HisabBol आज़माएँ|सहा टप्प्यांत HisabBol वापरा
Open voice studio →|वॉइस स्टूडियो खोलें →|व्हॉइस स्टुडिओ उघडा →
Try command →|आज़माएँ →|प्रयत्न करा →
Record credit|उधार जोड़ें|उधारी नोंदवा
Follow-up conversation|आगे की बातचीत|पुढील संवाद
Uncertain customer|अस्पष्ट ग्राहक|संदिग्ध ग्राहक
Ambiguous amount|अस्पष्ट रकम|संदिग्ध रक्कम
Daily report|दैनिक रिपोर्ट|दैनिक अहवाल
Audit correction|एंट्री सुधार|नोंद दुरुस्ती
Use a new conversation to clear context. Transactions persist across restarts.|संदर्भ हटाने के लिए नई बातचीत शुरू करें। एंट्री सुरक्षित रहती हैं।|संदर्भ हटवण्यासाठी नवीन संवाद सुरू करा. नोंदी टिकून राहतात.
✧ HISABIQ · COLLECTION OPPORTUNITY|✧ HISABIQ · वसूली का अवसर|✧ HISABIQ · वसुलीची संधी
IST · Bar heights show magnitudes; net adjustments are included in totals and tooltips.|IST · बार रकम दिखाते हैं; कुल में सुधार शामिल हैं।|IST · बार रक्कम दाखवतात; एकूण रकमेत दुरुस्ती समाविष्ट आहे.
Try each command by voice, or use the example to test the same backend. No simulated recognition or financial results. Sample accounts are fictional.|आवाज़ या उदाहरण से वास्तविक हिसाब जाँचें। कोई नकली परिणाम नहीं। खाते काल्पनिक हैं।|आवाज किंवा उदाहरणातून प्रत्यक्ष हिशोब तपासा. बनावट निकाल नाहीत. खाती काल्पनिक आहेत.
Check that the balance changes only after confirmation.|जाँचें कि पुष्टि के बाद ही बकाया बदले।|पुष्टीनंतरच बाकी बदलते हे तपासा.
First confirm a Ramesh transaction, then use this command.|पहले Ramesh का लेनदेन पुष्ट करें, फिर यह बोलें।|आधी Ramesh चा व्यवहार पुष्ट करा, मग हे बोला.
Choose the correct Amit.|सही Amit चुनें।|योग्य Amit निवडा.
Enter one exact amount or cancel.|एक सही रकम लिखें या रद्द करें।|एक अचूक रक्कम लिहा किंवा रद्द करा.
Compare the spoken report with the dashboard.|बोली गई रिपोर्ट और डैशबोर्ड मिलाएँ।|बोललेला अहवाल आणि डॅशबोर्ड जुळवा.
Review and explicitly confirm the linked reversal.|सुधार की जाँच और पुष्टि करें।|दुरुस्ती तपासा आणि पुष्टी करा.`;
for(const line of pairs.split('\n')){const [en,hi,mr]=line.split('|');dictionary[en]=[hi,mr];}
const originals=new WeakMap(),attrs=new WeakMap();let translating=false;
function translateString(s){const lang=locale();if(lang==='en-IN')return s;let ix=lang==='mr-IN'?1:0;let v=dictionary[s];if(v)return v[ix];const dynamic=[[/^(\d+) customers with credit$/,'$1 ग्राहकों का उधार','$1 ग्राहकांची उधारी'],[/^(\d+) customer accounts$/,'$1 ग्राहक खाते','$1 ग्राहक खाती'],[/^(₹[\d,.]+) across (\d+) top accounts$/,'$2 बड़े खातों में $1','$2 मोठ्या खात्यांत $1'],[/^(\d+) customers have balances\. Review your largest accounts first\.$/,'$1 ग्राहकों का बकाया है। बड़े खाते पहले देखें।','$1 ग्राहकांची बाकी आहे. मोठी खाती आधी पहा.'],[/^Credit · /,'उधार · ','उधारी · '],[/^Repayment · /,'भुगतान · ','भरणा · '],[/^Reversal · /,'सुधार · ','दुरुस्ती · '],[/^SCENARIO (\d+)$/,'परीक्षण $1','चाचणी $1']];for(const [r,h,m] of dynamic)if(r.test(s))return s.replace(r,ix?m:h);return s;}
function translateUI(){if(translating)return;translating=true;try{const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=walker.nextNode()){if(n.parentElement.closest('script,style,code,.bubble,.customerrow b,.item b,option[value]:not([value="credit"]):not([value="repayment"]):not([value="balance"])'))continue;const value=n.nodeValue.trim();if(!value)continue;const prev=originals.get(n);const original=prev&&prev.last===value?prev.source:value;const next=translateString(original);if(next!==value)n.nodeValue=n.nodeValue.replace(value,next);originals.set(n,{source:original,last:next});}for(const el of document.querySelectorAll('[placeholder],[aria-label]')){let saved=attrs.get(el)||{};for(const a of ['placeholder','aria-label']){if(!el.hasAttribute(a))continue;const v=el.getAttribute(a);const source=saved[a]&&saved[a].last===v?saved[a].source:v;const next=translateString(source);if(v!==next)el.setAttribute(a,next);saved[a]={source,last:next};}attrs.set(el,saved);}}finally{translating=false;}}
let translationQueued=false;new MutationObserver(()=>{if(!translationQueued){translationQueued=true;queueMicrotask(()=>{translationQueued=false;translateUI();});}}).observe(document.body,{childList:true,characterData:true,subtree:true});
// On first launch the guide is available without blocking the judges' main screen.
if(!localStorage.getItem('hb-tour'))$('walk').classList.add('guide-highlight');
$('conversation').firstElementChild.textContent=tr('Namaste! Tell me whose hisab you’d like to update.','नमस्ते! किसका हिसाब करना है?','नमस्कार! कोणाचा हिशोब करायचा आहे?');
translateUI();

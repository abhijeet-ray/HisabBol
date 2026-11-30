/* Curated commands execute the real local workflow. */
const exampleItems=[
  [
    "credit",
    "Add credit in Hindi",
    "Ramesh ko 300 rupaye udhaar likh do",
    "Review ₹300 credit for Ramesh Sharma.",
    [
      "ready",
      "credit",
      30000
    ]
  ],
  [
    "payment",
    "Receive payment",
    "Receive 500 rupees from Sita",
    "Review a ₹500 repayment if the balance permits it.",
    [
      "ready",
      "repayment",
      50000
    ]
  ],
  [
    "credit",
    "Hindi spoken amount",
    "रमेश को ढाई सौ रुपये उधार दो",
    "Review ₹250 credit.",
    [
      "ready",
      "credit",
      25000
    ]
  ],
  [
    "payment",
    "Marathi repayment",
    "रमेशने दोनशे रुपये परत दिले",
    "Review ₹200 repayment.",
    [
      "ready",
      "repayment",
      20000
    ]
  ],
  [
    "questions",
    "Customer balance",
    "Ramesh ka kitna baaki hai?",
    "Read the current outstanding balance.",
    [
      "answer",
      "balance",
      null
    ]
  ],
  [
    "questions",
    "Today’s summary",
    "Aaj ka hisab batao",
    "Read credit issued and payments collected today.",
    [
      "answer",
      "today",
      null
    ]
  ],
  [
    "questions",
    "Pending payments",
    "Show pending payments",
    "Show outstanding customers.",
    [
      "answer",
      "pending",
      null
    ]
  ],
  [
    "safety",
    "Missing customer and amount",
    "Udhaar likh do",
    "Reply with Ramesh, then 350, then review and confirm.",
    [
      "clarify",
      "credit",
      null
    ]
  ],
  [
    "safety",
    "Similar names",
    "Amit ne 500 rupaye diye",
    "Choose Amit Verma or Amit Patel.",
    [
      "clarify",
      "repayment",
      50000
    ]
  ],
  [
    "customers",
    "Create a customer",
    "Add new customer Rahul Verma",
    "Review the name and approve customer creation.",
    null
  ],
  [
    "customers",
    "Payment promise",
    "Ramesh will pay 500 tomorrow",
    "Review promise details; no repayment is recorded.",
    null
  ],
  [
    "questions",
    "Closing report",
    "Aaj ka hisab band karo",
    "Open a real downloadable daily report.",
    null
  ]
];
const exampleCategories={all:['All','सभी','सर्व'],credit:['Credit','उधार','उधारी'],payment:['Repayments','भुगतान','भरणा'],questions:['Questions & reports','सवाल और रिपोर्ट','प्रश्न व अहवाल'],safety:['Safety & guided flow','सुरक्षा और बातचीत','सुरक्षा व संवाद'],customers:['Customers & promises','ग्राहक और वादे','ग्राहक व वचने']};
let exampleCategory='all', exampleSearch='';
function exampleLibrary(){return `<section class="examplelibrary"><div class="sectionhead"><div><h2>${tr('Try HisabBol','हिसाबबोल आज़माएँ','हिसाबबोल वापरून पहा')}</h2><p>${tr('Speak these commands or run the actual local workflow. Nothing is saved until confirmed.','ये कमांड बोलें या वास्तविक स्थानीय प्रक्रिया चलाएँ। पुष्टि से पहले कुछ दर्ज नहीं होता।','या आज्ञा बोला किंवा प्रत्यक्ष स्थानिक प्रक्रिया चालवा. पुष्टीशिवाय नोंद होत नाही.')}</p></div></div><div class="examplefilters" role="group" aria-label="Command categories">${Object.entries(exampleCategories).map(([k,v])=>`<button class="secondary" data-example-category="${k}" aria-pressed="${exampleCategory===k}">${tr(...v)}</button>`).join('')}</div><input id="exampleSearch" type="search" aria-label="Search commands" placeholder="${tr('Search commands…','कमांड खोजें…','आज्ञा शोधा…')}" value="${esc(exampleSearch)}"><p id="exampleCount" class="examplecount" role="status"></p><div id="exampleResults" class="examplegrid"></div><details class="panel example-sequences" open><summary>${tr('Start guided demo','निर्देशित डेमो शुरू करें','मार्गदर्शित डेमो सुरू करा')}</summary><p>${tr('Run the first command, then speak or type each reply in the voice panel. Review the actual result before confirming.','पहली कमांड चलाएँ, फिर हर जवाब बोलें या लिखें। पुष्टि से पहले परिणाम जाँचें।','पहिली आज्ञा चालवा, मग प्रत्येक उत्तर बोला किंवा लिहा. पुष्टीपूर्वी परिणाम तपासा.')}</p><div class="sequencegrid">${[['Guided credit',['Udhaar likh do','Ramesh','350','Haan']],['Amount correction',['Ramesh ko 300 rupaye udhaar likh do','Nahi, 450 kar do','Haan']],['Remember a customer',['Ramesh ko 300 rupaye udhaar likh do','Haan','Usne abhi 200 wapas bhi diye','Haan']]].map(([title,steps])=>`<div><b>${esc(title)}</b><ol>${steps.map(t=>`<li><code>${esc(t)}</code></li>`).join('')}</ol><button class="secondary" data-library-run="${exampleItems.findIndex(x=>x[2]===steps[0])}">${tr('Start sequence','बातचीत शुरू करें','संवाद सुरू करा')}</button></div>`).join('')}</div></details></section>`;}
function drawExamples(){const results=$('exampleResults');if(!results)return;const q=exampleSearch.toLowerCase().trim();const rows=exampleItems.map((r,i)=>[r,i]).filter(([r])=>(exampleCategory==='all'||r[0]===exampleCategory)&&(!q||r.slice(1,4).join(' ').toLowerCase().includes(q)));$('exampleCount').textContent=`${rows.length} / ${exampleItems.length} ${tr('commands','कमांड','आज्ञा')}`;results.innerHTML=rows.map(([r,i])=>`<article class="tile exampletile"><small>${tr(...exampleCategories[r[0]])}</small><h3>${esc(r[1])}</h3><code>${esc(r[2])}</code><p>${esc(r[3])}</p><div class="flowrow"><button class="primary" data-library-run="${i}">${tr('Try command','आज़माएँ','वापरून पहा')} →</button><button class="secondary" data-library-copy="${i}">${tr('Copy','कॉपी','कॉपी')}</button></div></article>`).join('')||`<p>${tr('No matching commands','कोई कमांड नहीं मिली','आज्ञा सापडली नाही')}</p>`;}
const renderWithCare=render;
render=function(){renderWithCare();if(page!=='demo')return;const grid=$('content').querySelector('.demo-grid');if(grid){grid.outerHTML=exampleLibrary();drawExamples();$('exampleSearch').oninput=e=>{exampleSearch=e.target.value;drawExamples();};}const extra=$('content').querySelector('.old-demo-challenges');if(extra)extra.remove();};
function runLibrary(index){const row=exampleItems[index];if(!row)return;if(busy||recorder||draft||clarify||addingName||onboardingName){notify(tr('Finish or cancel the current conversation first.','पहले वर्तमान बातचीत पूरी या रद्द करें।','आधी सध्याचा संवाद पूर्ण किंवा रद्द करा.'));return;}if(!sandbox){location.href='/sandbox/?example='+index;return;}revealAssistant();return submit(row[2]);}
document.addEventListener('click',e=>{const b=e.target.closest('[data-example-category],[data-library-run],[data-library-copy]');if(!b)return;if(b.dataset.exampleCategory){exampleCategory=b.dataset.exampleCategory;for(const item of document.querySelectorAll('[data-example-category]'))item.setAttribute('aria-pressed',String(item===b));drawExamples();return;}if(b.dataset.libraryRun!==undefined){runLibrary(Number(b.dataset.libraryRun));return;}const row=exampleItems[Number(b.dataset.libraryCopy)];if(!row)return;if(navigator.clipboard?.writeText){navigator.clipboard.writeText(row[2]).then(()=>notify(tr('Command copied','कमांड कॉपी हुई','आज्ञा कॉपी झाली'))).catch(()=>{$('text').value=row[2];revealAssistant();$('text').focus();});}else{$('text').value=row[2];revealAssistant();$('text').focus();}});
const launchIndex=new URLSearchParams(location.search).get('example');if(sandbox&&launchIndex!==null&&/^\d+$/.test(launchIndex)&&exampleItems[Number(launchIndex)]){const launch=setInterval(()=>{if(data.customers.length){clearInterval(launch);history.replaceState(null,'','/sandbox/');go('demo');runLibrary(Number(launchIndex));}},100);setTimeout(()=>clearInterval(launch),10000);}

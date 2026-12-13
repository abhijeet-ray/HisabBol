/* Used by baseline_smoke.py with a disposable Chrome profile and loopback server. */
const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const {setTimeout: delay} = require('node:timers/promises');

async function until(read, label) {
    for (let attempt = 0; attempt < 100; attempt++) {
        const result = await read();
        if (result) return result;
        await delay(100);
    }
    throw Error('Timed out waiting for ' + label);
}

async function main() {
    const [chrome, base, folder] = process.argv.slice(2);
    assert.equal(new URL(base).hostname, '127.0.0.1');
    const profile = path.join(folder, 'chrome');
    const child = spawn(chrome, ['--headless', '--disable-gpu', '--no-first-run',
        '--disable-background-networking', '--remote-debugging-port=0',
        '--user-data-dir=' + profile, 'about:blank'], {stdio: 'ignore'});
    const exited = new Promise((resolve, reject) => {
        child.once('exit', resolve);
        child.once('error', reject);
    });
    let ws;
    try {
        const port = await until(async () => {
            try {
                return (await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0];
            } catch (error) {
                if (!['ENOENT','EBUSY'].includes(error.code)) throw error;
            }
        }, 'Chrome debugger');
        const pages = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
        ws = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
        await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
        const pending = new Map();
        let sequence = 0;
        ws.onmessage = event => {
            const message = JSON.parse(event.data);
            if (pending.has(message.id)) {
                pending.get(message.id)(message);
                pending.delete(message.id);
            }
        };
        async function call(method, params = {}) {
            const id = ++sequence;
            const response = new Promise(resolve => pending.set(id, resolve));
            ws.send(JSON.stringify({id, method, params}));
            const message = await response;
            if (message.error) throw Error(message.error.message);
            return message.result;
        }
        async function evaluate(expression) {
            const result = await call('Runtime.evaluate', {expression, returnByValue: true});
            if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
            return result.result.value;
        }
        async function screenshot(name){
            const target=process.env.HB_POCKET_SCREENSHOTS;
            if(!target)return;
            await fs.mkdir(target,{recursive:true});
            const result=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
            await fs.writeFile(path.join(target,name+'.png'),Buffer.from(result.data,'base64'));
        }
        async function key(name,virtualKey) {
            const params={key:name,code:name,windowsVirtualKeyCode:virtualKey};
            await call('Input.dispatchKeyEvent',{type:'keyDown',...params,...(name==='Enter'?{text:'\r',unmodifiedText:'\r'}:{})});
            await call('Input.dispatchKeyEvent',{type:'keyUp',...params});
        }
        async function setViewport(width,height=844){
            await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
        }
        await call('Emulation.setFocusEmulationEnabled',{enabled:true});
        const finaleWidths = [320, 360, 390, 430, 640, 768, 1024, 1280, 1440, 1920];
        for (const width of finaleWidths) {
            await setViewport(width);
            await call('Page.navigate', {url: base + '/sandbox/'});
            await until(() => evaluate("typeof data !== 'undefined' && data.customers.length === 6 && !!document.querySelector('.stat-grid')"), 'seeded dashboard');
            const [viewport, scroll, mic] = await evaluate("[innerWidth, document.documentElement.scrollWidth, document.querySelector('#mic').getBoundingClientRect().width]");
            assert.equal(viewport, width);
            assert.ok(scroll <= width && mic >= 44);
            assert.equal(await evaluate("document.querySelector('nav').scrollWidth <= document.querySelector('nav').clientWidth"),true);
            console.log('PASS dashboard viewport=%d scroll=%d mic=%d', viewport, scroll, mic);
            if(width<=430){
                for(const theme of ['light','dark']){
                    await evaluate(`applyTheme('${theme}')`);
                    assert.deepEqual(await evaluate(`(() => {
                        const dock=document.querySelector('aside').getBoundingClientRect();
                        const buttons=[...document.querySelectorAll('nav > button')].filter(button=>button.checkVisibility());
                        const ok=dock.left>=11 && dock.right<=innerWidth-11 && dock.bottom<=innerHeight-11
                            && buttons.length===5 && buttons.every(button=>{
                                const box=button.getBoundingClientRect();
                                return box.width>=44 && box.height>=44 && button.scrollWidth<=button.clientWidth;
                            });
                        return ok || {dock:dock.toJSON(),buttons:buttons.map(button=>[button.id,button.innerText,button.offsetWidth,button.offsetHeight,button.scrollWidth,button.clientWidth])};
                    })()`),true,`dock geometry at ${width} in ${theme}`);
                    await delay(180);
                    const activeContrast=await evaluate(`(() => {
                        const active=document.querySelector('nav > button[aria-current=page]');
                        const luma=color=>color.match(/[0-9.]+/g).slice(0,3).map(Number).reduce((sum,value,index)=>{
                            const srgb=value/255;
                            return sum+[.2126,.7152,.0722][index]*(srgb<=.04045?srgb/12.92:((srgb+.055)/1.055)**2.4);
                        },0);
                        const [high,low]=[luma(getComputedStyle(active).color),luma(getComputedStyle(active).backgroundColor)].sort((a,b)=>b-a);
                        return (high+.05)/(low+.05);
                    })()`);
                    assert.ok(activeContrast>=4.5,`active dock label at ${width} in ${theme}: ${activeContrast}`);
                    await screenshot(`micro-dock-${width}-${theme}`);
                    await evaluate("document.querySelector('#typeDictate').click()");
                    await delay(100);
                    assert.deepEqual(await evaluate("[document.activeElement.id,getComputedStyle(document.querySelector('aside')).position,document.querySelector('#text').matches(':focus')]"),['text','static',true]);
                    await setViewport(width,410);
                    assert.equal(await evaluate("document.activeElement.id==='text' && getComputedStyle(document.querySelector('aside')).position!=='fixed'"),true);
                    await setViewport(width);
                    await evaluate("document.querySelector('#voiceCompact').click();window.scrollTo(0,0)");
                }
                await evaluate("applyTheme('light')");
            }
            if(width===390 || width===1280){
                const prefix=width===390?'mobile-overview-390':'desktop-1280';
                await screenshot(prefix);
                await evaluate("applyTheme('dark')");
                await delay(180);
                await screenshot(prefix+'-dark');
                await evaluate("applyTheme('light')");
            }
        }
        if(process.env.HB_POCKET_SCREENSHOTS){
            await setViewport(1280,900);
            await evaluate("window.scrollTo(0,0)");
            await screenshot('desktop-voice-rail');
            await setViewport(390,844);
            for (const page of ['customers','history','insights','home']) {
                await evaluate("document.querySelector('[data-page="+page+"]').click();window.scrollTo(0,0)");
                assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
                if(page!=='home')await screenshot('mobile-'+page);
            }
            await until(()=>evaluate("!!document.querySelector('#careHost .tile')"),'overview data before voice capture');
            await evaluate("document.querySelector('#voiceJump').click();document.querySelector('#voiceStudio').scrollIntoView({block:'start',behavior:'instant'})");
            await until(()=>evaluate("(() => {const r=document.querySelector('#mic').getBoundingClientRect();return r.top>=0 && r.bottom<innerHeight-120})()"),'mobile voice in frame');
            await delay(180);
            await screenshot('mobile-voice');
            for (const [locale,tag] of [['hi-IN','hindi'],['mr-IN','marathi']]) {
                await evaluate("document.querySelector('#lang').value='"+locale+"';document.querySelector('#lang').onchange();window.scrollTo(0,0)");
                assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
                await screenshot('mobile-'+tag);
            }
            await evaluate("document.querySelector('#lang').value='en-IN';document.querySelector('#lang').onchange()");
        }
        await setViewport(390,844);
        await call('Page.navigate',{url:base+'/sandbox/'});
        await until(()=>evaluate("!!document.querySelector('#mobileVoiceSlot #voiceStudio') && document.querySelector('.stat-grid')?.isConnected"),'reference home');
        assert.equal(await evaluate("document.querySelector('#mic').checkVisibility() && document.querySelector('#mic').getBoundingClientRect().width>=100 && !document.querySelector('#command').checkVisibility()"),true);
        await evaluate("document.querySelector('#typeDictate').click()");
        assert.equal(await evaluate("document.querySelector('#command').checkVisibility() && document.activeElement.id==='text'"),true);
        await evaluate("document.querySelector('#voiceCompact').click()");
        assert.equal(await evaluate("!document.querySelector('#command').checkVisibility() && document.activeElement.id==='mic'"),true);
        for(const page of ['insights','promises','demo']){
            await evaluate(`document.querySelector('#workspaceMoreButton').click();document.querySelector('#workspaceMore [data-page=${page}]').click()`);
            assert.equal(await evaluate(`!document.querySelector('#workspaceMore').open && document.querySelector('[data-page=${page}]').getAttribute('aria-current')==='page'`),true);
        }
        await evaluate("document.querySelector('[data-page=home]').click()");
        console.log('PASS full-size idle voice orb, real dictation expansion, minimize and retained More destinations');
        await setViewport(640,360);
        assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
        await setViewport(320);
        for (const page of ['customers','history','home']){
            await evaluate(`document.querySelector('[data-page=${page}]').click()`);
            assert.equal(await evaluate("document.documentElement.scrollWidth<=innerWidth && document.querySelector('[data-page="+page+"]').getAttribute('aria-current')==='page'"),true);
        }
        await evaluate("document.querySelector('#mode').click();document.querySelector('#theme').click()");
        assert.equal(await evaluate("document.body.classList.contains('simple-mode') && document.documentElement.dataset.theme==='dark' && document.documentElement.scrollWidth<=innerWidth"),true);
        await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
        await evaluate("document.querySelector('#voiceJump').click()");
        assert.equal(await evaluate("document.activeElement.id==='voiceStudio'"),true);
        await evaluate("document.querySelector('#voiceSettings').click()");
        assert.equal(await evaluate("document.querySelector('#voicePrefs').open && document.querySelector('#voicePrefs').getBoundingClientRect().width<=innerWidth"),true);
        await key('Escape',27);
        await until(()=>evaluate("document.activeElement.id==='voiceSettings'"),'settings focus restoration');
        await evaluate("document.querySelector('#mode').click();document.querySelector('#theme').click()");
        console.log('PASS mobile navigation, 640×360 landscape, dark Simple mode and settings focus');
        assert.equal(await evaluate("document.querySelector('#dockMic').getBoundingClientRect().height>=44"),true);
        await evaluate("document.querySelector('#text').value='Unsent dictated text';document.querySelector('#dockMic').click()");
        assert.equal(await evaluate("!recorder && document.querySelector('#text').value==='Unsent dictated text' && document.activeElement.id==='text'"),true);
        await evaluate(`document.querySelector('#text').value='Ramesh paid 75 yesterday';
            document.querySelector('#command').requestSubmit()`);
        await until(() => evaluate("!!document.querySelector('[data-flow-choice=today]')"), 'date choice');
        assert.equal(await evaluate("document.activeElement.id"),'clarificationTitle');
        await evaluate("document.querySelector('[data-flow-choice=today]').click()");
        await until(() => evaluate("!!document.querySelector('#confirm') && draft?.amount===7500"), 'fresh review');
        await evaluate("document.querySelector('#cancel').click()");
        await until(() => evaluate("!draft && !document.querySelector('#confirm')"), 'cancelled review');
        assert.equal(await evaluate("document.activeElement.id"),'typeDictate');
        console.log('PASS rendered date choice, fresh review and cancellation');
        await evaluate("document.querySelector('#typeDictate').click()");
        assert.equal(await evaluate("document.activeElement.id"),'text');
        await call('Input.insertText',{text:'RAMESH\n CREDIT ₹25.'});
        assert.equal(await evaluate("document.querySelector('#text').value"),'RAMESH\n CREDIT ₹25.');
        await evaluate("document.querySelector('#mic').click()");
        assert.equal(await evaluate("!recorder && !draft && document.activeElement.id==='text'"),true);
        await evaluate("document.querySelector('#text').select()");
        await call('Input.insertText',{text:'RAMESH\n CREDIT ₹35.'});
        await key('Enter',13);
        await until(()=>evaluate("draft?.amount===3500 && !busy"),'editable dictation review');
        assert.equal(await evaluate("document.activeElement.id"),'reviewTitle');
        const tree=await call('Accessibility.getFullAXTree');
        const heading=tree.nodes.find(n=>n.role?.value==='heading' && n.name?.value==='Review transaction');
        assert.ok(heading?.description?.value.includes('Ramesh Sharma'));
        for(const term of ['Credit','₹35','Current outstanding','Projected outstanding']){
            assert.ok(heading.description.value.includes(term),term);
        }
        assert.equal(await evaluate("document.querySelector('#confirm').getBoundingClientRect().height>=44 && document.querySelector('#cancel').getBoundingClientRect().height>=44 && document.documentElement.scrollWidth<=innerWidth"),true);
        assert.equal(await evaluate("getComputedStyle(document.querySelector('aside')).position!=='fixed'"),true);
        await screenshot('mobile-review-320');
        for(const [locale,title] of [['hi-IN','लेनदेन की समीक्षा'],['mr-IN','व्यवहार तपासा'],['en-IN','Review transaction']]){
            await evaluate(`document.querySelector('#lang').value=${JSON.stringify(locale)};document.querySelector('#lang').onchange()`);
            assert.equal(await evaluate("document.querySelector('#reviewTitle').textContent"),title);
            assert.equal(await evaluate("document.documentElement.scrollWidth<=innerWidth"),true);
        }
        for(const theme of ['light','dark']){
            const contrast=await evaluate(`applyTheme('${theme}'); (() => {
                const style=getComputedStyle(document.querySelector('.transaction-review'));
                const lightness = color => color.match(/[\\d.]+/g).slice(0,3).map(x => {
                    const c=Number(x)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
                }).reduce((value,x,i)=>value+x*[.2126,.7152,.0722][i],0);
                const [fg,bg]=[style.color,style.backgroundColor].map(lightness).sort((a,b)=>b-a);
                return (fg+.05)/(bg+.05);
            })()`);
            assert.ok(contrast>=4.5,`${theme} review contrast ${contrast}`);
            console.log('PASS %s review text contrast %.2f',theme,contrast.toFixed(2));
        }
        for(const width of finaleWidths){
            await setViewport(width, width===640 ? 360 : 844);
            assert.equal(await evaluate(`(() => {
                const root=document.documentElement;
                if(root.scrollWidth>innerWidth)return false;
                return [...document.querySelectorAll('#reviewTerms dd')].every(el=>el.scrollWidth<=el.clientWidth);
            })()`),true,'financial terms fit at '+width);
            for(const id of ['confirm','cancel']){
                assert.equal(await evaluate(`(() => {
                    const el=document.getElementById('${id}');
                    el.scrollIntoView({block:'center'});
                    const box=el.getBoundingClientRect();
                    const hit=document.elementFromPoint(box.left+box.width/2,box.top+box.height/2);
                    return box.height>=44 && (hit===el || el.contains(hit));
                })()`),true,`${id} reachable at ${width}`);
            }
        }
        // 640 CSS pixels models the reflow budget of a 1280px viewport at 200%.
        await setViewport(640,422);
        assert.equal(await evaluate("document.documentElement.scrollWidth<=innerWidth"),true);
        for(const width of [390,1280]){
            await setViewport(width,844);
            for(const theme of ['light','dark']){
                for(const locale of ['hi-IN','mr-IN','en-IN']){
                    await evaluate(`applyTheme('${theme}');document.querySelector('#lang').value='${locale}';document.querySelector('#lang').onchange()`);
                    assert.equal(await evaluate("document.documentElement.scrollWidth<=innerWidth && document.querySelector('#reviewTerms').scrollWidth<=document.querySelector('#reviewTerms').clientWidth"),true);
                }
                await evaluate("document.querySelector('#reviewTitle').scrollIntoView({block:'start'})");
                await screenshot('review-'+width+'-'+theme);
            }
        }
        console.log('PASS review reflow, visible 44px controls at all 10 widths, landscape, 200% equivalent layout, three languages and both themes');
        await setViewport(320);
        await evaluate("applyTheme('light')");
        const id=await evaluate('draft.id');
        await evaluate("document.querySelector('#text').focus()");
        await call('Input.insertText',{text:'Confirm credit.'});
        await key('Enter',13);
        assert.equal(await evaluate('draft.id'),id);
        await evaluate("document.querySelector('#reviewTitle').focus()");
        async function post(route,body){
            const response=await fetch(base+'/sandbox/api/'+route,{method:'POST',
                headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
            assert.equal(response.status,200);
            return response.json();
        }
        const revision=await evaluate('draft.review_revision');
        const other=await post('drafts',{customer_id:'ramesh',kind:'credit',amount:100,
            operation_id:require('node:crypto').randomUUID()});
        await post('drafts/'+other.id+'/confirm',{confirm:true,reviewed_kind:'credit',review_revision:other.review_revision});
        await key('Tab',9);
        assert.equal(await evaluate("document.activeElement.id"),'confirm');
        await key('Enter',13);
        try{
            await until(()=>evaluate(`draft && draft.review_revision!==${JSON.stringify(revision)} && !busy`),'fresh stale review');
        }catch(error){
            console.error(await evaluate("JSON.stringify({busy, recording, voiceChecking, focus:document.activeElement.id, revision:draft?.review_revision, reply:document.querySelector('#lastReply').textContent})"));
            throw error;
        }
        assert.equal(await evaluate("document.activeElement.id"),'reviewTitle');
        assert.equal((await fetch(base+'/sandbox/api/dashboard').then(r=>r.json())).history.some(e=>e.id===id),false);
        await key('Tab',9);
        assert.equal(await evaluate("document.activeElement.id"),'confirm');
        await key('Enter',13);
        await until(()=>evaluate("!draft && !busy"),'explicit confirmation');
        assert.equal(await evaluate("document.activeElement.id"),'savedTitle');
        const ledger=await fetch(base+'/sandbox/api/dashboard').then(r=>r.json());
        assert.equal(ledger.history.filter(entry=>entry.id===id && entry.amount===3500).length,1);
        console.log('PASS rendered focus, multiline text insertion, keyboard submit and explicit confirmation');
        await evaluate(`muted=true; document.querySelector('#text').value="Give me today's business summary.";
            document.querySelector('#command').requestSubmit()`);
        await until(()=>evaluate("!document.querySelector('#businessBriefing').hidden && !busy"),'business briefing');
        const briefing=await fetch(base+'/sandbox/api/briefing').then(r=>r.json());
        const shown=await evaluate("document.querySelector('#businessBriefing').innerText");
        assert.ok(shown.includes(briefing.date+' IST'));
        assert.ok(shown.includes(await evaluate('money('+briefing.collected+')')));
        assert.equal(await evaluate("document.activeElement.id==='briefingTitle' && document.documentElement.scrollWidth<=innerWidth"),true);
        await evaluate("document.querySelector('#stopBriefing').click()");
        assert.equal(await evaluate("!recorder && !draft && !document.querySelector('#handsfree').checked"),true);
        console.log('PASS rendered dated briefing, spoken controls and narrow layout');
        await evaluate("document.querySelector('#liveIntro').hidden=false;document.querySelector('#liveIntro').open=true;document.querySelector('#liveIntro [data-example]').click()");
        await until(()=>evaluate("!document.querySelector('#businessBriefing').hidden && !busy"),'quick daily briefing');
        assert.equal(await evaluate("draft===null && document.querySelector('#businessBriefing').innerText.includes('IST')"),true);
        console.log('PASS Daily brief quick action uses the existing read-only briefing');
        const auditInventory=[];
        async function inventory(screen){
            const controls=await evaluate(
                "Array.from(document.querySelectorAll('button,a[href],input,select,textarea,summary')).filter(el=>el.checkVisibility({visibilityProperty:true})).map(el=>({tag:el.localName,id:el.id,role:el.getAttribute('type'),action:Object.keys(el.dataset).map(key=>key+':'+el.dataset[key]).join(' '),label:(el.getAttribute('aria-label')||el.labels?.[0]?.innerText||el.innerText||el.placeholder||'').trim()}))");
            assert.ok(controls.some(c=>c.label),screen);
            auditInventory.push({screen,controls});
        }
        await setViewport(390,844);
        await evaluate("document.querySelector('[data-page=home]').click();document.querySelector('#workspaceMoreButton').click()");
        await inventory('More and navigation');
        await evaluate("document.querySelector('#workspaceMore [data-page=customers]')?.click();document.querySelector('#workspaceMore').close();document.querySelector('nav [data-page=customers]').click()");
        await evaluate("document.querySelector('#search').focus()");
        assert.equal(await evaluate("getComputedStyle(document.querySelector('.shell aside')).position!=='fixed'"),true);
        await inventory('Customers and search');
        await evaluate("window.prompt=()=> 'Ananya Prabhakar Narayanaswamy Chandrasekhar';document.querySelector('#addCustomer').click()");
        await until(()=>evaluate("data.customers.some(p=>p.name.startsWith('Ananya Prabhakar'))"),'add customer from form prompt');
        await evaluate("document.querySelector('[data-person=ramesh]').click()");
        await inventory('Customer khata and preferences');
        await evaluate("document.querySelector('#aliases').value='Ramesh test';document.querySelector('#creditLimit').value='5000';document.querySelector('#profileForm').requestSubmit()");
        await until(()=>evaluate("!busy && data.customers.find(p=>p.id==='ramesh').credit_limit===500000"),'saved customer preferences');
        await evaluate("document.querySelector('[data-promise=ramesh]').click()");
        await inventory('Promises and form');
        await evaluate("window.confirm=()=>true;document.querySelector('#promiseWho').value='ramesh';document.querySelector('#promiseAmount').value='17';document.querySelector('#promiseDue').value=new Date(Date.now()+86400000).toISOString().slice(0,10);document.querySelector('#promiseForm').requestSubmit()");
        await until(()=>evaluate("!busy && !!document.querySelector('[data-closepromise]')"),'saved payment promise');
        await inventory('Promise status actions');
        await evaluate("document.querySelector('[data-status=cancelled]').click()");
        await until(()=>evaluate("!busy && !document.querySelector('[data-closepromise]')"),'cancelled payment promise');
        await evaluate("document.querySelector('nav [data-page=home]').click()");
        await inventory('Home, voice and overview');
        await evaluate("document.querySelector('#typeDictate').click()");
        await evaluate("document.querySelector('#text').value='Ananya Prabhakar Narayanaswamy Chandrasekhar credit 1000000';document.querySelector('#command').requestSubmit()");
        await until(()=>evaluate("!!document.querySelector('#confirm') && !busy"),'long name and large amount review');
        assert.equal(await evaluate("document.documentElement.scrollWidth<=innerWidth && document.querySelector('#reviewTerms').textContent.includes('10,00,000') && [...document.querySelectorAll('#reviewTerms dd')].every(n=>n.scrollWidth<=n.clientWidth)"),true);
        await inventory('Long-name large-amount review');
        await evaluate("document.querySelector('#cancel').click()");
        await until(()=>evaluate("!draft&&!busy"),'cancelled edge draft');
        await evaluate("document.querySelector('#workspaceMoreButton').click();document.querySelector('#workspaceMore [data-page=insights]').click();document.querySelector('[data-period=\"30\"]').click()");
        assert.equal(await evaluate("document.querySelector('[data-period=\"30\"]').getAttribute('aria-pressed')==='true'"),true);
        assert.equal(await evaluate("(() => {const pulse=document.querySelector('#hisabPulse');return pulse.textContent.includes(money(data.collected)) && pulse.textContent.includes(money(data.outstanding)) && pulse.scrollWidth<=pulse.clientWidth;})()"),true);
        await screenshot('hisabpulse-insights-390-light');
        await evaluate("muted=true;document.querySelector('#hisabPulse [data-example*=budget]').click()");
        await until(()=>evaluate("!busy && document.querySelector('#briefingTitle')?.textContent==='HisabPlan'"),'budget advisor from Insights');
        assert.equal(await evaluate("(() => {const panel=document.querySelector('#businessBriefing');return panel.textContent.includes('Oil bottle') && panel.textContent.includes('₹476') && panel.textContent.includes('₹24') && panel.textContent.includes('Unmet stock needs');})()"),true);
        await evaluate("document.querySelector('#briefingTitle').scrollIntoView({block:'start'})");
        await screenshot('hisabplan-390');
        console.log('PASS rendered HisabPlan from Insights with the expected cost and remaining budget.');
        await evaluate("document.querySelector('#hisabPulse [data-example*=verify]').click()");
        await until(()=>evaluate("!busy && document.querySelector('#briefingTitle')?.textContent==='HisabProof'"),'proof from Insights');
        await evaluate("document.querySelector('#typeDictate').click();document.querySelector('#text').value='Check physical stock: 17 biscuit packets.';document.querySelector('#command').requestSubmit()");
        await until(()=>evaluate("!busy && document.querySelector('#businessBriefing').textContent.includes('Physical count reported')"),'recorded versus physical count');
        assert.match(await evaluate("document.querySelector('#businessBriefing').textContent"),/Expected quantity24.*reported17/s);
        await evaluate("document.querySelector('#briefingTitle').scrollIntoView({block:'start'})");
        await screenshot('hisabproof-390');
        console.log('PASS rendered HisabProof count report in Insights.');
        await evaluate("document.querySelector('.daydetail summary').click();");
        assert.equal(await evaluate("document.querySelector('.daydetail').open"),true);
        await evaluate("document.querySelector('[data-period=\"7\"]').click();document.querySelector('[data-page=home]').click();document.querySelector('#typeDictate').click();document.querySelector('#text').value='Unsent audit text'");
        for(const [language,message] of [
            ['en-IN','Send or clear your draft before minimizing.'],
            ['hi-IN','मिनिमाइज़ करने से पहले ड्राफ्ट भेजें या हटाएँ।'],
            ['mr-IN','मिनिमाइझ करण्यापूर्वी मसुदा पाठवा किंवा हटवा.']
        ]){
            await evaluate(`document.querySelector('#lang').value='${language}';document.querySelector('#lang').onchange()`);
            const replyBeforeMinimize=await evaluate("document.querySelector('#lastReply').textContent");
            await evaluate("document.querySelector('#voiceCompact').click()");
            assert.equal(await evaluate("document.querySelector('#minimizeFeedback').textContent"),message);
            assert.equal(await evaluate("document.querySelector('#command').checkVisibility() && document.querySelector('#text').value==='Unsent audit text' && !draft && !busy"),true);
            assert.equal(await evaluate("document.querySelector('#lastReply').textContent"),replyBeforeMinimize);
        }
        await evaluate("document.querySelector('#lang').value='en-IN';document.querySelector('#lang').onchange();document.querySelector('#text').value='';document.querySelector('#text').dispatchEvent(new Event('input'));document.querySelector('#voiceCompact').click()");
        assert.equal(await evaluate("!document.querySelector('#minimizeFeedback').textContent && !document.querySelector('#voiceStudio').classList.contains('reference-expanded')"),true);
        console.log('PASS report controls and localized Minimize feedback, draft retention and collapse after clearing');
        if(process.env.HB_POCKET_SCREENSHOTS){
            await fs.writeFile(path.join(process.env.HB_POCKET_SCREENSHOTS,'control-inventory.json'),JSON.stringify(auditInventory,null,2));
        }
        console.log('PASS dock yields to customer input; customer creation, preferences, promise cancellation and Indian large amount review');
        await evaluate("document.querySelector('#workspaceMoreButton').click();document.querySelector('#workspaceMore [data-page=inventory]').click()");
        assert.equal(await evaluate("document.querySelector('#heading').textContent==='Inventory' && document.querySelectorAll('#content article').length===6 && document.documentElement.scrollWidth<=innerWidth"),true);
        await screenshot('hisabloop-inventory-390');
        await evaluate("document.querySelector('#typeDictate').click();document.querySelector('#text').value='Ramesh ko 5 biscuit packet udhaar diye';document.querySelector('#command').requestSubmit()");
        await until(()=>evaluate("draft?.sale?.projected_stock===19 && !busy"),'combined sale review');
        assert.equal(await evaluate("document.querySelector('#reviewTerms').textContent.includes('Biscuit packet') && document.querySelector('#reviewTerms').textContent.includes('₹75')"),true);
        await evaluate("document.querySelector('#reviewTitle').scrollIntoView({block:'start'})");
        await screenshot('hisabloop-review-390');
        await evaluate("document.querySelector('#cancel').click()");
        await until(()=>evaluate("!draft&&!busy"),'itemized sale cancellation');
        assert.equal((await fetch(base+'/sandbox/api/briefing').then(r=>r.json())).itemized_total,0);
        console.log('PASS rendered Inventory destination, itemized review and cancellation.');
        const postStockTest=async(route,payload)=>{
            const response=await fetch(base+'/sandbox/api/'+route,{method:'POST',
                headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
            assert.equal(response.status,200,route);
            return response.json();
        };
        const externalSale=await postStockTest('sales/draft',{text:'Ramesh ko 1 biscuit packet udhaar diye',
            operation_id:'external-browser-sale-001'});
        await postStockTest('drafts/'+externalSale.id+'/confirm',{confirm:true,reviewed_kind:'credit',
            review_revision:externalSale.review_revision});
        assert.equal(await evaluate("data.inventory.find(p=>p.id==='biscuit').stock"),24);
        await evaluate("document.querySelector('nav [data-page=home]').click();document.querySelector('#workspaceMoreButton').click();document.querySelector('#workspaceMore [data-page=inventory]').click()");
        await until(()=>evaluate("data.inventory.find(p=>p.id==='biscuit').stock===23 && document.querySelector('#content').textContent.includes('23 in stock')"),'fresh inventory after an external confirmed sale');
        console.log('PASS Inventory refreshes a confirmed sale from another client.');
        const receiptHtml = await (async () => {
            await evaluate(`downloadFile=(name,content)=>{ window.checkedReceipt={name,content}; };
                const receiptLink=document.createElement('button');
                receiptLink.dataset.receipt=${JSON.stringify(id)};
                document.body.append(receiptLink);receiptLink.click();receiptLink.remove();`);
            await until(()=>evaluate("!!window.checkedReceipt"),'generated completed receipt');
            const receipt=await evaluate('window.checkedReceipt');
            assert.match(receipt.name,/^HB-.*\.html$/);
            assert.match(receipt.content,/Confirmed ledger entry/);
            assert.ok(receipt.content.includes('₹35') && receipt.content.includes('Ramesh Sharma'));
            return receipt.content;
        })();
        if(process.env.HB_POCKET_SCREENSHOTS){
            for(const width of [390,1280]){
                await setViewport(width,844);
                for(const theme of ['light','dark']){
                    await evaluate(`applyTheme('${theme}');document.querySelector('#lang').value='en-IN';document.querySelector('#lang').onchange();`);
                    await evaluate("document.querySelector('#newChat').click()");
                    await until(()=>evaluate("!busy && !draft"),'clean audit conversation');
                    await evaluate("document.querySelector('#voiceStudio').classList.remove('reference-expanded');document.querySelector('#businessBriefing').hidden=true");
                    for(const page of ['home','customers','history','insights','promises','demo']){
                        await evaluate(`document.querySelector('nav [data-page=${page}]').click();window.scrollTo({top:0,behavior:'instant'});`);
                        assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,page);
                        await inventory(width+' '+theme+' '+page);
                        if(page==='insights')await until(()=>evaluate("!!document.querySelector('#careHost .tile')"),'HisabCare insights');
                        await screenshot(`audit-${width}-${theme}-${page}`);
                    }
                    await evaluate("document.querySelector('nav [data-page=customers]').click();document.querySelector('[data-person=ramesh]').click();window.scrollTo({top:0,behavior:'instant'});");
                    await until(()=>evaluate("!!document.querySelector('#profileForm')"),'customer khata');
                    await screenshot(`audit-${width}-${theme}-khata`);
                    await evaluate("(() => {document.querySelector('nav [data-page=customers]').click();const search=document.querySelector('#search');search.value='zz-no-customer-zz';search.dispatchEvent(new Event('input'));window.scrollTo({top:0,behavior:'instant'});})()");
                    assert.equal(await evaluate("!!document.querySelector('#people .empty')"),true);
                    await screenshot(`audit-${width}-${theme}-empty`);
                    await evaluate("document.querySelector('[data-page=home]').click();document.querySelector('#workspaceMoreButton').click()");
                    await screenshot(`audit-${width}-${theme}-more`);
                    await evaluate("document.querySelector('#walk').click()");
                    assert.equal(await evaluate("document.querySelector('#tourDialog').open"),true);
                    await screenshot(`audit-${width}-${theme}-guide`);
                    await evaluate("document.querySelector('#tourDialog').close();document.querySelector('#workspaceMoreButton').click();document.querySelector('#mode').click();document.querySelector('#workspaceMore').close();window.scrollTo({top:0,behavior:'instant'});");
                    assert.equal(await evaluate("document.body.classList.contains('simple-mode')"),true);
                    await screenshot(`audit-${width}-${theme}-simple`);
                    await evaluate("document.querySelector('#mode').click();document.querySelector('#voiceJump').click();document.querySelector('#voiceSettings').click()");
                    assert.equal(await evaluate("document.querySelector('#voicePrefs').open"),true);
                    await screenshot(`audit-${width}-${theme}-voice-settings`);
                    await evaluate("document.querySelector('#voicePrefs').close();document.querySelector('#voiceStudio').scrollIntoView({block:'start',behavior:'instant'});");
                    await screenshot(`audit-${width}-${theme}-assistant-expanded`);
                    await evaluate("document.querySelector('#liveIntro [data-example]').click()");
                    await until(()=>evaluate("!document.querySelector('#businessBriefing').hidden && !busy"),'rendered HisabIQ briefing');
                    await screenshot(`audit-${width}-${theme}-hisabiq-briefing`);
                    await evaluate("document.querySelector('#businessBriefing').hidden=true;recoverMicrophone('network');");
                    await screenshot(`audit-${width}-${theme}-voice-recovery-simulated`);
                    await evaluate("document.querySelector('#voicePreview').hidden=true;document.querySelector('#voiceStudio').classList.remove('reference-expanded');");
                }
            }
            await fs.writeFile(path.join(process.env.HB_POCKET_SCREENSHOTS,'control-inventory.json'),JSON.stringify(auditInventory,null,2));
            await call('Fetch.enable',{patterns:[{urlPattern:'*/api/dashboard',requestStage:'Request'}]});
            try{
                for(const width of [390,1280]){
                    await setViewport(width,844);
                    for(const theme of ['light','dark']){
                        const query='?audit-loading='+width+'-'+theme;
                        await call('Page.navigate',{url:base+'/sandbox/'+query});
                        await until(()=>evaluate(`location.search===${JSON.stringify(query)} && document.querySelector('#content')?.textContent.includes('Loading ledger') && typeof applyTheme==='function'`),'loading state');
                        await evaluate(`applyTheme('${theme}')`);
                        await delay(200);
                        assert.equal(await evaluate("document.querySelector('#content').textContent.includes('Loading ledger')"),true);
                        await screenshot(`audit-${width}-${theme}-loading-simulated`);
                    }
                }
            }finally{await call('Fetch.disable');}
            const receiptUrl='data:text/html;base64,'+Buffer.from(receiptHtml).toString('base64');
            for(const width of [390,1280]){
                await setViewport(width,844);
                for(const theme of ['light','dark']){
                    await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:theme}]});
                    await call('Page.navigate',{url:receiptUrl});
                    await until(()=>evaluate("document.querySelector('h2')?.textContent==='Transaction receipt' && !!document.querySelector('dl')"),'rendered receipt');
                    assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
                    await screenshot(`audit-${width}-${theme}-receipt`);
                }
            }
        }
        console.log('PASS completed receipt generation and Fluid Depth screen collection');
        await call('Browser.close');
    } finally {
        ws?.close();
        if (child.exitCode === null) child.kill();
        await exited;
    }
}

main().catch(error => { console.error(error); process.exitCode = 1; });

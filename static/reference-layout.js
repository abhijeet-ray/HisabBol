/* Layout only. The actual recognition, submit and approval handlers remain in the app. */
(() => {
    const media = matchMedia('(max-width: 900px)');
    const voice = $('voiceStudio');
    const more = $('workspaceMore');
    const collapse = $('voiceCompact');
    const minimizeFeedback = $('minimizeFeedback');
    const minimizeMessage = 'Send or clear your draft before minimizing.';
    const navigation = document.querySelector('nav');
    const historyButton = navigation.querySelector('[data-page=history]');
    const secondary = ['insights','promises','inventory','demo'].map(name => navigation.querySelector('[data-page="'+name+'"]'));
    const settings = ['mode','walk','theme','voiceJump'].map($);
    historyButton.before($('dockMic'));
    $('moreDestinations').append(...secondary);
    $('moreControls').append(...settings);
    Object.assign(dictionary, {
        'More':['और','आणखी'], 'Speak':['बोलें','बोला'],
        'Just tell me.':['बस बोलिए।','फक्त बोला.'],
        'Inventory':['स्टॉक','साठा'],
        'Minimize':['छोटा करें','लहान करा'],
        [minimizeMessage]:['मिनिमाइज़ करने से पहले ड्राफ्ट भेजें या हटाएँ।','मिनिमाइझ करण्यापूर्वी मसुदा पाठवा किंवा हटवा.'],
        'Your daily khata':['आपका रोज़ का खाता','तुमचा रोजचा हिशोब']
    });
    const previousRender=render;
    function place() {
        const home = page === 'home';
        document.body.classList.toggle('reference-home',home);
        const mount = media.matches && home ? $('mobileVoiceSlot') : $('desktopVoiceSlot');
        if (voice.parentElement!==mount) mount.append(voice);
        if (home) {
            $('heading').textContent=tr('Business at a glance.','कारोबार एक नज़र में।','व्यवसाय एका नजरेत.');
            document.querySelector('main .eyebrow').textContent=tr('Your daily khata','आपका रोज़ का खाता','तुमचा रोजचा हिशोब');
            const activity = $('content').querySelector('[data-go=history]')?.closest('.sectionhead');
            const records = activity?.nextElementSibling;
            const balance = $('content').querySelector('.stat-grid');
            if (balance && records?.classList.contains('panel')) {
                activity.classList.add('reference-recent-heading');
                records.classList.add('reference-recent');
                balance.after(activity,records);
            }
        }
        if (secondary.some(button=>button.getAttribute('aria-current')==='page')) $('workspaceMoreButton').setAttribute('aria-current','page');
        else $('workspaceMoreButton').removeAttribute('aria-current');
    }
    render=function () { previousRender();place(); };
    media.addEventListener('change',place);
    $('workspaceMoreButton').addEventListener('click',()=>more.showModal());
    more.addEventListener('click',event=>{
        const button=event.target.closest('button');
        if (button && (button.dataset.page || ['walk','voiceJump'].includes(button.id))) more.close();
    },{capture:true});
    function expand() {voice.classList.add('reference-expanded');}
    document.addEventListener('click',event=>{
        if (event.target.closest('#mic,#dockMic,#typeDictate,#voiceJump,#voiceSettings')) expand();
    },{capture:true});
    $('text').addEventListener('input',()=>{minimizeFeedback.textContent='';});
    $('command').addEventListener('submit',()=>{minimizeFeedback.textContent='';});
    collapse.addEventListener('click',()=>{
        if (hasUnsentText()) {
            minimizeFeedback.textContent=minimizeMessage;
            translateUI();
            return;
        }
        if (draft || clarify || recorder || busy) return;
        minimizeFeedback.textContent='';
        voice.classList.remove('reference-expanded');
        $('mic').focus();
    });
    place();
    translateUI();
})();

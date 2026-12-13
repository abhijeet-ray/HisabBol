/* Shared voice helpers: conservative transcript review and explicit confirmation. */
function voiceSignature(value) {
  return String(value).normalize('NFKC').toLowerCase().replace(/[०-९]/g,d=>String(d.charCodeAt(0)-0x966)).trim().replace(/[.!?।]+$/g,'').replace(/\s+/g,' ').trim();
}
const confirmationWords=new Set(['yes','confirm','haan','han','ha','हाँ','हां','हो','yes confirm','haan confirm karo','हाँ कन्फर्म करो','होय','yes please','confirm it','हाँ कर दो','हां कर दो','हाँ जोड़ दो','हो करा','हो नोंदवा','haan aur uska baaki batao','yes and tell me the balance','हाँ और उसका बाकी बताओ','yes confirm it','yes save it','confirm transaction','haan kar do','ha kar do','haan pakka karo','हाँ पक्का करो','हाँ दर्ज करो','होय नोंदवा','हो मंजूर','yes go ahead','yes record it','confirm payment','confirm credit']);
function isConfirmation(s){return confirmationWords.has(voiceSignature(s).replace(/[,，]\s*/g,' '));}
function approvalKind(text) {
  const words = voiceSignature(text).replace(/[,，]\s*/g,' ');
  if (words === 'confirm payment') return 'repayment';
  if (words === 'confirm credit') return 'credit';
  return null;
}
const liveConfirmationWords=new Set(['confirm transaction','confirm payment','confirm credit','yes save it','yes record it','haan pakka karo','हाँ पक्का करो','हाँ दर्ज करो','हो नोंदवा','होय नोंदवा']);
function isExplicitLiveConfirmation(s){return liveConfirmationWords.has(voiceSignature(s).replace(/[,，]\s*/g,' '));}
function scheduleListen(sequence){
  if(!$('handsfree').checked)return;
  clearTimeout(listenTimer);
  const resume=()=>{if(sequence!==speechSequence||recorder||reviewingVoice||voiceChecking||!$('handsfree').checked||document.hidden||!$('mic').getClientRects().length)return;if(busy){listenTimer=setTimeout(resume,200);return;}browserVoice();};
  listenTimer=setTimeout(resume,700);
}
if(typeof module!=='undefined')module.exports={voiceSignature,isConfirmation};

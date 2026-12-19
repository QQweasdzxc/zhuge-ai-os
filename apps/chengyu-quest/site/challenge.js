/* 每日小挑戰（字裡乾坤）V1.0.0 — 自編錯別字、點字補成語、十字組詞。
   題目來自家庭雲自家題庫（chengyu_family_challenge_items），補字題由本站內建成語庫隨機生成。
   成績存獨立挑戰表，不影響 XP、星星、金幣與每日任務。 */
(function(){
'use strict';
const API='https://lenpbbhwxyyfwgvjcozf.supabase.co/functions/v1/chengyu-family-cloud';
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const home=$('screen-home'),main=document.querySelector('main.main-card');
if(!home||!main)return;

/* ---------- 樣式（沿用島上視覺語言） ---------- */
const style=document.createElement('style');
style.textContent=[
'.cg-card{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-top:16px;border:1px solid #e4e5ed;border-radius:20px;background:linear-gradient(120deg,#fff8e8,#eef4ff);padding:16px 18px}',
'.cg-card .cg-card-text{flex:1 1 240px;min-width:0}',
'.cg-card .cg-card-text b{font-size:17px;color:#4a3a8a}',
'.cg-card .cg-card-text p{margin:5px 0 0;font-size:13px;color:#75819a;line-height:1.6}',
'.cg-card .btn-primary{flex:none}',
'.cg-slots{display:flex;align-items:center;justify-content:center;gap:8px;margin:16px 0 6px;flex-wrap:nowrap}',
'.cg-slot{width:56px;height:56px;border:2px dashed #b9b3dd;border-radius:14px;background:#fff;font:inherit;font-size:26px;font-weight:900;color:#4a3a8a;cursor:pointer;display:grid;place-items:center;padding:0}',
'.cg-cross{display:grid;grid-template-columns:repeat(3,72px);grid-template-rows:repeat(3,78px);gap:8px;justify-content:center;align-items:center;margin:16px auto}.cg-cross .cg-center{grid-column:2;grid-row:2;justify-self:center}.cg-cross-cell{display:flex;align-items:center;flex-direction:column;gap:3px}.cg-cross-cell small{font-size:12px;color:#75819a;line-height:1.2}.cg-cross-cell:nth-child(1){grid-column:2;grid-row:1}.cg-cross-cell:nth-child(2){grid-column:1;grid-row:2}.cg-cross-cell:nth-child(4){grid-column:3;grid-row:2}.cg-cross-cell:nth-child(5){grid-column:2;grid-row:3}.cg-slot.active{outline:3px solid #d4a03e;outline-offset:3px}.cg-pair-help{text-align:center;font-size:13px;line-height:1.7;color:#52607a}.cg-word-live{display:block;min-height:22px;font-weight:800}',
'.cg-slot.filled{border-style:solid;background:#f2efff}',
'.cg-slot.correct{border:2px solid #57bd99;background:#e8f7f1;color:#1d7158}',
'.cg-slot.incorrect{border:2px solid #ec8e97;background:#fff0f1;color:#b83c4e}',
'.cg-center{width:64px;height:64px;border-radius:16px;background:#6855de;color:#fff;display:grid;place-items:center;font-size:32px;font-weight:900;box-shadow:0 6px 0 #5141ad;flex:none}',
'.cg-slot-labels{display:flex;justify-content:center;gap:120px;font-size:12px;color:#8a94a9;margin-bottom:14px}',
'.cg-chips{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:10px}',
'.cg-chip{min-width:52px;height:52px;border:2px solid #d9d4f0;border-radius:14px;background:#fff;font:inherit;font-size:24px;font-weight:900;color:#3b3f6b;cursor:pointer;padding:0 10px}',
'.cg-chip:disabled{opacity:.3;cursor:default}',
'.cg-chip:hover:not(:disabled){border-color:#8b79e3;background:#f6f4ff}',
'.cg-gloss{margin:8px 0;font-size:14px;line-height:1.7;color:#52607a}',
'.cg-gloss b{color:#2b3b60}',
'@media(max-width:470px){.cg-slot{width:48px;height:48px;font-size:22px}.cg-center{width:56px;height:56px;font-size:27px}.cg-slot-labels{gap:60px}.cg-chip{min-width:46px;height:48px;font-size:21px}}'
].join('');
document.head.append(style);

/* ---------- 成績日期（台灣日期）與組題亂數 ---------- */
function today(){
 try{return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei'}).format(new Date())}catch(e){return new Date().toISOString().slice(0,10)}
}
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function shuffle(arr,rng){const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

/* ---------- 狀態 ---------- */
let bank={typo:[],pairing:[]},ready=false,loadError='';
window.chengyuChallengeBank=function(){return ready?bank:null};
let learnerDone=null; // {correct_count,question_count}
let round=null;       // {qs:[],i,score,answers[],practice}

/* ---------- 雲端 ---------- */
function token(){try{return window.ArchipelagoIdentity.params().get('f')||''}catch(e){return ''}}
async function api(action,extra){
 const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({action,token:token()},extra||{})),cache:'no-store'});
 const d=await r.json().catch(()=>null);
 if(!r.ok||!d||!d.ok)throw new Error((d&&d.error)||'連線失敗');
 return d;
}
async function loadBank(){
 try{
  const d=await api('challenges');
  const items=Array.isArray(d.items)?d.items:[];
  bank={typo:items.filter(x=>x.mode==='typo'),pairing:items.filter(x=>x.mode==='pairing')};
  if(bank.typo.length&&bank.pairing.length){
   ready=true;loadError='';
   try{localStorage.setItem('cg-bank-'+today(),JSON.stringify({items}))}catch(e){}
   return;
  }
  loadError='題庫還在準備中';
 }catch(e){loadError='雲端連線失敗'}
 // 離線備援：用今天已抓過的快取
 try{
  const c=JSON.parse(localStorage.getItem('cg-bank-'+today())||'null');
  if(c&&Array.isArray(c.items)){
   bank={typo:c.items.filter(x=>x.mode==='typo'),pairing:c.items.filter(x=>x.mode==='pairing')};
   if(bank.typo.length&&bank.pairing.length){ready=true;loadError='';return}
  }
 }catch(e){}
 ready=false;
}
async function refreshDone(){
 learnerDone=null;
 const ps=window.chengyuProgressState?window.chengyuProgressState():null;
 if(!ps||!ps.connected||!ps.selectedId)return;
 try{
  const d=await api('load');
  const mine=(d.challenges||[]).filter(a=>a.learner_id===ps.selectedId&&a.challenge_date===today());
  if(mine.length)learnerDone=mine[0];
 }catch(e){}
}

/* ---------- 組題：3 錯別字 + 2 補字 + 1 十字組詞（共 9 格） ---------- */
function compose(seedNum){
 const rng=mulberry32(seedNum);
 const qs=[];
 shuffle(bank.typo,rng).slice(0,3).forEach(it=>{
  const p=it.payload;
  qs.push({type:'typo',level:it.level,ref:it.id,sentence:p.s,answer:p.a,options:shuffle(p.o,rng),note:p.n});
 });
 if(typeof DATA!=='undefined'&&Array.isArray(DATA)){
  const pool=DATA.filter(w=>w.level!=='進階'&&[...w.word].length===4);
  shuffle(pool,rng).slice(0,2).forEach(w=>{
   const chars=[...w.word];
   const pos=1+Math.floor(rng()*3);
   const ans=chars[pos];
   const distract=new Set();
   let guard=0;
   while(distract.size<3&&guard++<60){const c=[...pool[Math.floor(rng()*pool.length)].word][pos];if(c&&c!==ans)distract.add(c)}
   qs.push({type:'fill',level:w.level,ref:w.word,word:w,blank:chars.map((c,i)=>i===pos?'○':c).join(''),answer:ans,options:shuffle([ans,...distract],rng)});
  });
 }
 const pair=shuffle(bank.pairing,rng)[0];
 if(pair)qs.push({type:'pairing',level:pair.level,ref:pair.id,payload:pair.payload,chips:shuffle([...pair.payload.b,...pair.payload.a,...pair.payload.d],rng)});
 return shuffle(qs,rng);
}

/* ---------- 每次進入重新組題，不改每日成績規則 ---------- */
let entryCounter=0,lastEntry=null;
const entryKey='cg-last-question-group-v1';
try{lastEntry=JSON.parse(sessionStorage.getItem(entryKey)||'null')}catch(e){}
function freshSeed(){
 let n;
 try{n=crypto.getRandomValues(new Uint32Array(1))[0]}catch(e){n=(Date.now()^Math.floor(Math.random()*4294967296))>>>0}
 return (n+Math.imul(++entryCounter,0x9e3779b9))>>>0;
}
function entrySignature(qs){return {set:qs.map(q=>q.type+':'+q.ref+(q.type==='fill'?':'+q.blank:'')).sort().join('|'),types:qs.map(q=>q.type).join('|')}}
function composeEntry(){
 let qs,sig;
 for(let attempt=0;attempt<32;attempt++){
  qs=compose(freshSeed());sig=entrySignature(qs);
  if(!lastEntry||(sig.set!==lastEntry.set&&sig.types!==lastEntry.types))break;
 }
 // Small/fallback banks may not supply another set. Still change type order
 // whenever at least two types exist, rather than looping without a bound.
 if(lastEntry&&sig.types===lastEntry.types){
  const j=qs.findIndex(q=>q.type!==qs[0].type);
  if(j>0){[qs[0],qs[j]]=[qs[j],qs[0]];sig=entrySignature(qs)}
 }
 lastEntry=sig;
 try{sessionStorage.setItem(entryKey,JSON.stringify(sig))}catch(e){}
 return qs;
}

/* ---------- 畫面 ---------- */
const card=document.createElement('div');
card.className='cg-card';
card.innerHTML='<div class="cg-card-text"><b><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style="vertical-align:-2px"><path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg> 每日小挑戰</b><p>找錯別字＋點字補成語＋十字組詞，共 6 題</p><p id="cgCardStatus">讀取中…</p></div><button class="btn-primary" id="cgStart" type="button">開始挑戰</button>';
function mount(){
 if(card.isConnected)return;
 const actionRow=home.querySelector('.action-row');
 if(actionRow)actionRow.after(card);else home.append(card);
}
mount();

const screen=document.createElement('section');
screen.id='screen-challenge';
screen.className='screen quiz-screen';
screen.setAttribute('aria-label','每日小挑戰');
screen.innerHTML=
'<div class="quiz-top"><button class="backlink" type="button" id="cgQuit">‹ 回首頁</button>'+
'<div class="stats"><div class="stat">第 <strong id="cgNum">1</strong> / <span id="cgTotal">6</span> 題</div><div class="stat">得分 <strong id="cgScore">0</strong> 格</div></div></div>'+
'<div class="progress"><span id="cgFill"></span></div>'+
'<div class="quiz-mid" id="cgMid">'+
'<div class="question-head"><span class="mode-tag" id="cgModeTag"></span><span class="level-tag" id="cgLevelTag"></span></div>'+
'<div class="question-title" id="cgTitle"></div>'+
'<div class="prompt-panel"><div id="cgPrompt" class="prompt-word"></div></div>'+
'<div class="choices" id="cgChoices"></div><div id="cgPair"></div></div>'+
'<div class="quiz-dock"><div class="feedback dock-idle" id="cgFeedback">作答後，這裡會顯示結果和「下一題」按鈕。</div></div>';
main.append(screen);

function setCard(){
 mount();
 const st=$('cgCardStatus'),btn=$('cgStart');
 const ps=window.chengyuProgressState?window.chengyuProgressState():null;
 if(!token()){st.textContent='使用家庭專用連結開啟，就能玩每次換題的小挑戰。';btn.disabled=true;return}
 if(!ps||!ps.connected||!ps.selectedId){st.textContent='先從上方選好自己的名字，再來挑戰。';btn.disabled=true;return}
 btn.disabled=false;
 if(!ready){st.textContent=loadError?('☁️ '+loadError+'，請稍後再試。'):'題庫讀取中…';btn.disabled=!ready;return}
 if(learnerDone){st.textContent='今天的挑戰完成囉（答對 '+learnerDone.correct_count+' / '+learnerDone.question_count+' 格）！可以再玩一次練手。';btn.textContent='🔁 再玩一次'}
 else{st.textContent='每次進入都重新抽題、打散題型順序：找錯字、補字、十字組詞，共 6 題 9 格。';btn.textContent='開始挑戰'}
}
$('cgQuit').addEventListener('click',()=>{window.chengyuStopSpeaking?.();show('home');setCard()});
$('cgStart').addEventListener('click',()=>{
 const ps=window.chengyuProgressState?window.chengyuProgressState():null;
 if(!ready||!ps||!ps.selectedId)return;
 startRound(!!learnerDone);
});

function startRound(practice){
 round={qs:composeEntry(),i:0,score:0,answers:[],practice,hearts:3,hintCount:0,ended:false};
 if(!round.qs.length)return;
 show('challenge');
 renderQ();
}
function updateHud(){
 $('cgNum').textContent=round.i+1;
 $('cgTotal').textContent=round.qs.length;
 $('cgScore').textContent=round.score;let life=$('cgHearts');if(!life){life=document.createElement('div');life.id='cgHearts';life.style.cssText='font-size:16px;margin:8px 0;color:#ad475b';$('cgScore').parentElement.after(life)}life.textContent='生命 '+ '♥'.repeat(round.hearts)+'♡'.repeat(3-round.hearts);
 $('cgFill').style.width=(100*round.i/round.qs.length)+'%';
}
function resetDock(msg){
 const fb=$('cgFeedback');
 fb.className='feedback dock-idle';
 fb.textContent=msg||'作答後，這裡會顯示結果和「下一題」按鈕。';
}
function renderQ(){
 const q=round.qs[round.i];
 updateHud();
 resetDock();
 $('cgPair').innerHTML='';
 $('cgChoices').innerHTML='';
 $('cgChoices').style.display='';
 $('cgPrompt').parentElement.style.display='';
 if(q.type==='typo'){
  $('cgModeTag').textContent='🔍 找出錯別字';
  $('cgLevelTag').textContent=q.level;
  $('cgTitle').textContent='句子裡有一個字寫錯了，請選出正確的字。';
  $('cgPrompt').className='prompt-long';
  $('cgPrompt').textContent=q.sentence;
  renderChoices(q,q.answer,()=>'這一題把「'+q.sentence+'」裡的錯字改正。');
 }else if(q.type==='fill'){
  $('cgModeTag').textContent='🧩 點字補成語';
  $('cgLevelTag').textContent=q.level;
  $('cgTitle').textContent='哪個字可以補進空格，變成正確的成語？';
  $('cgPrompt').className='prompt-word';
  $('cgPrompt').textContent=q.blank;
  renderChoices(q,q.answer,()=>'');
 }else{
  $('cgModeTag').textContent='十字組詞';
  $('cgLevelTag').textContent=q.level;
  $('cgTitle').textContent='把字放在「'+q.payload.c+'」的上下左右：上、左組「○'+q.payload.c+'」；右、下組「'+q.payload.c+'○」。';
  $('cgPrompt').textContent='';
  $('cgPrompt').parentElement.style.display='none';
  $('cgChoices').style.display='none';
  renderPair(q);
 }
 $('cgMid').scrollTop=0;
}
function renderChoices(q,answer,expFn){
 q.options.forEach((label,i)=>{
  const btn=document.createElement('button');
  btn.type='button';btn.className='choice';
  const letter=document.createElement('span');letter.className='letter';letter.textContent=String.fromCharCode(65+i);
  const value=document.createElement('span');value.textContent=label;
  btn.append(letter,value);
  btn.addEventListener('click',()=>{
   const ok=label===answer;
   $('cgChoices').querySelectorAll('.choice').forEach(b=>{
    b.disabled=true;
    const t=b.textContent.slice(1);
    if(t===answer)b.classList.add('correct');
   });
   if(!ok){btn.classList.add('incorrect');round.hearts=Math.max(0,round.hearts-1);}
   if(ok)round.score++;
   round.answers.push({mode:q.type,ref:String(q.ref),correct:ok,selected:label,expected:answer});
   updateHud();
   if(round.hearts===0){round.ended=true;finishRound();return}
   showFeedback(ok,q,expFn());
  });
  $('cgChoices').appendChild(btn);
 });
}
function renderPair(q){
 const ctl=window.CrossWordGame.mount($('cgPair'),q.payload,{
 isEnded:()=>round.ended||round.hearts===0||q.submitted,
 onHint:()=>{if(round.ended)return;round.hearts=Math.max(0,round.hearts-1);round.hintCount++;updateHud();if(round.hearts===0){round.ended=true;ctl.dispose();finishRound()}},
 onResult:r=>{if(q.submitted||round.ended)return;q.submitted=true;const got=r.rows.filter(x=>x.status==='known').length;round.score+=got;q.pairReview=r.rows.map((x,i)=>({direction:['上','左','右','下'][i],before:i<2,selectedChar:r.values[i],expectedChar:x.status==='known'?r.values[i]:(i<2?q.payload.b[i]:q.payload.a[i-2]),selected:x.word,expected:x.status==='known'?x.word:(i<2?q.payload.b[i]+q.payload.c:q.payload.c+q.payload.a[i-2]),ok:x.status==='known',reason:x.reason}));for(const x of r.rows)round.answers.push({mode:'pairing',ref:String(q.ref),correct:x.status==='known',selected:x.word,expected:x.status==='known'?x.word:'請按原候選方向重新組詞'});if(!r.ok)round.hearts=Math.max(0,round.hearts-1);updateHud();if(round.hearts===0){round.ended=true;ctl.dispose();finishRound();return}ctl.dispose();showFeedback(r.ok,q,'',got)}
 });
}
function showFeedback(ok,q,extra,pairGot){
 const fb=$('cgFeedback');
 const last=round.i>=round.qs.length-1;
 let head,rows='';
 if(q.type==='pairing'){
  head=ok?'四格全對！':'答對 '+pairGot+' / 4 格';
  rows='<div class="cg-gloss">'+q.pairReview.map((r,i)=>{
   const partner=q.pairReview.find((other,j)=>j!==i&&other.selectedChar===r.expectedChar);
   const hint=partner?'和'+partner.direction+'格的字交換看看。':'把'+r.direction+'格換成「'+r.expectedChar+'」。';
   return '<div class="cg-direction-review" style="border-top:1px solid #e0d9bd;padding:8px 0"><b style="font-size:17px">'+esc(r.direction)+'：'+esc(r.selected)+(r.ok?'（答對）':' → '+esc(r.expected))+'</b><br>'+(r.ok?esc(q.payload.g[r.expected]||r.reason||''):esc(hint)+'<br>先讀'+(r.before?r.direction+'格，再讀中間':'中間，再讀'+r.direction+'格')+'：'+esc(r.expected[0])+'＋'+esc(r.expected.slice(1)))+'</div>';
  }).join('')+(!ok?'<button type="button" id="cgTryCorrection" class="btn-secondary" style="margin:8px 0">我來改改看</button><div id="cgCorrection"></div>':'')+'<details style="margin:8px 0"><summary>看組詞規則與詞義</summary><p>上、左先讀外格；右、下先讀中心。同組兩格可以交換。未列入本題的詞，不代表中文裡沒有這個詞。</p>'+q.pairReview.map(r=>'<p>'+esc(r.expected)+'：'+esc(q.payload.g[r.expected]||r.reason||'')+'</p>').join('')+'</details></div>';
 }else if(q.type==='typo'){
  head=ok?'🎉 答對了！':'💡 正確答案是「'+q.answer+'」';
  rows='<div class="explain-row"><strong>🔎 為什麼用這個字：</strong>'+esc(q.note)+'</div>';
 }else{
  head=ok?'🎉 答對了！':'💡 正確答案是「'+q.answer+'」';
  const w=q.word;
  rows='<div class="explain-word">'+esc(w.word)+'</div>'+
   '<div class="explain-row"><strong>📌 意思：</strong>'+esc(w.meaning)+'</div>'+
   '<div class="explain-row"><strong>✍️ 例句：</strong>'+esc(w.example)+'</div>'+
   '<div class="explain-row"><strong>💡 記憶提示：</strong>'+esc(w.tip)+'</div>';
 }
  if(q.type==='pairing'&&ok)rows='<details class="cg-meaning-detail"><summary>四個詞的意思與組詞規則</summary>'+rows+'</details>';
 fb.className='feedback'+(ok?'':' wrong');
 fb.innerHTML='<div class="feedback-header"><span>'+head+'</span></div>'+rows+
  '<div class="feedback-actions"><button type="button" class="btn-primary" id="cgNext">'+(last?'查看挑戰結果':'下一題 →')+'</button></div>';
  if(q.type==='pairing'){const actions=fb.querySelector('.feedback-actions');fb.querySelector('.feedback-header').after(actions);}
 if(q.type==='pairing'&&!ok){
  fb.querySelector('#cgTryCorrection').addEventListener('click',()=>{
   const box=fb.querySelector('#cgCorrection');
   const chars=q.pairReview.map(r=>r.selectedChar);
   box.innerHTML='<p>選方向，再選字。這次訂正不改分數。</p><div id="cgCorrectSlots" style="display:flex;flex-wrap:wrap;gap:6px"></div><div id="cgCorrectChars" style="display:flex;flex-wrap:wrap;gap:6px;margin:10px 0"></div><p id="cgCorrectStatus" aria-live="polite"></p>';
   let active=chars.findIndex((c,i)=>!q.pairReview[i].ok);
   const slotBox=box.querySelector('#cgCorrectSlots');
   const status=box.querySelector('#cgCorrectStatus');
   function paintCorrection(){
    slotBox.innerHTML=chars.map((c,i)=>'<button type="button" data-slot="'+i+'" style="padding:8px;border:2px solid '+(i===active?'#6754dc':'#c9c7d2')+';border-radius:8px;background:#fff;font:inherit">'+q.pairReview[i].direction+'：'+esc(i<2?c+q.payload.c:q.payload.c+c)+'</button>').join('');
    slotBox.querySelectorAll('button').forEach(btn=>btn.onclick=()=>{active=Number(btn.dataset.slot);paintCorrection()});
   }
   box.querySelector('#cgCorrectChars').innerHTML=q.chips.map(c=>'<button type="button" data-char="'+esc(c)+'" style="padding:10px;font:inherit;background:#fff;border:1px solid #c9c7d2;border-radius:8px">'+esc(c)+'</button>').join('');
   box.querySelectorAll('[data-char]').forEach(btn=>btn.onclick=()=>{
    const c=btn.dataset.char,old=chars[active],other=chars.indexOf(c);
    if(other>=0&&other!==active)chars[other]=old;
    chars[active]=c;paintCorrection();
    const good=chars.every((v,i)=>(i<2?q.payload.b:q.payload.a).includes(v))&&new Set(chars).size===4;
    status.textContent=good?'訂正成功！四個詞都符合這題，分數維持原紀錄。':'再看看詞序：上、左先讀外格；右、下先讀中心。';
   });
   paintCorrection();fb.querySelector('#cgTryCorrection').hidden=true;
  });
 }
 fb.querySelector('#cgNext').addEventListener('click',()=>{
  if(last){finishRound();return}
  round.i++;renderQ();
 });
 $('cgFill').style.width=(100*(round.i+1)/round.qs.length)+'%';
}
function finishRound(){
 const total=round.answers.length,got=round.score;
 const acc=total?Math.round(got/total*100):0;
 const icon=acc===100?'🏆':acc>=70?'🌟':'📘';
 $('cgMid').innerHTML=
 '<div class="result" style="text-align:center;padding:20px 0"><div class="result-sticker">'+icon+'</div>'+
 '<h2>'+(round.hearts===0?'本回合 Game Over！':round.practice?'練習完成！':'今日挑戰完成！')+'</h2>'+
 '<p id="cgSaveNote" style="color:#75819a;font-size:14px"></p>'+
 '<div class="result-scores"><div class="score-box"><strong>'+got+'</strong><span>答對格數</span></div>'+
 '<div class="score-box"><strong>'+acc+'%</strong><span>正確率</span></div>'+
 '<div class="score-box"><strong>'+(total-got)+'</strong><span>答錯格數</span></div></div>'+
 '<div class="result-actions"><button class="btn-primary" type="button" id="cgAgain">🔁 再玩一次</button>'+
 '<button class="btn-secondary" type="button" id="cgHome">⌂ 回首頁</button></div></div>';
 $('cgFeedback').className='feedback dock-idle';
 $('cgFeedback').textContent='挑戰結束囉！';
 $('cgFill').style.width='100%';
 $('cgMid').querySelector('#cgAgain').addEventListener('click',()=>{const practice=round.practice||round.hearts>0;restoreMid();startRound(practice)});
 $('cgMid').querySelector('#cgHome').addEventListener('click',()=>{restoreMid();show('home');setCard()});
 if(round.hearts===0){$('cgSaveNote').textContent='三顆愛心用完，本回合結束；未完成題目不登記為每日完成，可重新挑戰。'}
 if(!round.practice&&round.hearts>0){
  const ps=window.chengyuProgressState?window.chengyuProgressState():null;
  const note=$('cgSaveNote');
  note.textContent='☁️ 成績儲存中…';
  api('saveChallenge',{learnerId:ps.selectedId,challengeDate:today(),answers:round.answers}).then(r=>{
   note.textContent='☁️ 成績已存進家庭雲端！';
   learnerDone={correct_count:got,question_count:total};
  }).catch(()=>{note.textContent='☁️ 成績暫時存不上雲端，明天再試也沒關係。'});
 }
}
// finishRound 會覆蓋 cgMid；回首頁或再玩一次時還原題目容器
const midHTML=$('cgMid').innerHTML;
function restoreMid(){$('cgMid').innerHTML=midHTML}

/* ---------- 啟動 ---------- */
(async()=>{
 setCard();
 await loadBank();
 await refreshDone();
 setCard();
 // 玩家切換或雲端狀態更新時刷新卡片
 const statusEl=$('cloudStatus');
 if(statusEl)new MutationObserver(async()=>{await refreshDone();setCard()}).observe(statusEl,{childList:true,characterData:true,subtree:true});
 // 島首頁會整片重繪（星星同步、玩家切換等），卡片被清掉時自動掛回
 new MutationObserver(()=>{if(!card.isConnected)setCard()}).observe(home,{childList:true});
})();
})();

(function(){'use strict';
let panel,home,main,round,controller,background=[],oldOverflow='';const names={typo:'找錯字',fill:'補成語',pair:'十字組詞'};const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};const style=document.createElement('style');style.textContent='.direct-types{display:flex;gap:8px;flex-wrap:wrap;margin:16px 0;background:#fffaf0;border:1px solid #e5dfcc;border-radius:20px;padding:16px}.direct-types>h3{color:#4a3a8a}.direct-types>p{color:#6f6b65}.direct-types>h3,.direct-types>p{width:100%;margin:0}.direct-types>button{flex:1 1 90px;padding:13px 6px;background:#f1edff;color:#534190;border:1px solid #c9bedf;border-radius:12px;font:700 16px system-ui}.direct-practice{position:fixed;inset:0;z-index:3000;background:#14213e;padding:14px;overflow:auto;color:#24334c}.direct-paper{max-width:760px;margin:auto;background:#fffaf0;border-radius:20px;padding:20px}.direct-top{display:flex;justify-content:space-between;gap:10px;align-items:center}.direct-top button{font:inherit;border:1px solid #c7c0d2;border-radius:10px;padding:8px 12px;background:white;color:#4a3b64}.direct-life{color:#b14b64;margin:14px 0;font-size:19px}.direct-prompt{font-size:24px;line-height:1.7;font-weight:700;margin:20px 0}.direct-status{margin:14px 0;font-size:16px;line-height:1.6}.direct-choices{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:18px 0}.direct-choices button{padding:12px;border:1px solid #bab1d0;border-radius:12px;background:white;color:#49395e;font:700 23px system-ui}.direct-note{color:#746d61;font-size:13px!important;line-height:1.6}.direct-question{padding-bottom:12px}.direct-status:empty{display:none}@media(max-width:380px){.direct-practice{padding:8px}.direct-paper{padding:15px}}.direct-paper.direct-cross{padding:14px}.direct-cross .direct-top{font-size:14px}.direct-cross .direct-top button{min-height:44px;padding:6px 9px;font-size:13px}.direct-cross .direct-life{margin:8px 0;font-size:16px}.direct-cross>.direct-note{font-size:12px!important;margin:6px 0;line-height:1.5}.direct-cross .direct-question{padding-bottom:0}.direct-cross .direct-status{margin:8px 0;font-size:14px}.direct-cross .direct-status>.btn-primary{display:block;width:100%;min-height:48px;margin-top:8px}.direct-cross .cw-root>.cw-instruction{font-size:13px}.direct-cross .cw-source>summary{font-size:12px}.direct-cross .cw-answered .cw-review-list{margin-top:4px}';document.head.append(style);
function mix(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function close(){controller?.dispose();panel?.remove();panel=null;for(const [e,inert] of background)e.inert=inert;background=[];document.body.style.overflow=oldOverflow;document.querySelector('[data-practice='+round?.kind+']')?.focus();}
function ending(lost){controller?.dispose();const paper=panel.querySelector('.direct-paper');paper.replaceChildren();paper.append(el('h2',lost?'本回合 Game Over！':'這次練習完成！'),el('p','答對 '+round.correct+' / '+round.answers.length+' 題。'+(lost?'三顆愛心用完了，可以再試一次。':'')));const again=el('button','重新闖關 · 三命','btn-primary');again.type='button';again.onclick=()=>start(round.kind);const back=el('button','返回題型選擇','btn-secondary');back.type='button';back.onclick=close;paper.append(again,document.createTextNode(' '),back,el('p','專項練習不儲存成績，不影響關卡星星、解鎖或每日挑戰紀錄。','direct-note'));}
function updateLife(){panel.querySelector('.direct-life').textContent='生命 '+'♥'.repeat(round.hearts)+'♡'.repeat(3-round.hearts)+' · '+round.hearts+' / 3';}
function finishAnswer(ok,record){if(round.answered)return;round.answered=true;round.answers.push(record);if(ok)round.correct++;else round.hearts=Math.max(0,round.hearts-1);updateLife();const feedback=panel.querySelector('.direct-status');feedback.replaceChildren(el('strong',ok?'答對了！':'這題再學一次。'));if(record.explanation&&round.kind!=='pair')feedback.append(el('p',record.explanation));const next=el('button',round.hearts===0||round.index===round.questions.length-1?'查看結果':'下一題','btn-primary');next.type='button';next.onclick=()=>{if(round.hearts===0||round.index===round.questions.length-1)ending(round.hearts===0);else{round.index++;render()}};feedback.append(next);if(round.kind==='pair'){document.activeElement?.blur();panel.scrollTop=0;}}
function render(){controller?.dispose();const paper=panel.querySelector('.direct-paper');paper.replaceChildren();paper.classList.toggle('direct-cross',round.kind==='pair');round.answered=false;const top=el('div','','direct-top'),title=el('strong',names[round.kind]+' · 第 '+(round.index+1)+' / '+round.questions.length+' 題'),quit=el('button','返回題型選擇');quit.type='button';quit.onclick=close;top.append(title,quit);paper.append(top,el('div','','direct-life'),el('p','沿用三命：答錯一題或看一次提示少一命，零命結束回合。','direct-note'));updateLife();const q=round.questions[round.index],body=el('div','','direct-question');paper.append(body);const feedback=el('div','','direct-status');feedback.setAttribute('aria-live','polite');paper.append(feedback);if(round.kind==='pair'){body.append(el('h2','幫「'+q.payload.c+'」組四個詞'));controller=CrossWordGame.mount(body,q.payload,{isEnded:()=>round.hearts===0||round.answered,onHint:()=>{round.hearts=Math.max(0,round.hearts-1);updateLife();if(round.hearts===0)ending(true)},onResult:r=>finishAnswer(r.ok,{kind:'pair',selected:r.rows.map(x=>x.word).join(' '),correct:r.ok,explanation:r.rows.map(x=>x.word+'：'+x.reason).join('；')})});}else{body.append(el('h2',round.kind==='typo'?'找出錯別字，選字改對':'補上缺的字，組成成語'),el('div',q.prompt,'direct-prompt'));const choices=el('div','','direct-choices');let selected=null;for(const c of q.choices){const b=el('button',c);b.type='button';b.onclick=()=>{if(round.answered)return;selected=c;choices.querySelectorAll('button').forEach(e=>e.style.outline=e===b?'3px solid #ba932c':'')};choices.append(b)}body.append(choices);const submit=el('button','選好了，送出','btn-primary');submit.type='button';submit.onclick=()=>{if(round.answered)return;if(selected===null){feedback.textContent='先選一個字，再送出。';return}choices.querySelectorAll('button').forEach(b=>b.disabled=true);submit.disabled=true;finishAnswer(selected===q.answer,{kind:round.kind,correct:selected===q.answer,selected,expected:q.answer,explanation:q.explanation})};body.append(submit)}paper.append(el('p','專項練習不儲存成績，不影響關卡星星、解鎖或每日挑戰紀錄。','direct-note'));panel.scrollTop=0;}
function start(kind){const bank=window.chengyuChallengeBank?.(),words=typeof DATA!=='undefined'?DATA:[];let pool=[];if(kind==='pair')pool=(bank?.pairing||[]).map(x=>({payload:x.payload}));if(kind==='typo')pool=(bank?.typo||[]).map(x=>({prompt:x.payload.s,choices:mix(x.payload.o),answer:x.payload.a,explanation:x.payload.n}));if(kind==='fill')pool=words.filter(w=>[...w.word].length===4).map(w=>{const cs=[...w.word],pos=1+Math.floor(Math.random()*3),answer=cs[pos],others=mix(words.filter(x=>x.word!==w.word)).map(x=>[...x.word][pos]).filter(c=>c&&c!==answer),choices=mix([answer,...new Set(others)].slice(0,4));return{prompt:cs.map((c,i)=>i===pos?'○':c).join(''),answer,choices,explanation:w.word+'：'+w.meaning}});if(!pool.length){const status=document.getElementById('directTypeStatus');status.textContent='題庫尚未載入，請等候原題庫讀取；不需重新選人或清資料。';return}close();const count=typeof config!=='undefined'?config.count:10;round={kind,questions:mix(pool).slice(0,Math.min(count,pool.length)),index:0,hearts:3,correct:0,answers:[],answered:false};panel=el('section','','direct-practice');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',names[kind]+'專項練習');panel.append(el('div','','direct-paper'));oldOverflow=document.body.style.overflow;document.body.append(panel);background=[...document.body.children].filter(e=>e!==panel).map(e=>[e,e.inert]);for(const [e] of background)e.inert=true;document.body.style.overflow='hidden';render();panel.tabIndex=-1;panel.focus({preventScroll:true});}
function install(){const home=document.getElementById('screen-home');if(!home||document.getElementById('directTypes'))return;const section=el('section','','direct-types');section.id='directTypes';section.append(el('h3','直接選想練的題型'),el('p','各自進入，不必等混合練習抽到。','direct-note'));for(const key of['typo','fill','pair']){const b=el('button',names[key]);b.type='button';b.dataset.practice=key;b.onclick=()=>start(key);section.append(b)}const status=el('p','','direct-note');status.id='directTypeStatus';status.setAttribute('role','status');section.append(status);const anchor=home.querySelector('#cgCard');anchor?anchor.before(section):home.prepend(section);}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel){e.preventDefault();close()}});window.CrossPractice={start,close,state:()=>round?JSON.parse(JSON.stringify(round)):null};install();const h=document.getElementById('screen-home');if(h)new MutationObserver(install).observe(h,{childList:true});
})();

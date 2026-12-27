// Run the shared NetZero City scene in preview mode. Only the parent owns student data.
(() => {
 'use strict';
 if(parent===window||!parent.Middle)return;
 window.Research={staticHosting:true,mapPreview:0,boot:async()=>{},init(){},schedule(){},log(){}};
 const mid=parent.Middle;
 const style=document.createElement('style');
 style.textContent=`
 html,body,body.rpg,main.app{margin:0!important;padding:0!important;width:100%!important;height:100%!important;overflow:hidden!important}
 body .world,body.rpg .world{position:fixed!important;inset:0!important;width:100%!important;height:100%!important;border-radius:0!important;border:0!important}
 header,.workspace,.world-heading,.lessons,.rpg-route,.quest-hud,#map-preview-nav,#district-replay,#presentation-tools,.presentation-entry,#tour-open,#tutorial-open,#bag-open,.garden-controls [aria-label="탐구 나무 시연"],#scene-open,#cruise-toggle,.mission-welcome,#story-replay,.rpg-tutorial{display:none!important}
 #mid-hint{position:absolute;top:14px;left:14px;max-width:min(50%,410px);padding:11px 17px;border-radius:14px;background:#0b3931eb;color:#f3fff9;font:600 14px/1.6 'Malgun Gothic',sans-serif;pointer-events:none;box-shadow:0 4px 12px #0b37311c;z-index:5;word-break:keep-all}
 #mid-hint strong{display:block;font-size:18px;color:#cff1a4}
 @media(min-width:731px) and (min-height:491px){.rpg .world-tools{top:16px!important;right:13px!important;width:35px!important;flex-direction:column!important;align-items:center!important;flex-wrap:nowrap!important}.rpg .camera-modes{flex-direction:column!important}}
 @media(min-width:731px) and (max-height:490px){.rpg .world-tools{top:12px!important;left:12px!important;right:auto!important}}
 @media(max-width:730px),(max-height:490px){#mid-hint{display:none}}
 `;
 document.head.append(style);
 const moves=['배출량 읽기','에너지 비율','예상 다시 보기','AI 설명 확인','도시 제안서'];
 let completed=moves.map(()=>false);
 const hint=document.createElement('div');hint.id='mid-hint';$('.world').append(hint);
 const audit=window.EcoLearningAudit;
 window.EcoLearningAudit={...audit,stepIssue:(l,i)=>l===0?!completed[i]:audit?.stepIssue(l,i)};
 let auto=false,touched=0;
 for(const type of ['keydown','pointerdown'])window.addEventListener(type,()=>{touched=Date.now()},true);
 const stop=()=>{pressed.clear();rpgWalk=null;if(document.pointerLockElement)document.exitPointerLock()};
 function status(){
  const i=completed.indexOf(false);
  hint.innerHTML='<strong>'+(i<0?'제안서 완성':(archiveRoom?'지구탄소기록관':'넷제로 시티')+'　·　'+(i+1)+' '+moves[i])+'</strong>'+(auto&&i>=0?'크루즈 모드로 다음 장소까지 자동으로 이동해요.':archiveRoom?'전시물을 누르거나 가까이에서 E 키를 누르세요.':'방향키로 이동하거나 위의 기록관 바로 입장을 누르세요.');
 }
 const enter=enterArchive,leave=leaveArchive;
 enterArchive=t=>{stop();enter(t);mid.ready(!!archiveRoom)};
 leaveArchive=()=>{stop();leave(false);mid.ready(!!archiveRoom)};
 openActivity=i=>{stop();mid.openStep(i)};
 npcTalk=ecoTalk=()=>{stop();mid.coaching()};
 openSourceRoom=()=>{stop();mid.book()};
 passport=portalTalk=travelRegion=()=>{stop();mid.report()}; openComparisonBench=()=>openActivity(1);
 rpgInteract=(t=rpgNearest)=>{
  if(!t||rpgBlocked())return;
  stop();
  switch(t.kind){
   case 'station':return enterArchive(t);
   case 'exhibit':return openActivity(t.step);
   case 'experiment':return openActivity(1);
   case 'source':return mid.book();
   case 'exit':return leaveArchive();
   case 'record':case 'portal':return mid.report();
   default:return mid.coaching()
  }
 };
 LESSONS[0].steps=moves;
 ARCHIVE_EXHIBITS.forEach((e,i)=>{e.mission='0'+(i+1)+' '+moves[i]});
 questState()[0]=true;
 boot().then(()=>{
  if(!renderer||!player||!rpgReady)throw Error('3D');
  if(opening)openingEnd('presentation');
  window.MiddleMap={
   enter(){
    if(archiveRoom)return leaveArchive();
    const t=rpgTargets.find(x=>x.kind==='station');
    if(t)enterArchive(t);else mid.coaching()
   },
   progress(done){
    completed=done;S.done[0]=done.every(Boolean);S.steps[0]=S.done[0]?4:done.indexOf(false);
    S.simple??={};S.simple.ev=done.slice(0,2).filter(Boolean).map(()=>({l:1}));
    status()
   },
   // 크루즈: 걷고 있으면 'walk', 학생이 직접 움직이는 중이면 'busy'(손을 떼고 3초 뒤 다시 출발), 길을 찾지 못하면 'fail'
   auto(on){if(auto&&!on)stop();auto=on;status()},
   cruise(i){
    if(rpgWalk)return 'walk';
    if(rpgBlocked()||pressed.size||Date.now()-touched<3000)return 'busy';
    const t=rpgTargets.find(x=>archiveRoom?x.kind==='exhibit'&&x.step===i:x.kind==='station');
    return t&&routeTo(t)?'walk':'fail'
   },
   resize(){window.dispatchEvent(new Event('resize'))}
  };
  mid.ready(false);
 }).catch(e=>{console.warn('지도 초기화',e.message);mid.mapFail()})
})();

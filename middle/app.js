'use strict';
const $=q=>document.querySelector(q), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const titles=['배출량 읽기','에너지 비율','예상 다시 보기','AI 설명 확인','도시 제안서'];
const times=[5,7,4,5,14], numbers=['①','②','③','④','⑤'];
const unit='백만 톤', names={korea:'대한민국',world:'세계'};
const choices=['증가했다','감소했다','거의 같았다'];
const facts=['대한민국 연간 CO₂ 배출량은 1990년 250.5백만 톤에서 2024년 583.7백만 톤으로 증가했다.','같은 기간 대한민국의 화석 연료 비율은 85.1%에서 82.5%로 낮아졌다.'];
const Fx=window.MiddleFx;
const C=window.MiddleClass, personal='eco-mid1-v1', frame=$('#city'), sheet=$('#sheet');
let key=personal, record, a, mode='home', idx=0, mapLoaded=false, mapFailed=false, place=false, region='korea', year=2024, amount=150, share=60, timer, part=0, making=false, cityNote='', spot='학교';
const empty=()=>({schema:'middle-nz-v1',updatedAt:null,level:'기본',done:titles.map(()=>false),answers:{},evidence:[],submittedAt:null});
const deep=()=>record.level==='심화';
const now=()=>new Date().toISOString();
const next=()=>{let i=record.done.indexOf(false);return i<0?4:i};
const btn=(action,label,cls='',attrs='')=>`<button type="button" data-action="${action}" class="${cls}" ${attrs}>${label}</button>`;
const ico=`<svg width="31" height="31" viewBox="0 0 36 36" aria-hidden="true"><path fill="#bde888" d="M2 16V5c11 0 15 4 15 14H5zM20 17C20 7 23 3 34 3v7q0 10-14 10zM3 22h14v11H3zM20 23h12v10H20z"/></svg>`;
function note(s){clearTimeout(timer);$('#message').textContent=s;timer=setTimeout(()=>$('#message').textContent='',3800)}
function dialog(title,body){
 if(sheet.open)sheet.close();
 sheet.classList.remove('clip');
 sheet.innerHTML=`<div class="sheet-head"><h2 id="sheet-title">${title}</h2>${btn('close','닫기 ×','quiet')}</div>${body}`;
 sheet.showModal();sheet.scrollTop=0
}
// 단계 영상: 활동을 처음 열 때 한 번 저절로 나오고, 에코 옆의 단추로 다시 볼 수 있다. 본 기록은 이 기기에만 둔다
const clips=['0:34','0:35','0:24','0:33','0:34'],seenKey=()=>'middle-video:'+key;
const seen=()=>{try{return localStorage.getItem('middle-video-off')?'01234':localStorage.getItem(seenKey())||''}catch{return ''}};
function clip(i){
 try{if(!seen().includes(i))localStorage.setItem(seenKey(),seen()+i)}catch{}
 dialog((i+1)+'. '+titles[i],`<video src="step-${i+1}.mp4" poster="step-${i+1}.jpg" controls playsinline></video><div class="end"><small>영상은 활동 화면에서 다시 볼 수 있어요.</small>${btn('close','건너뛰고 활동 시작 →','primary','id="clip-go"')}</div>`);
 sheet.classList.add('clip');
 const v=sheet.querySelector('video'),go=$('#clip-go');v.muted=!Fx.on();
 v.onplaying=()=>v.classList.add('playing');v.onpause=()=>v.classList.remove('playing');
 v.onended=()=>{go.textContent='활동 시작 →';go.classList.add('ready');Fx.play('ding')};
 v.play()?.catch(()=>{});go.focus()
}
sheet.addEventListener('close',()=>{if(!sheet.open)sheet.replaceChildren()});
function save(){
 record.updatedAt=now();
 try{localStorage.setItem(key,JSON.stringify(record))}catch{note('저장 공간이 부족합니다. 제출 후 기록 파일을 받으세요.')}
 if(C?.joined())C.sync(record);
 stateLabel();sendProgress()
}
function stateLabel(){const s=$('#home-state');if(s&&C?.joined())s.textContent=C.name()+' · '+C.status();const e=$('#connection');if(e)e.textContent=C?.joined()?C.status():record?.updatedAt?'이 기기에 저장':'개인 활동'}
function header(){
 const study=mode!=='home';
 $('#top').innerHTML=`<button class="logo" data-action="home">${ico}<b>NET ZERO CITY</b><span>중학교 과학</span></button>
 <div class="tools">${Fx.button()}${window.MiddleChat?.button()||''}${window.MiddleCruise?.button()||''}${study?`<button class="label" data-action="account" id="connection"></button>${mode==='map'?btn('enter',place?'도시로 나가기':'기록관 바로 입장','green','id="entrance"'):mode==='predict'?'':btn('map','맵으로','green')}${btn('book','자료실','dark')}`:`${btn('video','▷ 도입 영상','dark')}<a href="teacher.html">교사용 ↗</a>`}</div>`;
 stateLabel()
}
function page(name,html=''){
 window.MiddleCity?.drop();
 mode=name;window.MiddleCruise?.reset();header();$('#field').hidden=name!=='map';$('#page').hidden=name==='map';$('#page').innerHTML=html;
 document.body.className='view-'+mode;nav();window.scrollTo(0,0);Fx.enter($('#page'));
 if(name!=='map')$('#page').focus({preventScroll:true});
 else{frame.focus();frame.contentWindow?.MiddleMap?.resize()}
}
function nav(){
 const n=$('#route');n.hidden=!['map','step'].includes(mode);
 if(!n.hidden)n.innerHTML=titles.map((t,i)=>btn('step'+i,`<span>${record.done[i]?'✓':i+1}</span><b>${t}</b>`,mode==='step'&&idx===i||mode==='map'&&next()===i?'active':'',`aria-label="${i+1} ${t}${record.done[i]?' 완료':''}"`)).join('')
}
function home(){
 let joined=C?.joined();
 page('home',`<div class="hero">
 <section class="welcome"><p class="eyebrow">생태도시 탐구　 /　 1차시　 /　 45분</p>
 <h1>넷제로 시티</h1><h2>화석 연료 비율이 낮아지면<br>이산화 탄소 배출량도 줄어들까?</h2>
 <p>1990년과 2024년의 우리나라 자료를 비교하고,<br class="wide"> 우리 도시에서 배출량을 줄일 방법을 제안해 보세요.</p>
 <div class="levels">${['기본','심화'].map((x,i)=>btn('level'+i,`<b>${x}</b> 중${i+2} 권장`,record.level===x?'chosen':'',`aria-pressed="${record.level===x}"`)).join('')}</div>
 <div class="actions">${joined?btn('start',a.predict?'활동 이어서 하기 →':'활동 시작 →','primary')+btn('account','참여 정보'):btn('join','수업 코드로 참여','primary')+btn('start',a.predict?'이 기기에서 이어서 하기':'이 기기에서 시작')}</div>
 <small id="home-state">${joined?esc(C.name())+' · '+esc(C.status()):'선생님께 코드를 받았다면 수업 코드로 참여하세요.'}</small>
 ${a.predict&&!joined?btn('reset','개인 기록 초기화','text'):''}</section>
 <figure class="hero-img"><img src="archive.jpg" alt="지구탄소기록관 안의 다섯 탐구 전시대"><figcaption><span>01</span> 지구탄소기록관 ${btn('video','▶　도입 영상','dark')}</figcaption></figure></div>
 <div class="trail">${titles.map((x,i)=>`<div><small>0${i+1}</small>${x}</div>`).join('')}</div>${Fx.skyline()}`)
}
function radios(name,opts,label='',many=false){
 return `<fieldset>${label?`<legend>${label}</legend>`:''}<div class="options">${opts.map(x=>Array.isArray(x)?x:[x,x]).map(([x,show])=>`<label><input type="${many?'checkbox':'radio'}" name="${name}" value="${esc(x)}" ${(many?(a[name]||[]).includes(x):a[name]===x)?'checked':''}><span>${show}</span></label>`).join('')}</div></fieldset>`
}
function predict(){
 if(a.predict)return showMap();
 page('predict',`<article class="predict"><p class="eyebrow">처음 예상　 /　 ${record.level}</p>
 <h1>우리나라의 이산화 탄소 배출량은<br class="wide"> 어떻게 달라졌을까요?</h1>
 <p>1990년부터 2024년까지 우리나라가 사용한 전체 에너지 중 화석 연료가 차지하는 비율은 낮아졌어요. 두 해의 연간 이산화 탄소 배출량을 예상해 보세요.</p>
 <form>${radios('predict',choices,'2024년 배출량은 1990년보다…')}<div class="end"><small>예상은 정답과 달라도 괜찮아요.</small>${btn('begin','도시로 들어가기 →','primary')}</div></form></article>${Fx.skyline()}`)
}
function account(){
 dialog('참여 정보',`<p>${C?.joined()?esc(C.name())+' · '+esc(C.status()):'개인 활동 기록은 현재 기기의 이 브라우저에만 저장됩니다.'}</p><div class="actions">${btn('file','기록 파일 받기')}${C?.joined()?btn('leave','수업 나가기'):btn('join','수업 코드로 참여')}</div>`)
}
function book(){
 dialog('자료실',`<p class="eyebrow">과학 개념과 자료 읽기</p><dl>
 <dt>넷제로는 무엇일까요?</dt><dd>온실가스를 최대한 적게 배출하고, 남은 배출량만큼 대기에서 온실가스를 제거해 순배출량이 0이 되는 상태예요. 오늘 자료에는 제거량과 다른 온실가스가 없어 넷제로 달성 여부까지 판단할 수는 없어요.</dd>
 <dt>이산화 탄소(CO₂)</dt><dd>석탄, 석유, 천연가스 같은 화석 연료를 태우면 나오는 온실가스예요. 이 수업의 그래프는 화석 연료 사용과 산업 공정 등에서 한 해 동안 나온 CO₂의 양을 나타내요. 1백만 톤은 100만 톤이에요.</dd>
 <dt>전체 에너지와 화석 연료 비율</dt><dd>발전, 난방, 수송 등에 쓰이는 1차 에너지를 살펴봐요. 화석 연료 비율(%)은 화석 연료 사용량을 전체 에너지 사용량으로 나눈 뒤 100을 곱한 값이에요. 저탄소 에너지에는 태양광, 풍력, 수력, 원자력 등이 포함돼요.</dd>
 <dt>두 비율의 차이</dt><dd>예를 들어 70%에서 60%로 변하면 10%포인트(%p) 낮아졌다고 표현해요.</dd>
 <dt>자료 출처</dt><dd>Our World in Data · 1990~2024년 · 수업용 자료 기준일 2026. 9. 25. 소수 첫째 자리로 표시했어요. <br><a href="https://ourworldindata.org/co2-emissions" target="_blank" rel="noopener">CO₂ 배출량 ↗</a>　<a href="https://ourworldindata.org/energy-mix" target="_blank" rel="noopener">에너지 구성 ↗</a></dd></dl>${btn('video','▷ 도입 영상 다시 보기')}`)
}

// Reuse the live 3D scene, without starting the high-school classroom or loading its answers.
async function buildMap(){
 try{
  const source=await fetch('../index.html').then(r=>r.text());
  const base=new URL('../',location.href).href;
  const map=source.replace(/<head\b[^>]*>/i,'$&<base href="'+base+'">')
    .replace(/<script src="(?:research-client\.js|assets\/(?:class|hub)\/[^"]+)"[^>]*><\/script>/g,'')
    .replace('const MAP_PREVIEW=window.Research?.mapPreview??null;','const MAP_PREVIEW=0;')
    .replace(/const PRESENTATION=.*?;/,'const PRESENTATION=true;')
    .replace(/const PREVIEW_SESSION=.*?;/,"const PREVIEW_SESSION='middle-map-temp-v1';")
    .replace('<script>boot().then(mountNetzeroPresentation);</script>','<script src="middle/map.js"></script>');
  if(map.includes('src="research-client.js')||map.includes('src="assets/class/link')||!map.includes('middle/map.js')||!map.includes('const MAP_PREVIEW=0;')||!map.includes('<base href='))throw Error();
  frame.srcdoc=map;setTimeout(()=>{if(!frame.contentWindow?.MiddleMap)mapFail()},30000)
 }catch{mapFail()}
}
function mapFail(){mapFailed=true;$('#loading').hidden=false;$('#loading').textContent='이 기기에서는 3D 지도를 열 수 없어요. 아래 ①~⑤를 눌러 똑같이 탐구할 수 있어요.'}
function sendProgress(){frame.contentWindow?.MiddleMap?.progress([...record.done])}
function showMap(){
 page('map');if(!mapLoaded){mapLoaded=true;buildMap()}else sendProgress()
}
function ready(indoors){
 $('#loading').hidden=true;mapFailed=false;place=indoors;if(mode==='map')header();sendProgress();frame.contentWindow.MiddleMap?.auto(!!window.MiddleCruise?.active())
}
function coaching(){
 dialog('지구탄소기록관 · 서하',`<p>화석 연료의 비율과 우리가 배출한 이산화 탄소의 양은 어떻게 달라졌을까요? 두 그래프에서 같은 나라와 같은 해를 비교해 보세요.</p><p>방향키로 걸어가거나 전시물을 눌러 이동해요. 가까이에서 E 키를 누르면 활동이 열려요. 아래 번호를 눌러도 됩니다.</p>${btn('step'+next(),titles[next()]+' 열기 →','primary')}`)
}
window.Middle={ready,mapFail,coaching,book,openStep:i=>step(i),report:()=>record.submittedAt?report():step(next())};
function num(n){return n.toLocaleString('ko-KR',{minimumFractionDigits:1,maximumFractionDigits:1})}
function compare(){return `<div class="compare">${Object.keys(names).map(k=>btn('region'+k,names[k],k===region?'sel':'')).join('')}</div>`}
function chart(){
 const data=MID_DATA[region],world=region==='world',max=world?40000:800;
 const x=y=>56+(y-1990)*502/34, y=v=>211-172*v/max;
 const row=data[year-1990], d=data.map(([yr,v])=>x(yr)+','+y(v)).join(' ');
 return `<div class="fig-title"><h3>연간 CO₂ 배출량</h3>${compare()}</div>
 <svg class="co2" viewBox="0 0 590 250" role="img" aria-label="${names[region]} 연간 이산화 탄소 배출량 꺾은선그래프. 아래 연도 조절로 각 값을 확인할 수 있습니다.">
 <text x="6" y="17">백만 톤</text>
 ${[0,1,2,3,4].map(v=>`<line x1="55" y1="${y(v*max/4)}" x2="565" y2="${y(v*max/4)}"/><text x="48" y="${y(v*max/4)+5}" text-anchor="end">${(v*max/4).toLocaleString('ko-KR')}</text>`).join('')}
 ${[1990,2000,2010,2018,2024].map(v=>`<text x="${x(v)}" y="235" text-anchor="middle">${v}</text>`).join('')}
 <polyline class="line" pathLength="1" points="${d}" fill="none" stroke="#087462" stroke-linejoin="round" stroke-width="4"/>
 <path d="M${x(year)} 211V${y(row[1])}" stroke="#ce622e" stroke-width="2" stroke-dasharray="4 4"/>
 <circle cx="${x(year)}" cy="${y(row[1])}" r="7" fill="#ce5221" stroke="white" stroke-width="2"/>
 <text class="point" x="${Math.max(95,Math.min(x(year),538))}" y="${Math.max(20,y(row[1])-16)}" text-anchor="middle">${num(row[1])}</text></svg>
 <div class="scrub">${[1990,2018,2024].map(v=>btn('year'+v,v+'년',v===year?'sel':'')).join('')}<output>${year}년　<b>${num(row[1])}</b> ${unit}</output></div>`
}
function readings(){
 const d=MID_DATA[region];
 return [d[0],d[34]].map(([yr,,f,l])=>`<div class="mix"><div><strong>${yr}년</strong> 　화석 연료 <b>${f.toFixed(1)}%</b>　 저탄소 <b>${l.toFixed(1)}%</b></div><div class="bar"><i style="width:${f}%"></i><i style="width:${l}%"></i></div></div>`).join('')
}
function experiment(){
 const n=amount*share/100;
 return `<div class="barrow"><span>처음</span><div class="bar"><i style="width:40%"></i><i style="width:10%"></i></div><b>80</b></div>
 <div class="barrow"><span>조절 후</span><div class="bar"><i style="width:${n/2}%"></i><i style="width:${(amount-n)/2}%"></i></div><b>${+n.toFixed(1)}</b></div>
 <div class="calc">화석 연료 사용량　${amount} × ${share} ÷ 100 = <b>${+n.toFixed(1)}</b></div>`
}
const places=['학교','주택과 아파트','상가와 사무실','도로와 정류장'];
// 5번 활동의 가상 도시. 네 곳의 배출량을 더하면 10만 톤이다
const town='푸름시',townData={
 '학교':[8,['학교 6곳의 옥상이 모두 비어 있어요.','학생 10명 중 4명이 승용차로 등교해요. 자전거길은 아직 없어요.','시청이 방학 동안 바로 공사할 수 있어요.']],
 '주택과 아파트':[34,['10채 중 6채는 지은 지 30년이 넘어서 창문 틈으로 따뜻한 공기가 빠져나가요.','대부분 도시가스로 난방을 해요.','공사를 하려면 주민의 동의가 필요해요.']],
 '상가와 사무실':[27,['가게의 절반이 오래된 조명과 냉방기를 써요.','낮 동안 조명과 냉방에 전기를 많이 써요.','장사를 쉬지 않고 공사할 방법이 필요해요.']],
 '도로와 정류장':[31,['시민이 이동하는 10번 중 6번은 승용차를 타요.','버스는 30분에 한 대 와요.','차로를 줄이면 출퇴근 시간에 길이 막힐 수 있어요.']]};
const tons=n=>[Math.floor(n/10)?Math.floor(n/10)+'만':'',n%10?n%10+'천':''].filter(Boolean).join(' ')+' 톤';
const townFacts=p=>`<h3>${p} <small>1년에 ${tons(townData[p][0])}</small></h3><ul>${townData[p][1].map(x=>`<li>${x}</li>`).join('')}</ul>`;
const townText=()=>town+'(가상 도시, 3만 명, 1년 CO₂ 배출량 10만 톤)\n'+places.map(p=>`${p} ${tons(townData[p][0])}: ${townData[p][1].join(' ')}`).join('\n');
function townMap(){return `<div class="town">${places.map(p=>`<button type="button" data-action="spot${places.indexOf(p)}" class="${p===spot?'on':''}" aria-pressed="${p===spot}"><span>${p}</span><i><b style="width:${townData[p][0]/34*100}%"></b></i><em>${tons(townData[p][0])}</em></button>`).join('')}</div><div class="spot" aria-live="polite">${townFacts(spot)}</div>`}
const oldEvidence=()=>`<details><summary>조사에서 찾은 근거 1, 2 다시 보기</summary>${evidence()}</details>`;
// 계획 쓰기에서 AI 대화를 쓰도록 이끈다. 대화가 닫혀 있으면 열리는 때를 알린다
const asks=['내 계획에서 더 자세히 써야 할 곳은 어디예요?','이 방법을 쓰면 왜 배출량이 줄어들어요?','이 계획에 반대하는 사람은 어떤 점을 걱정할까요?'];
function askBox(){
 return `<strong>AI 대화를 적극 활용하세요.</strong>${window.MiddleChat?.isOpen()?`<p>쓰다가 막히면 AI에게 물어보고, 답을 읽은 뒤 내 생각으로 계획을 고쳐 보세요. 아래 질문을 눌러 시작할 수도 있어요.</p><div class="asks">${asks.map((x,i)=>btn('ask'+i,x)).join('')}${btn('chat','직접 질문 쓰기','primary')}</div>`:'<p>선생님이 AI 대화를 열면 여기에 질문 단추가 나와요. 그때 막히는 점을 물어보고 계획을 고쳐 보세요.</p>'}`
}
const policies=['태양광 발전 늘리기','대중교통 이용 늘리기','건물 단열 개선하기','고효율 전기 기기 보급하기','자전거길과 걷는 길 늘리기'];
const process=[['옥상에 태양광 설치','화석 연료 발전 일부 대체','발전에 쓰는 연료 감소'],['버스 노선 늘리기','자가용 이용 감소','수송 연료 절약'],['창문과 벽의 단열 강화','열의 이동 감소','냉난방 에너지 절약'],['조명을 LED로 교체','같은 밝기에 전기 사용 감소','발전 연료 절약 가능'],['안전한 자전거길 만들기','가까운 거리의 자가용 이용 감소','수송 연료 절약']];
function policyDiagram(){
 const chosen=[a.policy,a.policy2].filter(x=>policies.includes(x));
 return chosen.length?`<b>예상되는 변화</b>${chosen.map(p=>`<p>${p}</p><ol class="flow">${process[policies.indexOf(p)].map(x=>`<li>${x}</li>`).join('')}</ol>`).join('')}`:'방법을 고르면 예상되는 변화를 볼 수 있어요.'
}
// 도시 제안서는 세 화면으로 나눈다: 방법 고르기 → 계획 쓰기 → 3D 초안 확인
const parts=['방법 고르기','계획 쓰기','초안 확인'];
const partFields=p=>[['place','policy','policy2'],deep()?['plan','reason','concern','limit']:['plan','reason','concern'],['cityCheck']][p];
const blank=f=>!(Array.isArray(a[f])?a[f].length:String(a[f]||'').trim());
const openPart=()=>{const p=[0,1].find(p=>partFields(p).some(blank));return p??2};
const second=()=>radios('policy2',policies.filter(x=>x!==a.policy),'함께 하면 좋을 방법 한 가지');
const cityPrompt=()=>[['먼저 바꿀 곳',a.place],['가장 먼저 할 방법',a.policy],['함께 할 방법',a.policy2],['구체적인 계획',a.plan],['배출량이 줄어드는 까닭',a.reason],['어려운 점과 해결 방법',a.concern]].map(([k,v])=>`[${k}] ${v||''}`).join('\n');
const cityLegend='<p class="source">파란 판은 태양광, 두꺼운 흰 창틀은 단열 건물, 빨간 차로는 버스 전용, 초록 차로는 자전거길, 나무 화분이 있는 길은 걷는 길이에요. 끌어서 돌리고 휠이나 두 손가락으로 크게 볼 수 있어요.</p>';
function cityState(){
 const el=$('#city-state');if(!el)return;
 const stale=a.city&&a.cityFrom!==cityPrompt();
 el.textContent=making?'고른 장소와 방법으로 만든 초안이에요. AI가 제안서 글을 읽고 초안을 다시 만드는 중이에요.':
  !a.city?'버튼을 누르면 내 제안서로 3D 도시 초안을 만들어요.':
  stale?'초안을 만든 뒤에 제안서가 바뀌었어요. 다시 만들면 바뀐 내용으로 만들어요.':
  cityNote||(a.cityBy==='ai'?'AI가 내 제안서를 읽고 만든 초안이에요. 제안서에 쓰지 않은 부분은 AI가 정해서 채웠어요.':'고른 장소와 방법으로 만든 초안이에요. 나머지는 기본 도시로 채웠어요.'+([a.policy,a.policy2].includes(policies[3])?' 고효율 전기 기기는 건물 안에 있어서 보이지 않아요.':''));
 const b=$('[data-action="makecity"]');b.disabled=making;b.textContent=making?'만드는 중':a.city?'초안 다시 만들기':'3D 도시 초안 만들기'
}
function unsubmit(){const was=!!record.submittedAt;window.MiddleCruise?.hold();record.done[idx]=false;record.done[4]=false;record.submittedAt=null;return was}
const viewing=()=>mode==='step'&&idx===4&&part===2;
function putCity(text,by,from){Object.assign(a,{city:text,cityBy:by,cityFrom:from});if(record.done[4]){record.done[4]=false;record.submittedAt=null}save();if(viewing()){window.MiddleCity.show($('#city3d'),text);cityState();result();nav()}}
async function makeCity(){
 if(making)return;
 const from=cityPrompt(),M=window.MiddleCity;
 making=M.canAI();cityNote='';Fx.play('build');
 putCity(JSON.stringify(M.fromChoices({place:a.place,first:a.policy,second:a.policy2})),'choice',from);
 if(!making)return;
 let text='';
 try{text=await M.fromAI(from)}catch(e){cityNote=e.message}
 making=false;
 if(text){putCity(text,'ai',from);if(viewing()){Fx.play('win');const q=$('#city3d').getBoundingClientRect();Fx.burst(q.left+q.width/2,q.top+q.height/2,120)}}else if(viewing()){cityState();result()}
}
function proposal(){
 if(part===0)return [
  `<div class="letter"><p class="eyebrow">${town}청에서 온 편지</p><p>도시 조사팀 여러분께</p>
  <p>${town}에는 3만 명이 살고 있어요. 건물과 자동차가 화석 연료를 많이 써서, 1년 동안 이산화 탄소를 <b>10만 톤</b> 내보내요. 우리 도시를 넷제로 도시로 바꾸고 싶은데, 올해는 네 곳 가운데 <b>한 곳부터</b> 시작할 수 있어요.</p>
  <p>저희가 보낸 자료를 읽고, 어디에서 어떤 방법으로 시작하면 좋을지 제안해 주세요.</p></div>
  <h3>${town} 자료 · 1년 동안 내보낸 CO₂</h3><p>장소를 하나씩 눌러 그곳의 사정을 읽어 보세요.</p><div id="town">${townMap()}</div>
  <p class="source">${town}와 이 자료는 수업을 위해 만든 가상 자료예요.</p>${oldEvidence()}`,
  `<h2>우리 도시 ${town}에서는 무엇부터 바꿀까요?</h2><p>배출량이 많은 곳을 먼저 바꿀 수도 있고, 바로 시작할 수 있는 곳을 먼저 바꿀 수도 있어요. 푸름시 자료를 읽고 정해 보세요.</p>${radios('place',places,'먼저 바꿀 곳')}${radios('policy',policies,'가장 먼저 할 방법')}<div id="second">${second()}</div><div id="diagram">${policyDiagram()}</div>`];
 if(part===1)return [
  `<p class="eyebrow">내가 고른 내용</p><h2>${esc(a.place)}</h2><p>${esc(a.policy)}　+　${esc(a.policy2)}</p><div id="diagram">${policyDiagram()}</div>
  ${townData[a.place]?`<div class="spot">${townFacts(a.place)}</div>`:''}${oldEvidence()}`,
  `<h2>계획을 구체적으로 써 보세요.</h2><div id="ask">${askBox()}</div>
  ${writing('plan','어디에 무엇을 얼마나 만들거나 바꿀까요?','장소와 개수를 넣어 두 방법을 모두 설명하세요. 다음 화면에서 이 내용으로 3D 도시를 만들어요.')}
  ${writing('reason','이 방법이 배출량을 줄이는 데 어떻게 도움이 될까요?','어디에서 어떤 연료나 에너지를 덜 쓰게 되는지 설명하세요.')}
  ${writing('concern','실천할 때 어려운 점은 무엇이고, 어떻게 해결할까요?','비용, 공간, 불편한 점 가운데 하나를 골라 해결 방법과 함께 쓰세요.')}
  ${deep()?writing('limit','심화　푸름시에서 효과를 확인하려면 어떤 자료가 더 필요할까요?','자료의 이름과 필요한 이유를 적어 보세요.'):''}
  <small>직접 생각해서 써 주세요. 붙여넣기는 할 수 없어요. 이름과 연락처 등 개인 정보는 적지 마세요.</small>`];
 return [
  `<div class="fig-title"><h3>내 제안서로 만든 3D 도시 초안</h3>${btn('makecity','3D 도시 초안 만들기','primary')}</div>
  <p id="city-state" role="status"></p><div id="city3d" class="city3d"></div>${cityLegend}`,
  `<h2>초안을 내 제안과 비교해 보세요.</h2>
  <dl class="mine"><dt>먼저 바꿀 곳</dt><dd>${esc(a.place)}</dd><dt>방법</dt><dd>${esc(a.policy)}, ${esc(a.policy2)}</dd><dt>계획</dt><dd class="prose">${esc(a.plan)}</dd></dl>
  ${writing('cityCheck','초안에 잘 나타난 점과 고치고 싶은 점을 하나씩 써 보세요.','먼저 바꾸기로 한 곳이 잘 나타났는지, 건물과 길과 시설을 보고 쓰세요.')}
  <small>계획을 고치고 싶으면 ‘이전’으로 돌아가 고친 뒤 초안을 다시 만들어 보세요.</small>`]
}
function evidence(){return `<div class="evidence">${facts.map((x,i)=>`<p><b>근거 ${i+1}</b>${x}</p>`).join('')}</div>`}
function writing(id,label,hint,rows=3){return `<label class="write">${label}<textarea name="${id}" maxlength="420" rows="${rows}" placeholder="${hint}">${esc(a[id])}</textarea></label>`}
const aiLines=['2024년 우리나라의 연간 CO₂ 배출량은 1990년보다 많습니다.','배출량이 늘어난 가장 큰 원인은 자동차 수의 증가입니다.'];
const judge=[['확인 가능','<b>확인 가능</b><small>근거에 같은 내용이 있어요</small>'],['추가 자료 필요','<b>추가 자료 필요</b><small>근거에 없는 내용이에요</small>']];
// 활동마다 에코가 지금 할 일을 이야기로 이어 준다
function lead(i){
 const say=['여러분은 이제 도시 조사팀이에요. 설계도의 근거 1 칸을 채우려면 우리나라의 배출량을 알아야 해요. 그래프에서 1990년과 2024년의 값을 읽고 비교해 주세요.',
 '이번에는 근거 2 칸을 채워요. 화석 연료 비율이 어떻게 변했는지 읽고, 가상 실험에서는 사용량이 어떻게 달라지는지 확인해 주세요.',
 '근거 두 개를 모두 찾았어요. 조사를 시작할 때 적은 예상이 자료와 맞는지 살펴보고, 그대로 둘지 고칠지 정해 주세요.',
 'AI에게 배출량이 왜 늘었는지 물었더니 두 문장으로 답했어요. 이 답을 설계도에 써도 되는지, 여러분이 찾은 근거로 검토해 주세요.',
 ['설계도의 근거 칸이 모두 찼어요! 우리나라 배출량에는 도시의 건물과 도로에서 나온 양도 들어 있어요. 마침 푸름시가 조사팀에게 도움을 부탁하는 편지를 보냈어요.','푸름시가 여러분의 제안을 실천하려면 자세한 계획이 필요해요. 여기에 쓴 내용으로 3D 도시 초안도 만들 거예요.','여러분의 제안서로 푸름시의 3D 초안을 만들 차례예요. 생각한 모습과 같은지 살펴봐 주세요.'][part]][i];
 return `<div class="lead"><video class="eco" src="eco.mp4" poster="eco.jpg" muted loop playsinline ${Fx.calm()?'':'autoplay'} aria-hidden="true" tabindex="-1"></video><p><b>에코</b>${say}</p><button type="button" class="clip-btn" data-action="clip" aria-label="${titles[i]} 영상 보기 ${clips[i]}"><img src="step-${i+1}.jpg" alt=""><span>▶ 영상 ${clips[i]}</span></button></div>`
}
function panels(i){
 switch(i){
 case 0:return [
  `<div id="chart">${chart()}</div><input aria-label="그래프 연도" type="range" min="1990" max="2024" value="${year}" id="year">
  <p class="source">${names[region]} · 1990~2024년　/　Our World in Data</p>`,
  `<h2>두 해의 배출량을 비교해 보세요.</h2><p>세로축은 한 해 동안 배출한 이산화 탄소의 양이에요. 연도를 바꿔 수치를 읽어 보세요.</p>
  <div class="numbers">${[0,34].map(k=>`<div>대한민국 · ${1990+k}년<strong data-count>${num(MID_DATA.korea[k][1])} <small>백만 톤</small></strong></div>`).join('')}</div>
  ${radios('co2',choices,'2024년 우리나라 배출량은 1990년보다…')}
  ${deep()?radios('extra',choices,'심화　2018년과 비교한 2024년 배출량은…'):''}`];
 case 1:return [
  `<div class="fig-title"><h3>에너지원별 비율</h3>${compare()}</div>
  <div class="key"><i></i>화석 연료 <i></i>저탄소 에너지</div>${readings()}
  <p class="source">${names[region]} · 각 해의 전체 1차 에너지 = 100%　/　Our World in Data</p>
  <hr><div class="fig-title"><h3>가상 실험 · 사용량 비교</h3>${btn('default','처음 조건으로','quiet')}</div>
  <p>가상 도시에서 처음에는 전체 100 중 80%가 화석 연료였어요. 두 막대는 같은 양을 같은 길이로 표시해요.</p>
  <div id="bars">${experiment()}</div>
  <div class="sliders">${[['amount','전체 사용량',50,200,amount],['share','화석 연료 비율(%)',10,100,share]].map(([id,n,min,max,val])=>`<label>${n}<input id="${id}" type="range" min="${min}" max="${max}" value="${val}" step="5"><output>${val}</output></label>`).join('')}</div>`,
  `<h2>비율이 낮아지면 사용량도 줄까요?</h2><p>위 그래프는 실제 자료예요. 아래 가상 실험에서 두 값을 바꾸며 사용량을 비교해 보세요.</p>
  ${radios('mix',['높아졌다','낮아졌다','같았다'],'우리나라의 화석 연료 비율은 1990년에서 2024년 사이에 어떻게 변했나요?')}
  ${radios('amount',['늘었다','줄었다','같았다'],'가상 도시에서 전체가 100에서 150으로, 화석 연료 비율이 80%에서 60%로 변하면 화석 연료 사용량은?')}
  <small>실험 조건을 바꿨다면 ‘처음 조건으로’를 눌러 문제의 값을 확인하세요.</small>`];
 case 2:return [
  `<p class="eyebrow">처음 예상</p><h2>“2024년 우리나라 배출량은<br>1990년보다 ${esc(a.predict)}.”</h2><hr><h3>두 자료에서 확인한 내용</h3>${evidence()}<p>두 해의 비율만으로 실제 화석 연료 사용량을 알 수 있을까요?</p>`,
  `<h2>처음 예상과 자료를 비교해 보세요.</h2>${radios('keep',['유지','수정'],'처음 생각을 유지할까요, 수정할까요?')}
  ${radios('why',['전체 에너지 사용량이 달라지면 비율이 낮아져도 사용량은 늘 수 있다.','화석 연료 비율이 낮아지면 배출량은 반드시 줄어든다.','저탄소 에너지를 조금이라도 쓰면 배출량은 0이 된다.'],'두 결과가 함께 나타날 수 있는 이유를 골라 보세요.')}`];
 case 3:return [
  `<ol class="how"><li>AI가 쓴 문장을 읽어요.</li><li>내가 찾은 근거에 같은 내용이 있는지 찾아요.</li><li>문장마다 알맞은 판단을 골라요.</li></ol>
  <div class="ai-q"><small>AI에게 한 질문</small>우리나라의 이산화 탄소 배출량은 왜 늘었나요?</div>
  <div class="ai-a"><span aria-hidden="true">AI</span><div class="quote"><small>AI의 답</small><p><b>가</b> ${aiLines[0]}</p><p><b>나</b> ${aiLines[1]}</p></div></div>
  <h3>1번과 2번 활동에서 내가 찾은 근거</h3>${evidence()}<small>AI의 답은 수업을 위해 미리 만들어 둔 글이에요.</small>`,
  `<h2>AI가 쓴 두 문장을 근거로 확인할 수 있나요?</h2><p>문장마다 따로 판단해 보세요. 글이 자연스러워도 근거에 없는 내용이라면 자료를 더 찾아야 해요.</p>
  ${radios('qa',judge,`<em class="line-q"><b>가</b> ${aiLines[0]}</em>근거 1, 2에 이 문장과 같은 내용이 있나요?`)}${radios('qb',judge,`<em class="line-q"><b>나</b> ${aiLines[1]}</em>근거 1, 2에 이 문장과 같은 내용이 있나요?`)}
  ${radios('more',['교통 부문 배출량','발전·산업 등 다른 부문 배출량','자동차 등록 대수와 주행 거리','자동차 색상별 판매 순위'],'문장 ‘나’를 검토하는 데 필요한 자료를 모두 고르세요.',true)}
  ${writing('moreText','더 필요한 자료가 있다면 써 보세요. (선택)','위에 없는 자료를 떠올렸다면 자료의 이름과 필요한 까닭을 쓰세요. 비워 두어도 돼요.',2)}`];
 default:return proposal()
 }
}

function step(i){
 if(!Number.isInteger(i)||i<0||i>4)return;
 if(i>next()){note('먼저 '+(next()+1)+'번 '+titles[next()]+' 활동을 기록해 주세요.');return}
 idx=i;region='korea';year=2024;if(i===4){part=openPart();spot=a.place||'학교'}
 drawStep();
 if(!record.done[i]&&!(i===4&&part)&&!seen().includes(i))clip(i);else Fx.play('open')
}
function drawStep(){
 const i=idx;
 const [view,quiz]=panels(i);
 page('step',`<div class="lesson"><div class="section-title"><h1><span>0${i+1}</span> ${titles[i]}</h1><small>${record.level}　/　${times[i]}분</small></div>
 ${lead(i)}${i===4?`<div class="parts">${parts.map((x,p)=>btn('part'+p,(p+1)+' '+x,p===part?'sel':'',p>openPart()?'disabled':p===part?'aria-current="step"':'')).join('')}</div>`:''}
 <div class="columns"><section class="panel figure">${view}</section><form class="panel task">${quiz}
 <div id="result" aria-live="polite"></div></form></div></div>`);result();
 if(viewing()){window.MiddleCity.show($('#city3d'),a.city);cityState()}
}
function result(){
 const done=record.done[idx],last=idx===4;
 if(last&&part<2){$('#result').innerHTML=`<div class="end">${part?btn('part0','← 이전'):'<small>답을 고른 뒤 다음으로 가세요.</small>'}${btn('partnext','다음 →','primary')}</div>`;return}
 $('#result').innerHTML=done?`<div class="feedback"><span class="seal" aria-hidden="true">${last?'제출':'완료'}</span><strong>${last?'제안서를 완성했어요.':'기록을 저장했어요.'}</strong><p>${[
 '우리나라 배출량은 250.5에서 583.7백만 톤으로 늘었어요.'+(deep()?' 2018년 670.2백만 톤과 비교하면 줄었어요. 비교의 시작 연도가 중요해요.':''),
 '화석 연료 비율은 2.6%포인트 낮아졌어요. 가상 도시의 화석 연료 사용량은 80에서 90으로 늘었어요.',
 '비율만 보면 실제 사용량을 알 수 없어요. 전체 에너지 사용량도 함께 살펴야 해요.',
 '문장 ‘가’는 근거 1에서 확인돼요. 문장 ‘나’를 검토하려면 자동차 이용과 관련된 자료를 살펴보고 교통 외에 다른 부문의 배출량 변화도 비교해야 해요.',
 '제안한 방법과 그 이유를 친구에게 설명해 보세요.'][idx]}</p></div>
 <div class="end">${btn('map','맵으로')}${btn(last?'report':'step'+(idx+1),last?'제안서 보기 →':'다음 활동 →','primary')}</div>`:
 `<div class="end"><small>${last?'1번과 2번 활동에서 찾은 근거도 함께 제출돼요.':'답을 고른 뒤 저장하세요.'}</small>${last?btn('part1','← 이전'):''}${btn('save',last?'제안서 제출':'기록 저장','primary',last&&making?'disabled':'')}</div>`
}
const stepFields=i=>[deep()?['co2','extra']:['co2'],['mix','amount'],['keep','why'],['qa','qb','more'],[0,1,2].flatMap(partFields)][i];
function missing(fields){
 const f=fields.find(blank);if(!f)return false;
 note('아직 답하지 않은 항목이 있어요.');Fx.play('no');
 const el=$('[name="'+f+'"]'),box=el?.closest('fieldset,.write');el?.focus();if(box){box.classList.remove('shake');void box.offsetWidth;box.classList.add('shake')}return true
}
function complete(){
 if(idx===4){
  if(making)return note('AI가 초안을 만들고 있어요. 끝나면 제출할 수 있어요.');
  if(openPart()<2){part=openPart();drawStep();missing(partFields(part));return}
  if(!a.city)return note('먼저 3D 도시 초안을 만들어 보세요.')
 }
 if(missing(stepFields(idx)))return;
 record.done[idx]=true;
 if(idx<2)record.evidence=facts.slice(0,Math.max(record.evidence.length,idx+1));
 if(idx===4)record.submittedAt=now();
 save();result();nav();window.MiddleCruise?.saved();$('#result').scrollIntoView({block:'nearest',behavior:'smooth'});
 Fx.play(idx===4?'win':'save');const q=$('#result').getBoundingClientRect();Fx.burst(q.left+q.width/2,Math.min(q.top+20,innerHeight*.7),idx===4?220:90)
}
function report(){
 page('report',`<article class="paper"><p class="eyebrow">NET ZERO CITY　 /　 ${record.level}　 /　 1차시</p>
 <span class="seal" aria-hidden="true">도시 조사팀</span><h1>푸름시의 CO₂ 줄이기 제안서</h1><h2>${esc([a.place,a.policy].filter(Boolean).join(' · '))}</h2>${a.policy2?`<p>함께 할 방법　${esc(a.policy2)}</p>`:''}
 ${[['구체적인 계획',a.plan],['배출량이 줄어드는 까닭',a.reason],['어려운 점과 해결 방법',a.concern]].map(([k,v])=>v?`<h3>${k}</h3><p class="prose">${esc(v)}</p>`:'').join('')}
 ${a.city?`<h3>3D 도시 초안</h3><div id="city3d" class="city3d"></div>${cityLegend}<p class="prose">${esc(a.cityCheck)}</p>`:''}
 ${deep()?`<h3>효과를 확인하는 데 필요한 자료</h3><p class="prose">${esc(a.limit)}</p>`:''}
 <h3>비교한 두 근거</h3>${evidence()}
 <h3>내 생각의 변화</h3><p>처음 예상　${esc(a.predict)}　 /　 ${esc(a.keep)}</p><p>${esc(a.why)}</p>
 <h3>AI 설명을 검토할 때 필요한 자료</h3><p>${esc((a.more||[]).join(' · '))}</p>${blank('moreText')?'':`<p class="prose">${esc(a.moreText)}</p>`}
 <hr><small>${C?.joined()?'위쪽에 표시된 전송 상태를 확인하세요.':'내 기기에 저장했어요. 선생님께 제출하려면 기록 파일을 전달하세요.'}</small>
 <div class="actions">${btn('file','기록 파일 받기','primary')}${btn('print','인쇄 · PDF')}${btn('step4','수정하기')}${btn('map','맵으로')}</div></article>`);
 if(a.city)window.MiddleCity.show($('#city3d'),a.city)
}
function download(){
 const url=URL.createObjectURL(new Blob([JSON.stringify({...record,updatedAt:record.updatedAt||now()},null,2)],{type:'application/json'})),link=document.createElement('a');
 link.download='중학교_넷제로_기록_'+Date.now()+'.json';link.href=url;link.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]');if(!b)return;
 const act=b.dataset.action;
 if(sheet.open&&act!=='file')sheet.close();
 if(act==='partnext'){if(!missing(partFields(part))){part++;drawStep();Fx.play('go')}return}
 if(act.startsWith('part')){part=Math.min(Number(act.slice(4)),openPart());drawStep();return}
 if(act.startsWith('spot')){spot=places[act.slice(4)];$('#town').innerHTML=townMap();$(`[data-action="${act}"]`).focus();return}
 if(/^ask\d$/.test(act))return window.MiddleChat?.open(asks[act.slice(3)]);
 if(act.startsWith('step'))return step(Number(act.slice(4)));
 if(act.startsWith('level')){
  const v=act==='level0'?'기본':'심화';
  if(v!==record.level){
   if(a.predict&&v==='심화'&&(!a.extra||!a.limit)){record.done[0]=!!a.extra&&record.done[0];record.done[4]=false;record.submittedAt=null}
   record.level=v;save();home()
  }return
 }
 if(act.startsWith('year')){$('#year').value=year=Number(act.slice(4));$('#chart').innerHTML=chart();return}
 if(act.startsWith('region')){
  region=act.slice(6);
  if(idx===0)$('#chart').innerHTML=chart();else $('.figure').innerHTML=panels(idx)[0];
  $('.source').textContent=names[region]+(idx?' · 각 해의 전체 1차 에너지 = 100%':' · 1990~2024년')+'　/　Our World in Data';return
 }
 switch(act){
 case 'home':home();break;
 case 'video':dialog('넷제로 시티 · 도입 영상','<video poster="poster.jpg" src="intro.mp4" controls autoplay playsinline></video>');break;
 case 'book':book();break;
 case 'clip':clip(idx);break;
 case 'sound':Fx.toggle();header();break;
 case 'join':C.join();break;
 case 'leave':C.leave();break;
 case 'account':account();break;
 case 'cruise':window.MiddleCruise?.toggle();break;
 case 'cruisehold':window.MiddleCruise?.hold();break;
 case 'makecity':makeCity();break;
 case 'chat':window.MiddleChat?.open();break;
 case 'reset':if(confirm('이 기기에 저장한 개인 활동을 모두 지울까요?')){localStorage.removeItem(personal);location.reload()}break;
 case 'start':predict();break;
 case 'begin':{
  const v=$('input[name="predict"]:checked');if(!v)return note('먼저 예상 하나를 골라 주세요.');
  a.predict=v.value;save();Fx.play('save');showMap();break
 }
 case 'map':showMap();break;
 case 'enter':if(frame.contentWindow?.MiddleMap){frame.focus();frame.contentWindow.MiddleMap.enter()}else note('지도가 열리는 동안 아래 번호로 활동을 시작할 수 있어요.');break;
 case 'default':amount=150;share=60;$('.figure').innerHTML=panels(1)[0];break;
 case 'save':complete();break;
 case 'report':report();break;
 case 'file':download();break;
 case 'print':window.print();break
 }
});
document.addEventListener('input',e=>{
 const el=e.target;
 if(mode!=='step'||!el.closest('.lesson'))return;
 if(el.id==='year'){year=+el.value;$('#chart').innerHTML=chart();return}
 if(el.id==='share'||el.id==='amount'){
  amount=+$('#amount').value;share=+$('#share').value;el.nextElementSibling.textContent=el.value;$('#bars').innerHTML=experiment();return
 }
 if(!el.name)return;
 a[el.name]=el.type==='checkbox'?Array.from(document.querySelectorAll('input[name="more"]:checked'),n=>n.value):el.value;
 if(el.name==='place'){spot=a.place;$('#town').innerHTML=townMap()}
 if(el.name==='policy'){if(a.policy2===a.policy)delete a.policy2;$('#second').innerHTML=second()}
 if(el.name==='policy'||el.name==='policy2')$('#diagram').innerHTML=policyDiagram();
 if(record.done[idx]){const submitted=unsubmit();result();nav();if(submitted&&idx!==4)note('수정한 답을 저장한 뒤 ⑤에서 제안서를 다시 제출하세요.')}
 save()
});
// 자기 생각을 쓰는 칸에는 붙여넣기와 끌어다 놓기를 막는다. 자판의 클립보드 단추처럼 긴 글이 한꺼번에 들어오는 것도 막는다. AI 대화 창은 막지 않는다
function noPaste(e){
 if(!e.target.closest?.('#page textarea'))return;
 if(e.type==='beforeinput'&&!['insertFromPaste','insertFromDrop','insertFromPasteAsQuotation'].includes(e.inputType)&&!(e.inputType==='insertText'&&(e.data||'').length>=20))return;
 e.preventDefault();note('붙여넣기는 할 수 없어요. 내 생각을 직접 써 주세요.')
}
for(const t of ['paste','drop','beforeinput'])document.addEventListener(t,noPaste,true);
// AI 대화(chat.js)에 보낼 지금 화면: 활동 이름, 화면의 문항, 고르거나 쓴 답, 담은 근거. 별명과 출석 번호는 넣지 않는다
const chatNames={predict:'처음 예상(2024년 배출량은 1990년보다)',co2:'2024년 배출량(1990년과 비교)',extra:'2024년 배출량(2018년과 비교)',mix:'우리나라 화석 연료 비율 변화',amount:'가상 도시 화석 연료 사용량',keep:'처음 생각 유지 또는 수정',why:'두 결과가 함께 나타날 수 있는 이유',qa:'가 설명 판단',qb:'나 설명 판단',more:'나를 검토하는 데 필요한 자료',moreText:'더 필요한 자료(직접 씀)',place:'먼저 바꿀 곳',policy:'가장 먼저 할 방법',policy2:'함께 할 방법',plan:'구체적인 계획',concern:'어려운 점과 해결 방법',cityCheck:'3D 초안에서 잘 나타난 점과 고칠 점',reason:'배출량을 줄이는 데 도움이 되는 까닭',limit:'효과를 확인하는 데 더 필요한 자료'};
function chatContext(){
 const text=el=>el.textContent.replace(/\s+/g,' ').trim();
 const line=k=>{const v=a[k],s=Array.isArray(v)?v.join(', '):String(v||'').trim();return s?chatNames[k]+': '+s:''};
 const c={grade:'middle',lesson:1,step:null,title:{home:'시작 화면',predict:'처음 예상',map:'3D 지도',report:'제안서'}[mode]||'',task:'',draft:'',evidence:record.evidence.join('\n')};
 let keys=Object.keys(chatNames);
 if(mode==='predict')c.task=[...document.querySelectorAll('.predict h1,.predict legend')].map(text).join('\n');
 if(mode==='step'){
  c.step=idx;c.title=titles[idx];keys=['predict',...stepFields(idx),...idx===3?['moreText']:[]];if(idx===4)c.evidence+='\n'+townText();
  c.task=[...[...document.querySelectorAll('.lesson .task h2,.lesson .quote p,.lesson .task legend')].map(text),
   ...[...document.querySelectorAll('.lesson .task label.write')].map(l=>l.firstChild.textContent.trim())].filter(Boolean).join('\n');
 }
 c.draft=keys.map(line).filter(Boolean).join('\n');
 return c
}
window.addEventListener('middle-class-change',stateLabel);
(async()=>{
 const classroom=await C.boot();let old;
 if(classroom){key=classroom.key;old=classroom.record}
 else try{old=JSON.parse(localStorage.getItem(personal))}catch{}
 record=C.valid(old)?old:empty();a=record.answers;
 if(!record.updatedAt&&new URLSearchParams(location.search).get('level')==='3')record.level='심화';
 home();
 window.MiddleChat?.setup({note,context:chatContext,change:()=>{header();const el=$('#ask');if(el)el.innerHTML=askBox()}});
 window.MiddleCruise?.setup({note,change:header,showMap,step,report,map:()=>frame.contentWindow?.MiddleMap,
  state:()=>({mode,idx,done:record.done,next:record.done.indexOf(false),predicted:!!a.predict,mapFailed})})
})();

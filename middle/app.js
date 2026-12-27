'use strict';
const $=q=>document.querySelector(q), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const titles=['배출량 읽기','에너지 비율','예상 다시 보기','AI 설명 확인','도시 제안서'];
const times=[7,8,5,6,7], numbers=['①','②','③','④','⑤'];
const unit='백만 톤', names={korea:'대한민국',world:'세계'};
const choices=['증가했다','감소했다','거의 같았다'];
const facts=['대한민국 연간 CO₂ 배출량은 1990년 250.5백만 톤에서 2024년 583.7백만 톤으로 증가했다.','같은 기간 대한민국의 화석 연료 비율은 85.1%에서 82.5%로 낮아졌다.'];
const C=window.MiddleClass, personal='eco-mid1-v1', frame=$('#city'), sheet=$('#sheet');
let key=personal, record, a, mode='home', idx=0, mapLoaded=false, mapFailed=false, place=false, region='korea', year=2024, amount=150, share=60, timer;
const empty=()=>({schema:'middle-nz-v1',updatedAt:null,level:'기본',done:titles.map(()=>false),answers:{},evidence:[],submittedAt:null});
const deep=()=>record.level==='심화';
const now=()=>new Date().toISOString();
const next=()=>{let i=record.done.indexOf(false);return i<0?4:i};
const btn=(action,label,cls='',attrs='')=>`<button type="button" data-action="${action}" class="${cls}" ${attrs}>${label}</button>`;
const ico=`<svg width="31" height="31" viewBox="0 0 36 36" aria-hidden="true"><path fill="#bde888" d="M2 16V5c11 0 15 4 15 14H5zM20 17C20 7 23 3 34 3v7q0 10-14 10zM3 22h14v11H3zM20 23h12v10H20z"/></svg>`;
function note(s){clearTimeout(timer);$('#message').textContent=s;timer=setTimeout(()=>$('#message').textContent='',3800)}
function dialog(title,body){
 if(sheet.open)sheet.close();
 sheet.innerHTML=`<div class="sheet-head"><h2 id="sheet-title">${title}</h2>${btn('close','닫기 ×','quiet')}</div>${body}`;
 sheet.showModal();sheet.scrollTop=0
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
 <div class="tools">${window.MiddleChat?.button()||''}${window.MiddleCruise?.button()||''}${study?`<button class="label" data-action="account" id="connection"></button>${mode==='map'?btn('enter',place?'도시로 나가기':'기록관 바로 입장','green','id="entrance"'):mode==='predict'?'':btn('map','맵으로','green')}${btn('book','자료실','dark')}`:`${btn('video','▷ 도입 영상','dark')}<a href="teacher.html">교사용 ↗</a>`}</div>`;
 stateLabel()
}
function page(name,html=''){
 mode=name;window.MiddleCruise?.reset();header();$('#field').hidden=name!=='map';$('#page').hidden=name==='map';$('#page').innerHTML=html;
 document.body.className='view-'+mode;nav();window.scrollTo(0,0);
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
 <div class="trail">${titles.map((x,i)=>`<div><small>0${i+1}</small>${x}</div>`).join('')}</div>`)
}
function radios(name,opts,label='',many=false){
 return `<fieldset>${label?`<legend>${label}</legend>`:''}<div class="options">${opts.map(x=>`<label><input type="${many?'checkbox':'radio'}" name="${name}" value="${esc(x)}" ${(many?(a[name]||[]).includes(x):a[name]===x)?'checked':''}><span>${x}</span></label>`).join('')}</div></fieldset>`
}
function predict(){
 if(a.predict)return showMap();
 page('predict',`<article class="predict"><p class="eyebrow">처음 예상　 /　 ${record.level}</p>
 <h1>우리나라의 이산화 탄소 배출량은<br class="wide"> 어떻게 달라졌을까요?</h1>
 <p>1990년부터 2024년까지 우리나라가 사용한 전체 에너지 중 화석 연료가 차지하는 비율은 낮아졌어요. 두 해의 연간 이산화 탄소 배출량을 예상해 보세요.</p>
 <form>${radios('predict',choices,'2024년 배출량은 1990년보다…')}<div class="end"><small>예상은 정답과 달라도 괜찮아요.</small>${btn('begin','도시로 들어가기 →','primary')}</div></form></article>`)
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
 <polyline points="${d}" fill="none" stroke="#087462" stroke-linejoin="round" stroke-width="4"/>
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
const policies=['태양광 발전 늘리기','대중교통 이용 늘리기','건물 단열 개선하기','고효율 전기 기기 보급하기'];
const process=[['옥상에 태양광 설치','화석 연료 발전 일부 대체','발전에 쓰는 연료 감소'],['버스 노선 늘리기','자가용 이용 감소','수송 연료 절약'],['창문과 벽의 단열 강화','열의 이동 감소','냉난방 에너지 절약'],['조명을 LED로 교체','같은 밝기에 전기 사용 감소','발전 연료 절약 가능']];
function policyDiagram(){
 const i=policies.indexOf(a.policy);
 return i<0?'방법을 고르면 예상되는 변화를 볼 수 있어요.':`<b>예상되는 변화</b><ol class="flow">${process[i].map(x=>`<li>${x}</li>`).join('')}</ol>`
}
function evidence(){return `<div class="evidence">${facts.map((x,i)=>`<p><b>근거 ${i+1}</b>${x}</p>`).join('')}</div>`}
function writing(id,label,hint){return `<label class="write">${label}<textarea name="${id}" maxlength="420" rows="3" placeholder="${hint}">${esc(a[id])}</textarea></label>`}
function panels(i){
 switch(i){
 case 0:return [
  `<div id="chart">${chart()}</div><input aria-label="그래프 연도" type="range" min="1990" max="2024" value="${year}" id="year">
  <p class="source">${names[region]} · 1990~2024년　/　Our World in Data</p>`,
  `<h2>두 해의 배출량을 비교해 보세요.</h2><p>세로축은 한 해 동안 배출한 이산화 탄소의 양이에요. 연도를 바꿔 수치를 읽어 보세요.</p>
  <div class="numbers">${[0,34].map(k=>`<div>대한민국 · ${1990+k}년<strong>${num(MID_DATA.korea[k][1])} <small>백만 톤</small></strong></div>`).join('')}</div>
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
  `<p class="eyebrow">수업용 AI 답변 예시</p><h2>어디까지 확인할 수 있을까요?</h2>
  <div class="quote"><p><b>가</b> 2024년 우리나라의 연간 CO₂ 배출량은 1990년보다 많습니다.</p><p><b>나</b> 배출량이 늘어난 가장 큰 원인은 자동차 수의 증가입니다.</p></div>
  ${evidence()}<small>미리 작성한 예시입니다.</small>`,
  `<h2>두 문장을 따로 판단해 보세요.</h2>${radios('qa',['확인 가능','추가 자료 필요'],'가　배출량이 더 많다는 설명') }${radios('qb',['확인 가능','추가 자료 필요'],'나　가장 큰 원인이 자동차라는 설명')}
  ${radios('more',['교통 부문 배출량','발전·산업 등 다른 부문 배출량','자동차 등록 대수와 주행 거리','자동차 색상별 판매 순위'],'나를 검토하는 데 필요한 자료를 모두 고르세요.',true)}`];
 default:return [
  `<p class="eyebrow">제안서에 함께 담을 근거</p>${evidence()}<p>이 자료는 우리나라 전체의 변화예요. 우리 도시에 가장 효과적인 방법을 알아내려면 지역 자료도 필요해요.</p>
  <div id="diagram">${policyDiagram()}</div>`,
  `<h2>우리 도시에서는 무엇부터 바꿀까요?</h2>${radios('policy',policies,'도시에서 실천할 방법 한 가지')}
  ${writing('reason','선택한 방법이 배출량을 줄이는 데 어떻게 도움이 될까요?','어디에서 어떤 연료나 에너지를 덜 쓰게 되는지 한 문장으로 설명하세요.')}
  ${deep()?writing('limit','심화　우리 도시에서 효과를 확인하려면 어떤 자료가 더 필요할까요?','자료의 이름과 필요한 이유를 적어 보세요.'):''}
  <small>이름과 연락처 등 개인 정보는 적지 마세요.</small>`]
 }
}

function step(i){
 if(!Number.isInteger(i)||i<0||i>4)return;
 if(i>next()){note('먼저 '+(next()+1)+'번 '+titles[next()]+' 활동을 기록해 주세요.');return}
 idx=i;region='korea';year=2024;
 const [view,quiz]=panels(i);
 page('step',`<div class="lesson"><div class="section-title"><h1><span>0${i+1}</span> ${titles[i]}</h1><small>${record.level}　/　${times[i]}분</small></div>
 <div class="columns"><section class="panel figure">${view}</section><form class="panel task">${quiz}
 <div id="result" aria-live="polite"></div></form></div></div>`);result()
}
function result(){
 const done=record.done[idx],last=idx===4;
 $('#result').innerHTML=done?`<div class="feedback"><strong>${last?'제안서를 완성했어요.':'기록을 저장했어요.'}</strong><p>${[
 '우리나라 배출량은 250.5에서 583.7백만 톤으로 늘었어요.'+(deep()?' 2018년 670.2백만 톤과 비교하면 줄었어요. 비교의 시작 연도가 중요해요.':''),
 '화석 연료 비율은 2.6%포인트 낮아졌어요. 가상 도시의 화석 연료 사용량은 80에서 90으로 늘었어요.',
 '비율만 보면 실제 사용량을 알 수 없어요. 전체 에너지 사용량도 함께 살펴야 해요.',
 '가는 그래프에서 확인돼요. 나를 검토하려면 자동차 이용과 관련된 자료를 살펴보고 교통 외에 다른 부문의 배출량 변화도 비교해야 해요.',
 '제안한 방법과 그 이유를 친구에게 설명해 보세요.'][idx]}</p></div>
 <div class="end">${btn('map','맵으로')}${btn(last?'report':'step'+(idx+1),last?'제안서 보기 →':'다음 활동 →','primary')}</div>`:
 `<div class="end"><small>${last?'두 근거가 자동으로 포함됩니다.':'답을 고른 뒤 저장하세요.'}</small>${btn('save',last?'제안서 제출':'기록 저장','primary')}</div>`
}
const stepFields=i=>[deep()?['co2','extra']:['co2'],['mix','amount'],['keep','why'],['qa','qb','more'],deep()?['policy','reason','limit']:['policy','reason']][i];
function complete(){
 let fields=stepFields(idx);
 for(const f of fields)if(!(Array.isArray(a[f])?a[f].length:String(a[f]||'').trim())){
  note('아직 답하지 않은 항목이 있어요.');$('[name="'+f+'"]').focus();return
 }
 record.done[idx]=true;
 if(idx<2)record.evidence=facts.slice(0,Math.max(record.evidence.length,idx+1));
 if(idx===4)record.submittedAt=now();
 save();result();nav();window.MiddleCruise?.saved();$('#result').scrollIntoView({block:'nearest',behavior:'smooth'})
}
function report(){
 page('report',`<article class="paper"><p class="eyebrow">NET ZERO CITY　 /　 ${record.level}　 /　 1차시</p>
 <h1>우리 도시의 CO₂ 줄이기 제안서</h1><h2>${esc(a.policy)}</h2><p class="prose">${esc(a.reason)}</p>
 ${deep()?`<h3>효과를 확인하는 데 필요한 자료</h3><p class="prose">${esc(a.limit)}</p>`:''}
 <h3>비교한 두 근거</h3>${evidence()}
 <h3>내 생각의 변화</h3><p>처음 예상　${esc(a.predict)}　 /　 ${esc(a.keep)}</p><p>${esc(a.why)}</p>
 <h3>AI 설명을 검토할 때 필요한 자료</h3><p>${esc((a.more||[]).join(' · '))}</p>
 <hr><small>${C?.joined()?'위쪽에 표시된 전송 상태를 확인하세요.':'내 기기에 저장했어요. 선생님께 제출하려면 기록 파일을 전달하세요.'}</small>
 <div class="actions">${btn('file','기록 파일 받기','primary')}${btn('print','인쇄 · PDF')}${btn('step4','수정하기')}${btn('map','맵으로')}</div></article>`)
}
function download(){
 const url=URL.createObjectURL(new Blob([JSON.stringify({...record,updatedAt:record.updatedAt||now()},null,2)],{type:'application/json'})),link=document.createElement('a');
 link.download='중학교_넷제로_기록_'+Date.now()+'.json';link.href=url;link.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]');if(!b)return;
 const act=b.dataset.action;
 if(sheet.open&&act!=='file')sheet.close();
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
 case 'join':C.join();break;
 case 'leave':C.leave();break;
 case 'account':account();break;
 case 'cruise':window.MiddleCruise?.toggle();break;
 case 'cruisehold':window.MiddleCruise?.hold();break;
 case 'chat':window.MiddleChat?.open();break;
 case 'reset':if(confirm('이 기기에 저장한 개인 활동을 모두 지울까요?')){localStorage.removeItem(personal);location.reload()}break;
 case 'start':predict();break;
 case 'begin':{
  const v=$('input[name="predict"]:checked');if(!v)return note('먼저 예상 하나를 골라 주세요.');
  a.predict=v.value;save();showMap();break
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
 if(el.name==='policy')$('#diagram').innerHTML=policyDiagram();
 if(record.done[idx]){const submitted=!!record.submittedAt;window.MiddleCruise?.hold();record.done[idx]=false;record.done[4]=false;record.submittedAt=null;result();nav();if(submitted&&idx!==4)note('수정한 답을 저장한 뒤 ⑤에서 제안서를 다시 제출하세요.')}
 save()
});
// AI 대화(chat.js)에 보낼 지금 화면: 활동 이름, 화면의 문항, 고르거나 쓴 답, 담은 근거. 별명과 출석 번호는 넣지 않는다
const chatNames={predict:'처음 예상(2024년 배출량은 1990년보다)',co2:'2024년 배출량(1990년과 비교)',extra:'2024년 배출량(2018년과 비교)',mix:'우리나라 화석 연료 비율 변화',amount:'가상 도시 화석 연료 사용량',keep:'처음 생각 유지 또는 수정',why:'두 결과가 함께 나타날 수 있는 이유',qa:'가 설명 판단',qb:'나 설명 판단',more:'나를 검토하는 데 필요한 자료',policy:'도시에서 실천할 방법',reason:'배출량을 줄이는 데 도움이 되는 까닭',limit:'효과를 확인하는 데 더 필요한 자료'};
function chatContext(){
 const text=el=>el.textContent.replace(/\s+/g,' ').trim();
 const line=k=>{const v=a[k],s=Array.isArray(v)?v.join(', '):String(v||'').trim();return s?chatNames[k]+': '+s:''};
 const c={grade:'middle',lesson:1,step:null,title:{home:'시작 화면',predict:'처음 예상',map:'3D 지도',report:'제안서'}[mode]||'',task:'',draft:'',evidence:record.evidence.join('\n')};
 let keys=Object.keys(chatNames);
 if(mode==='predict')c.task=[...document.querySelectorAll('.predict h1,.predict legend')].map(text).join('\n');
 if(mode==='step'){
  c.step=idx;c.title=titles[idx];keys=['predict',...stepFields(idx)];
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
 window.MiddleChat?.setup({note,context:chatContext,change:header});
 window.MiddleCruise?.setup({note,change:header,showMap,step,report,map:()=>frame.contentWindow?.MiddleMap,
  state:()=>({mode,idx,done:record.done,next:record.done.indexOf(false),predicted:!!a.predict,mapFailed})})
})();

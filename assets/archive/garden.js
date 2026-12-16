// 1차시 지구 탄소 기록관. 시간은 도시 모형의 상태, 나무는 학습 기록의 상태다.
const ArchiveGarden = (() => {
  'use strict';
  const plots = new WeakMap(), stations = new WeakMap();
  const leaves = ['씨앗', '새싹', '잎이 자란 새싹', '묘목', '어린나무', '꽃이 핀 나무'];
  const records = [
    'CO₂ 그래프에서 두 해의 수치를 찾아 근거로 저장했어요.',
    '에너지 구성을 비교한 결과를 두 번째 근거로 저장했어요.',
    '처음 설명을 유지하거나 수정한 이유를 남겼어요.',
    'AI 설명의 두 주장을 자료에 비추어 판단했어요.',
    '주장과 근거를 연결한 CER 카드를 저장했어요.'
  ];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 700px), (max-height: 540px)');
  let hud, demo = null, refreshIn = 0, compact = narrow.matches;
  const previewTree=MAP_PREVIEW===0 && location.hash.match(/^#tree-([0-5])$/);
  let previewStarted=false;
  function progress() {
    // 입장 횟수와 현재 위치는 기록에 포함하지 않는다. 탐구 화면과 같은 완료 기준을 사용한다.
    const flags = records.map((_,i) => !!S.done[0] || !window.EcoLearningAudit.stepIssue(0,i));
    const evidence = (S.simple?.ev || []).filter(e=>e.l===1);
    return {flags, level: flags.filter(Boolean).length, count: evidence.length ||
      (S.evidence||[]).filter(e=>e.lesson===1 && e.kind==='실제 자료').length};
  }
  function current() {
    const p = progress();
    if (demo !== null) {
      p.flags = p.flags.map((_,i)=>i<demo);
      p.level = demo;
    }
    return p;
  }
  function hint(line) {
    const n = progress().level;
    return line + (n===5 ? ' 앞마당 탐구 나무에 꽃이 피었어요!' :
      ' 기록을 하나씩 남기면 앞마당 탐구 나무가 자라요. 지금은 '+leaves[n]+' 단계예요.');
  }
  function summary() {
    const a = S.simple.l1||{}, card = S.simple.out?.l1||{};
    const ev = (S.simple.ev||[]).filter(e=>e.l===1);
    const rows = [
      ['처음 설명',card['처음 설명'] || a.notice],
      ['처음 설명 다시 보기',card['유지/수정'] || [a.keep,a.revise].filter(Boolean).join(' · ')],
      ['나의 주장',card.Claim || a.claim],['주장에 쓴 근거',card.Evidence],
      ['근거와 주장을 연결한 이유',card.Reasoning || a.reason]
    ];
    return '<section class="story-records" aria-label="내 탐구 기록"><h3>이번 의뢰에 남긴 내 기록</h3>'+
      '<p class="small">내가 작성한 내용을 그대로 보여 줍니다.</p><dl>'+
      rows.filter(([,v])=>v).map(([k,v])=>'<dt>'+k+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl>'+
      (ev.length?'<details><summary>수집한 근거 '+ev.length+'개</summary>'+
        ev.map(e=>'<p>'+esc(e.text)+'</p>').join('')+'</details>':'')+'</section>';
  }

  function plant(outside) {
    const tree = createInquiryTree(THREE,outside);
    tree.root.position.set(-4.5,.025,-2.7);
    tree.root.rotation.y=-.31;
    villageCollider(-5.91,-4.11,-3.09,-1.29,{planter:true});
    const shade=new THREE.Mesh(new THREE.PlaneGeometry(1.85,1.32),
      new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,toneMapped:false,
        vertexShader:'varying vec2 coord;void main(){coord=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'varying vec2 coord;void main(){gl_FragColor=vec4(.04,.1,.08,.36*(1.-smoothstep(.06,1.,dot(coord,coord))));}'
      }));
    shade.rotation.x=-Math.PI/2;
    shade.position.set(-6.68,.035,-3.4);
    shade.visible=false;
    shade.raycast=()=>{};
    outside.add(shade);
    plots.set(outside,{tree,shade,elapsed:0,level:0});
  }
  function station(room,step,marker) {
    const light = new THREE.Mesh(new THREE.RingGeometry(.55,.64,48),
      new THREE.MeshBasicMaterial({color:0xffde74,toneMapped:false}));
    light.position.copy(marker.position);
    light.rotation.x = -Math.PI/2;
    light.visible = false;
    light.raycast = ()=>{};
    room.add(light);
    if (!stations.has(room)) stations.set(room,[]);
    stations.get(room)[step] = light;
  }

  function weather() {
    const hour = worldEnvironment.minutes % 1440 / 60;
    const i = WORLD_LIGHT_KEYS.findIndex((k,j)=>hour>=k.hour && hour<WORLD_LIGHT_KEYS[j+1]?.hour);
    const a = WORLD_LIGHT_KEYS[i], b = WORLD_LIGHT_KEYS[i+1];
    const t = THREE.MathUtils.smoothstep(hour,a.hour,b.hour);
    const night = 1-THREE.MathUtils.smoothstep(THREE.MathUtils.lerp(a.power,b.power,t),.18,.7);
    const sunlight = Math.max(0,Math.sin((hour-6)*Math.PI/12));
    // 수업용 하루 주기. 표시한 바람의 세기가 풍차와 구름을 함께 움직인다.
    const wind = .5+.28*Math.sin((hour-10)*Math.PI/6)+.12*Math.sin((hour-2)*Math.PI/4);
    return {hour,night,sunlight,wind};
  }
  function makeHud() {
    hud = document.createElement('aside');
    hud.className='archive-hud';
    hud.setAttribute('aria-label','도시 환경과 탐구 나무');
    hud.innerHTML=`
      <button type="button" class="archive-top" aria-controls="archive-details">
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true">
          <path d="M12 21v-4C12 10 5 10 3 10c0 5 3 8 9 8m0-4C12 7 15 4 21 4c0 6-2 10-9 10"/>
        </svg>
        <span class="archive-title">도시 환경 <small>모형</small></span>
        <time></time><b class="archive-short"></b><i aria-hidden="true"></i>
      </button>
      <div id="archive-details">
        <dl>
          <dt>햇빛</dt><dd data-light></dd><dt>바람</dt><dd data-wind></dd>
          <dt>가로등</dt><dd data-lamps></dd>
        </dl>
        <div class="archive-growth" aria-live="polite"><b data-leaf></b><b data-count></b></div>
        <div class="archive-pips" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
        <div class="archive-actions"><button type="button" data-clock>시간 설정</button><button type="button" data-focus>나무 보기</button></div>
      </div>`;
    $('.world').append(hud);
    hud.querySelector('.archive-top').onclick=()=>collapse(!compact);
    hud.querySelector('[data-clock]').onclick=()=>{
      if(narrow.matches)collapse(true);
      worldEnvironmentSettings();
    };
    document.addEventListener('pointerdown',e=>{
      if(narrow.matches&&!compact&&!hud.contains(e.target))collapse(true);
    },true);
    hud.querySelector('[data-focus]').onclick=()=>focus();
    narrow.addEventListener('change',()=>{
      collapse(narrow.matches);
      if(opening?.garden)opening.garden.collapse=narrow.matches;
    });
    collapse(compact);
    const controls = document.createElement('div');
    controls.className = 'garden-controls';
    controls.innerHTML=`<div role="group" aria-label="도시 시간">`+
      ['아침','낮','노을','밤'].map((title,i)=>'<button type="button" data-hour="'+[9,13,18,22][i]+'">'+title+'</button>').join('')+'</div>'+
      (MAP_PREVIEW===null?'':'<div role="group" aria-label="탐구 나무 시연"><button type="button" data-demo="-1">내 기록</button>'+
        leaves.map((name,i)=>'<button type="button" data-demo="'+i+'" aria-label="'+i+'단계 '+name+'" title="'+name+'">'+i+'</button>').join('')+'</div>');
    $('#opening').append(controls);
    controls.onclick=e=>{
      const btn=e.target.closest('button');
      if (!btn || !opening?.garden) return;
      if (btn.hasAttribute('data-hour')) {
        worldEnvironment.minutes=Math.floor(worldEnvironment.minutes/1440)*1440+Number(btn.dataset.hour)*60;
        storeWorldEnvironment();
        applyWorldLighting();
        paintWorldClock();
      } else if (MAP_PREVIEW!==null && btn.hasAttribute('data-demo')) {
        demo = btn.dataset.demo==='-1'?null:Number(btn.dataset.demo);
      }
      refreshIn=0;
      caption();
    };
  }
  function collapse(value) {
    compact=value;
    hud.querySelector('.archive-top').setAttribute('aria-expanded',String(!compact));
    hud.querySelector('#archive-details').hidden=compact;
  }
  function put(root,sel,str) {
    const el=root.querySelector(sel);
    if(el.textContent!==str)el.textContent=str;
  }
  function paint(p,w) {
    const {hour,night,wind,sunlight}=w;
    const light = hour<6||hour>=19.5?'없음':hour>=17?'노을':hour<10?'아침 햇빛':sunlight>.8?'한낮의 햇빛':'오후 햇빛';
    put(hud,'time',worldTimeText());
    put(hud,'[data-light]',light);
    put(hud,'[data-wind]',wind<.34?'약함':wind<.65?'보통':'강함');
    put(hud,'[data-lamps]',night>.8?'켜짐':night<.02?'꺼짐':hour<12?'꺼지는 중':'켜지는 중');
    put(hud,'[data-leaf]',leaves[p.level]);
    put(hud,'[data-count]',p.level+' / 5');
    put(hud,'.archive-short',p.level+'/5');
    hud.querySelectorAll('.archive-pips i').forEach((node,i)=>node.classList.toggle('lit',p.flags[i]));
    hud.querySelector('.archive-top').setAttribute('aria-label','도시 환경 모형 '+worldTimeText()+' · '+leaves[p.level]+' '+p.level+'/5 · '+(compact?'펼치기':'접기'));
    if(opening?.garden){
      const period = hour<6||hour>=20?22:hour<10?9:hour<17?13:18;
      $('#opening').querySelectorAll('[data-hour]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.hour===period)));
      $('#opening').querySelectorAll('[data-demo]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.demo===(demo??-1))));
    }
  }

  function tourStop() {
    return {p:[-7.35,2.55,3.5],l:[innerWidth>700?-5.34:-4.5,1.18,-2.7],kicker:'앞마당',title:'탐구 나무',
      text:'탐구 기록을 남길 때마다 씨앗이 한 단계씩 자라요. 도시 환경에서 ‘나무 보기’를 누르면 실내에서도 볼 수 있어요.',pins:[]};
  }
  function focus(final=false) {
    const outside=archiveReturn?.city||city;
    if (S.lesson!==0 || !plots.has(outside) || rpgBlocked()) return false;
    return openingStart({replay:true,garden:{outside,final,shot:tourStop(),sprites:[]}});
  }
  function caption() {
    const {flags,level,count}=current(), simulate=demo!==null;
    const last=flags.lastIndexOf(true);
    const line=last===-1?'기록관에서 두 해의 CO₂ 수치를 비교해 보세요. 첫 근거를 저장하면 싹이 터요.':
      window.NZSimple?.active?records[last]:'기록관에서 탐구 기록을 남겼어요.';
    put($('#opening'),'.opening-kicker',(simulate?'나무 시연':'탐구 기록')+'  '+level+' / 5'+(simulate?'':'   ·   모은 근거 '+count+'개'));
    put($('#opening'),'.opening-card strong',leaves[level]);
    put($('#opening'),'.opening-card p',line+(level===5?' 도시의 배출량을 줄이려면 어떤 선택을 해야 할까요?':''));
    put($('#opening'),'#opening-next',opening.garden.final?'다음 이야기':'탐구로 돌아가기');
  }
  function enter(o) {
    const g=o.garden;
    if(!hud) makeHud();
    g.collapse=compact || narrow.matches;
    collapse(narrow.matches);
    if(archiveRoom)archiveRoom.visible=false;
    g.outside.visible=true;
    for(const child of g.outside.children) if(child.isSprite&&child.visible){
      g.sprites.push(child);
      child.visible=false;
    }
    document.body.classList.add('tree-view');
    const plot=plots.get(g.outside), level=current().level;
    if (level>0&&!o.still)plot.tree.update(level-1,plot.elapsed,0,0,true);
    refreshIn=0;
    applyWorldLighting();
    caption();
  }
  function close(g) {
    demo=null;
    refreshIn=0;
    document.body.classList.remove('tree-view');
    collapse(narrow.matches || g.collapse);
    g.sprites.forEach(sprite=>sprite.visible=true);
    if(g.eco){
      plots.get(g.outside).shade.visible=false;
      g.eco.position.copy(g.position);
      g.eco.rotation.y=g.yaw;
    }
    if(archiveRoom){
      archiveRoom.visible=true;
      g.outside.visible=false;
    }
    player.visible=cameraMode!=='first';
    applyWorldLighting();
    $('#world-canvas').focus();
    const p=S.mapReturn;
    if (g.final && p?.pendingScene && !storySeen(p.pendingScene) && storyShow([p.pendingScene])) {
      delete p.pendingScene;
      save();
    }
  }
  function frameShot(o) {
    player.visible=false;
    const g=o.garden;
    if (!g.eco) {
      const eco=g.outside.children.find(el=>el.userData.lessonModel==='eco-guide');
      if(eco){
        g.eco=eco;
        plots.get(g.outside).shade.visible=true;
        g.position=eco.position.clone();
        g.yaw=eco.rotation.y;
        eco.position.set(-6.68,0,-3.4);
        eco.rotation.y=-.16;
      }
    }
    // 앞마당으로 시선만 옮긴다. 플레이어의 좌표와 실내 이동 경로는 바뀌지 않는다.
    const vertical=camera.aspect<.88;
    const widthFit=Math.max(0,5.06/camera.aspect-6.58);
    const dolly=o.still?0:1.05*(1-THREE.MathUtils.smootherstep(o.time,0,1.55));
    const distance=6.58+widthFit+dolly+(innerHeight<=540?1.45:vertical?.48:0);
    camera.position.set(-5.28-distance*.305,2.25,-2.95+distance*.952);
    camera.lookAt(-5.28,vertical?(innerHeight<660?1.1:1.73):innerHeight<=540?.83:1.37,-2.95);
    if(camera.view?.enabled)camera.clearViewOffset();
    camera.updateMatrixWorld();
  }

  function tick(dt) {
    if(!rpgReady || document.hidden)return;
    const outside=archiveReturn?.city||city;
    const plot=S.lesson===0&&plots.get(outside);
    if(!plot){
      if(hud)hud.hidden=true;
      return;
    }
    if(!hud)makeHud();
    if(previewTree&&!previewStarted&&!rpgBlocked()){
      previewStarted=true;
      demo=Number(previewTree[1]);
      if(!focus())demo=null;
    }
    const g=opening?.garden, blocked=!g&&rpgBlocked();
    if(hud.hidden!==blocked)hud.hidden=blocked;
    if(g)frameShot(opening);
    const w=weather();
    refreshIn-=dt;
    if (refreshIn<=0 || plot.room!==city) {
      const p=current();
      plot.level=p.level;
      plot.room=city;
      paint(p,w);
      stations.get(city)?.forEach((light,i)=>light.visible=p.flags[i]);
      refreshIn=.22;
    }
    if (archiveRoom?.visible && archiveRefs?.animate && !g) {
      archiveRefs.animate(blocked?0:dt,w,motion.matches);
    }
    if(!outside.visible)return;
    const step=blocked||motion.matches?0:dt;
    plot.elapsed+=step;
    plot.tree.update(plot.level,plot.elapsed,step,w.night,motion.matches);
    if(!plot.sky)plot.sky=createArchiveSky(THREE,outside);
    plot.sky.update({...w,dt:step,reducedMotion:motion.matches,water:worldEnvironment.water});
  }

  return {plant,station,tick,focus,enter,close,hint,summary,tourStop,treePreview:!!previewTree};
})();

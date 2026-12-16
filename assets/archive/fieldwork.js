// 지구 탄소 기록관의 안내 대화와 실내 에너지 전시
const ArchiveField = (() => {
  'use strict';
  function questions(who) {
    const guide=who==='eco';
    const items=guide ? [
      ['두 해는 어떻게 골라요?', '서로 다른 해라면 어느 해든 좋아요. 멀리 떨어진 두 해를 비교한 다음 이웃한 두 해도 살펴보세요. 같은 방향으로 변했나요?'],
      ['비율이 줄면 사용량도 줄까요?', '전체가 100일 때의 80%와 전체가 200일 때의 60%를 비교해 보세요. 비율과 실제 양은 어떻게 달라지나요? 전체 에너지 사용량 자료도 필요할까요?'],
      ['AI 설명을 어떻게 확인해요?', '숫자를 말하는 부분과 원인을 설명하는 부분을 따로 읽어 보세요. 각각을 확인하려면 어떤 자료가 필요할까요?']
    ] : [
      ['넷제로가 무슨 뜻인가요?', '먼저 온실가스 배출을 최대한 줄여요. 그 뒤에도 남는 배출량과 대기에서 제거한 양이 균형을 이뤄 순배출량이 0이 되는 상태를 넷제로라고 해요.'],
      ['저탄소 에너지는 모두 재생에너지인가요?', '이 자료에서 저탄소 에너지는 태양광·풍력·수력 같은 재생에너지와 원자력을 합친 값이에요. 원자력은 여기에 포함되지만 재생에너지는 아니에요.'],
      ['창가의 발전 모형은 어떻게 읽나요?', '도시 모형의 바람이 강해지면 날개가 빨리 돌고 햇빛이 강해지면 태양광 표시등이 밝아져요. 밤에도 바람이 분다면 어떤 차이가 보일까요?']
    ];
    return '<section class="archive-ask"><h3>'+(guide?'에코':'서하')+'에게 물어보기</h3>'+
      items.map(([q,a])=>'<details name="archive-ask"><summary>'+q+'</summary><p>'+a+'</p></details>').join('')+'</section>';
  }
  function originalTips(id) {
    if (id!=='energy') return '<p class="small">원본에서 World(세계) 또는 South Korea(대한민국)를 고르고 같은 두 해를 찾아보세요. 단위가 t이면 1,000,000으로 나눠 백만 tCO₂로 바꿔요.</p>';
    return '<details class="archive-source-tips" open><summary>영어 그래프 따라 읽기</summary><ol>'+
      '<li><b>World</b>(세계) 또는 <b>South Korea</b>(대한민국)를 고르고 수업에서 비교한 두 해를 찾아요.</li>'+
      '<li><b>Metric</b>에서 <b>Share of primary energy</b>(전체 1차에너지 중 비율)를 골라요.</li>'+
      '<li><b>Source</b>를 <b>Low-carbon energy</b>(저탄소 에너지)와 <b>Fossil fuels</b>(화석연료)로 바꿔 같은 해의 비율을 비교해요.</li></ol></details>';
  }
  // 대화 지점은 인물보다 한 걸음 앞에 있다. 이동과 자동 길찾기에 같은 경계를 쓴다.
  function reserve(t, obstacles) {
    const {markX:x,markZ:z}=t;
    const r=t.kind==='guide'?.43:.39;
    const b=new THREE.Box3(new THREE.Vector3(x-r,-1,z-r),new THREE.Vector3(x+r,2.4,z+r));
    b.person=true;
    obstacles.push(b);
  }
  function near(t,x,z) {
    const approach=Math.hypot(x-t.x,z-t.z);
    if(S.lesson!==0 || (t.kind!=='npc'&&t.kind!=='guide'))return approach;
    const d=Math.hypot(x-t.markX,z-t.markZ);
    return Math.min(d,approach);
  }

  // 지나가는 주민과 마주치면 주민이 통로의 빈 쪽으로 비켜선다.
  // 자동 이동을 시작할 때 정지한 주민도 우회한다. 출발점이 모서리에 걸리면 경계를 줄인다.
  function routeObstacles(start) {
    const actors=city?.userData.townLife?.actors;
    if(S.lesson!==0 || !actors?.length)return plazaObstacles;
    return plazaObstacles.concat(actors.map(({group:{position:p}})=>{
      const r=Math.min(.56,Math.max(.02,Math.max(Math.abs(p.x-start.x),Math.abs(p.z-start.z))-.36));
      return new THREE.Box3(new THREE.Vector3(p.x-r,-1,p.z-r),new THREE.Vector3(p.x+r,2.4,p.z+r));
    }));
  }
  function walkingPath() {
    if(!rpgWalk||S.lesson!==0)return [];
    return [{width:2.08,points:[player.position,rpgWalk,...(rpgWalk.points||[])].map(p=>[p.x,p.z])}];
  }
  function canPass(x,z) {
    if(archiveRoom||S.lesson!==0)return true;
    const actors=city.userData.townLife?.actors;
    return !actors?.some(({group:{position:p}})=>{
      const d=(p.x-x)**2+(p.z-z)**2;
      return d<.78**2 && d<(p.x-player.position.x)**2+(p.z-player.position.z)**2;
    });
  }
  function giveWay(actor,dt) {
    const g=actor.group, a=g.position, dx=a.x-player.position.x,dz=a.z-player.position.z;
    const dist=Math.hypot(dx,dz);
    if (dist>2.45) return false;
    if (rpgWalk||!pressed.size) return false;
    const tx=Math.sin(player.rotation.y);
    const tz=Math.cos(player.rotation.y);
    const len=Math.hypot(tx,tz)||1, side=(dx*tz-dz*tx)/len;
    if (Math.abs(side)>1.03 || (tx*dx+tz*dz)/len<0) return false;
    for(const sign of [side>=0?1:-1,side>=0?-1:1]){
      const x=a.x+sign*tz/len*dt*4.9, z=a.z-sign*tx/len*dt*4.9;
      if(!townPointFree(x,z,.42)||Math.hypot(x-player.position.x,z-player.position.z)<.78)continue;
      if(city.userData.townLife.actors.some(o=>o!==actor&&o.group.position.distanceToSquared({x,y:0,z})<.73**2))continue;
      if(!townSegmentFree([x,z],actor.path[actor.next],.42))continue;
      g.position.set(x,0,z);
      g.rotation.y=Math.atan2(sign*tz,-sign*tx);
      return true;
    }
    return false;
  }

  function install(room,host,guide) {
    const wheel=new THREE.Group();
    const plaque=(x,text)=>{
      const board=assetCaption(text,2.12,.42);
      board.position.set(x,1.75,-7.08);
      room.add(board);
    };
    // 실제 도시 모형과 같은 시각과 풍속을 읽는 두 전시. 발전량을 추정하지 않는다.
    for(const x of [-3,3]){
      cozyBox(2.24,2.12,.13,x,2.76,-7.33,'#244d51',room,.07);
      cozyBox(2.26,.1,.45,x,1.55,-7.19,'#b78c69',room,.04);
    }
    plaque(-3,'바람과 풍력 발전');
    plaque(3,'햇빛과 태양광 발전');
    wheel.position.set(-3,2.87,-7.05);
    room.add(wheel);
    cozyBox(.105,.96,.13,-3,2.47,-7.17,'#cde3dd',room,.025);
    for(let i=0;i<3;i++){
      const arm=new THREE.Group();
      arm.rotation.z=i*2*Math.PI/3;
      wheel.add(arm);
      cozyBox(.106,.66,.07,0,.4,0,'#fffae7',arm,.028);
      cozyBox(.106,.13,.074,0,.69,0,'#ed9a42',arm,.022);
    }
    cozyOval(-3,2.87,-6.98,.15,.15,.09,'#ffc973',room);
    const cells=[];
    for(let i=0;i<4;i++)for(let j=0;j<2;j++){
      const cell=cozyBox(.39,.35,.08,2.34+.44*i,2.48+.4*j,-7.18,'#397fb5',room,.015);
      cell.material=cell.material.clone();
      cell.material.emissive.setHex(0x377bc0);
      cells.push(cell);
    }
    const bar=cozyBox(1.74,.1,.1,3,3.36,-7.14,'#ffe394',room,.022);
    bar.material=bar.material.clone();
    bar.material.emissive.setHex(0xffcc52);
    let clock=0;
    return (dt,weather,still)=>{
      if(!still){clock+=dt;wheel.rotation.z-=dt*weather.wind*2.5;}
      const sun=weather.sunlight*(1-weather.night);
      for(const cell of cells)cell.material.emissiveIntensity=sun*.65;
      bar.material.emissiveIntensity=sun*1.65;
      bar.scale.x=Math.max(.012,sun);
      bar.position.x=2.13+.87*bar.scale.x;
      if(!guide.parent)guide=room.children.find(o=>o.userData.lessonModel==='eco-guide')||guide;
      guide.position.y=still?0:.06+.055*Math.sin(clock*1.63);
      const dx=player.position.x-host.position.x,dz=player.position.z-host.position.z;
      if(still)host.rotation.y=Math.PI;
      else{
        const yaw=Math.hypot(dx,dz)<3.3?Math.atan2(dx,dz):Math.PI+.13*Math.sin(clock*.65);
        host.rotation.y+=Math.atan2(Math.sin(yaw-host.rotation.y),Math.cos(yaw-host.rotation.y))*Math.min(1,dt*5);
      }
    };
  }
  return {questions,originalTips,reserve,near,routeObstacles,walkingPath,canPass,giveWay,install};
})();

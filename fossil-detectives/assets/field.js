// 사건마다 고를 수 있는 질문. 학생 기록을 읽어 채점하거나 다른 곳으로 보내지 않는다.
const FossilField = (() => {
  'use strict';
  const questions = [
    null,
    [
      ['그래프에서 어디부터 볼까요?', '가로축을 따라 과거에서 현재로 읽어 보세요. 세로축은 무엇을 세었나요? 선이 내려가기 직전과 직후의 높이를 비교해 보세요.'],
      ['값이 줄어든 이유도 그래프에서 알 수 있나요?', '먼저 선이 내려간 구간을 찾으세요. 그 이유를 설명하려면 같은 시기의 지층이나 화석에서 단서를 더 찾아야 해요.'],
      ['두 가설이 모두 그럴듯하면 어떻게 하죠?', '가설마다 예상되는 흔적을 하나씩 꼽아 보세요. 그중 한 가설로만 설명하기 쉬운 흔적이 있는지 자료에서 찾아보세요.']
    ],
    [
      ['발자국과 복원 그림은 어떻게 비교하죠?', '만들어진 때를 생각해 보세요. 생물이 살아 있을 때 남긴 흔적인지, 나중에 누군가 해석을 덧붙여 만든 것인지 살펴보세요.'],
      ['100cm 띠는 어떻게 읽나요?', '띠 전체를 지구의 역사로 보세요. 어느 시대가 가장 길어야 할까요? 각 시대가 차지하는 비율을 띠의 길이와 비교해 보세요.'],
      ['화석마다 알려 주는 정보가 다른가요?', '살았던 기간과 서식 환경을 나눠 보세요. 지층의 시기를 비교하려면 어떤 정보가 필요할까요? 당시의 수온을 알고 싶을 때도 같은 정보가 필요할까요?']
    ],
    [
      ['관찰과 추론을 어떻게 구별하죠?', '사진에서 손가락으로 짚을 수 있는 특징을 골라 보세요. 그 특징을 보고 떠올린 생활 모습은 어떤 근거가 더 있어야 확인할 수 있을까요?'],
      ['표본을 그릴 때 무엇을 살펴볼까요?', '먼저 바깥 윤곽을 잡고, 주름이나 마디가 어디에서 어떻게 반복되는지 표시해 보세요. 보이지 않는 부분은 비워 두어도 돼요.'],
      ['복원 모형의 색도 근거로 쓸 수 있나요?', '화석 사진과 복원 모형을 나란히 놓고 비교해 보세요. 색을 정할 때 어떤 자료를 참고했는지도 확인해야 해요.']
    ],
    [
      ['이전 사건에서 어떤 기록을 가져올까요?', '두 시대의 경계를 하나 고르세요. 그 경계의 앞뒤를 비교할 수 있는 환경 자료와 생물 자료를 수사 기록에서 찾아보세요.'],
      ['환경과 생물의 변화를 어떻게 연결하죠?', '환경이 달라지면 생물에게 필요한 조건은 어떻게 바뀔까요? 그 조건과 관련된 화석이나 지층의 단서를 찾아보세요.'],
      ['친구의 설명에 어떤 질문을 하면 좋을까요?', '근거가 궁금한 부분을 하나 골라 “어느 자료의 어떤 부분을 보고 그렇게 생각했나요?”라고 물어보세요.']
    ]
  ];

  function ask(node) {
    if (node === 6) return;
    const box = document.createElement('section');
    box.id='field-questions';
    box.setAttribute('aria-label','질문 고르기');
    const caption=document.createElement('h3');
    caption.textContent=(node<0?'현장 조사원':'ECHO')+'에게 물어보기';
    box.append(caption);
    const list = questions[chapter];
    // 해당 탐구에 가까운 질문을 먼저 놓고, 선택과 답변은 한 곳에 둔다.
    const order = [[0,2,2,1],[0,1,2,2],[0,1,2,2],[0,1,2,1]];
    const first=order[chapter-1][node<2?activeStep():node-2]??0;
    for (const [label,reply] of [list[first],...list.filter((_,i)=>i!==first)]) {
      const item=document.createElement('details');
      const q=document.createElement('summary');
      const a=document.createElement('p');
      q.textContent=label;
      a.textContent=reply;
      item.append(q,a);
      box.append(item);
      item.addEventListener('toggle',()=>{
        if(!item.open || !$('npc').open) return;
        for(const other of box.querySelectorAll('details[open]')) if(other!==item)other.open=false;
        const parent=box.parentElement;
        if(!parent)return;
        const limits=parent.getBoundingClientRect(), bounds=item.getBoundingClientRect();
        if(bounds.bottom>limits.bottom)parent.scrollTop+=bounds.bottom-limits.bottom+6;
        else if(bounds.top<limits.top)parent.scrollTop+=bounds.top-limits.top-6;
      });
    }
    $('npcNote').after(box);
  }

  function researcher() {
    const step=activeStep(), file=CHAPTERS[chapter];
    $('npcTitle').textContent='현장 조사원';
    $('npcRole').textContent=file.place;
    $('npcText').textContent='사건을 조사하다가 궁금해진 점이 있나요?';
    $('npcNote').textContent=step<0?'탐구를 모두 마쳤어요. 시간 관문에서 기록을 확인해 보세요.':
      state.accepted[chapter]?'다음 탐구는 「'+file.steps[step]+'」예요.':'ECHO에게서 사건 파일을 받으면 조사를 시작할 수 있어요.';
    $('npcAction').textContent=state.accepted[chapter]?'다음 장소로':'ECHO에게 가기';
    $('npcAction').onclick=()=>{closeDialog('npc');goNode(currentTarget());};
  }

  // 가운데는 자동 이동 통로로 남기고, 조사원은 탐사로 한쪽에서 왕복한다.
  const personalSpace=1.02;
  const gap=(x,z,p)=>Math.hypot(x-p.x,z-p.z);
  function actorPosition(w,t) {
    const lane=w.lane;
    const f=t*(lane.length-1), i=Math.min(lane.length-2,Math.floor(f));
    const p=lane[i],q=lane[i+1];
    w.probe.copy(p).lerp(q,f-i);
    w.angle=Math.atan2((q.x-p.x)*w.dir,(q.z-p.z)*w.dir);
    return w.probe;
  }
  function anchor() {
    // 자동 경로가 여러 갈래로 갈라지는 ECHO 앞은 각 사건의 길 모양에 맞춰 자리를 잡는다.
    const center=navNodes[1];
    for(const [dx,dz] of [[-1.6,-1.8],[0,-2.5],[2.5,0],[-2.6,0],[1.8,2]]){
      const x=center.x+dx,z=center.z+dz;
      if(navSamples.some(s=>gap(x,z,s.p)<1.6))continue;
      echo.position.set(x,center.y,z);
      break;
    }
    if (player.position.distanceTo(echo.position)<personalSpace) player.position.copy(center);
    echo.rotation.y=Math.atan2(center.x-echo.position.x,center.z-echo.position.z);
    walkers.forEach((w,j)=>{
      const pts=w.path;
      w.lane=pts.map((p,i)=>{
        const d=pts[Math.min(i+1,pts.length-1)].clone().sub(pts[Math.max(0,i-1)]);
        const f=(j%2===0?1:-1)*1.45/Math.max(.01,Math.hypot(d.x,d.z));
        return V(p.x+d.z*f,p.y,p.z-d.x*f);
      });
      w.probe=V();
      w.edge=Math.min(.31,7/(pts.length-1));
      w.t=w.edge+(1-2*w.edge)*(j+.5)/4;
      if(actorPosition(w,w.t).distanceTo(player.position)<1.2)w.t=w.t<.5?1-w.edge:w.edge;
      w.g.position.copy(actorPosition(w,w.t));
      w.g.rotation.y=w.angle;
    });
  }
  function touches(x,y,z,actor) {
    const p=actor.position;
    return Math.abs(p.y-y)<1.95 && gap(x,z,p)<personalSpace;
  }
  function blockedByPerson(x,y,z) {
    return touches(x,y,z,echo)||walkers.some(w=>touches(x,y,z,w.g));
  }
  function nearby(place) {
    if(autoRoute.length||place && place.d<3)return place;
    let best=place;
    walkers.forEach((w,i)=>{
      const d=player.position.distanceTo(w.g.position);
      if (d<1.9 && (!best||d<best.d)) best={node:-i-1,d};
    });
    return best;
  }
  // 길 밖에서 자동 이동을 재개할 때도 첫 구간이 인물을 가로지르지 않도록 한다.
  function sidestep() {
    const p=player.position,q=autoRoute[0],dx=q.x-p.x,dz=q.z-p.z;
    const distance=Math.hypot(dx,dz);
    if(distance<.05)return;
    const tx=dx/distance,tz=dz/distance;
    for (const actor of [echo,...walkers.map(w=>w.g)]) {
      const a=actor.position;
      if(Math.abs(a.y-p.y)>1.95)continue;
      const cross=(p.z-a.z)*tx-(p.x-a.x)*tz;
      const along=(a.x-p.x)*tx+(a.z-p.z)*tz;
      if(along<=0||along>=distance||Math.abs(cross)>=personalSpace)continue;
      const side=(cross<0?-1:1)*1.47;
      if(along>3.6)continue;
      const bend=offset=>{
        const x=a.x-tz*side+tx*offset,z=a.z+tx*side+tz*offset;
        return V(x,surface(x,z)?.y??a.y,z);
      };
      autoRoute.unshift(bend(-1.15),bend(1.15));
      return;
    }
  }
  function face(g,target,dt){
    const desired=Math.atan2(target.x-g.position.x,target.z-g.position.z);
    const delta=desired-g.rotation.y;
    g.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*6);
  }
  function animate(dt) {
    if(!state.settings.motion)return;
    const p=player.position;
    for(const w of walkers) {
      const d=p.distanceTo(w.g.position);
      const waiting=d<(autoRoute.length?4.3:1.85);
      if(waiting)face(w.g,p,dt);
      else {
        w.t+=dt*w.speed*w.dir;
        if(w.t>=1-w.edge){w.t=1-w.edge;w.dir=-1;}
        if(w.t<=w.edge){w.t=w.edge;w.dir=1;}
        w.g.position.copy(actorPosition(w,w.t));
        w.g.rotation.y=w.angle;
      }
      animatePerson(w.g,clock,!waiting);
    }
    const near=echo.position.distanceTo(p)<6;
    face(echo,near?p:navNodes[1],dt);
    const arm=echo.userData.arms[0];
    arm.rotation.z+=((near?-2.18+.27*Math.sin(clock*4.2):-.12)-arm.rotation.z)*Math.min(1,dt*6);
    arm.rotation.x=Math.sin(clock*.6)*.12;
    const scan=world.userData.fieldScan;
    if(scan)scan.position.x=Math.sin(clock*.92)*1.85;
  }

  // 현재 조사할 전시대 한 곳의 자료 위를 판독기가 훑는다. 표본과 관측값은 그대로 둔다.
  function table(x,y,z,angle,step) {
    if(step!==activeStep())return;
    const stand=new T.Group(), scanner=new T.Group();
    stand.position.set(x,y,z);
    stand.rotation.y=angle;
    world.add(stand);
    stand.add(scanner);
    world.userData.fieldScan=scanner;
    const geo=geometry('box');
    const strip=new T.MeshBasicMaterial({color:0x9af0d6,toneMapped:false});
    const glow=new T.MeshBasicMaterial({color:0x96fadc,transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide});
    owned.push(strip,glow);
    const add=(parent,mat,x,y,z,w,h,d)=>{
      const object=new T.Mesh(geo,mat);
      object.position.set(x,y,z);
      object.scale.set(w,h,d);
      parent.add(object);
    };
    const body=material('#30575a','metal');
    add(stand,body,0,1.88,1.04,4.8,.13,.14);
    add(scanner,body,0,2.31,1.04,.18,.99,.16);
    add(scanner,body,0,2.77,.32,.25,.16,1.62);
    add(scanner,strip,0,2.68,.30,.14,.05,1.54);
    add(scanner,glow,0,2.26,.30,.04,.78,1.54);
  }


  // 인물 바로 앞에 멈추면 두 얼굴이 포개지지 않도록 뒤따르는 카메라만 옆으로 비킨다.
  // 직접 조작하는 방향과 자동 이동 경로는 바꾸지 않는다.
  let shoulder=0, partner=null, side=1;
  function framePair(target,desired,dt,moving) {
    if (!state.settings.motion || autoRoute.length || !nearest || pointer || nearest.node>1) {
      shoulder=0;
      partner=null;
      return;
    }
    const actor=nearest.node===1?echo:walkers[-nearest.node-1]?.g;
    if (!actor)return;
    const dx=actor.position.x-player.position.x,dz=actor.position.z-player.position.z;
    const forward=-(dx*Math.sin(yaw)+dz*Math.cos(yaw));
    const sideways=dx*Math.cos(yaw)-dz*Math.sin(yaw);
    const close=1-T.MathUtils.smoothstep(Math.hypot(dx,dz),1.25,2.25);
    const overlap=1-T.MathUtils.smoothstep(Math.abs(sideways),.05,.87);
    if(partner!==actor || !close || !overlap)side=sideways<-.04?-1:1;
    partner=actor;
    const turn=forward>.2&&!moving?side*close*overlap:0;
    shoulder+=(turn-shoulder)*(1-Math.exp(-dt*7));
    if(Math.abs(shoulder)<.001)return;
    const heading=yaw+shoulder*.87;
    const shift=Math.abs(shoulder)*.36;
    target.x+=dx*shift;
    target.z+=dz*shift;
    desired.x=target.x+Math.sin(heading)*distance*Math.cos(pitch);
    desired.z=target.z+Math.cos(heading)*distance*Math.cos(pitch);
  }
  return {ask,researcher,anchor,blockedByPerson,nearby,sidestep,animate,table,framePair};
})();

// 지구 탄소 기록관. 가구와 기기는 같은 로컬 좌표계에서 조립한다.
// 재질과 기하가 한 방에만 속하므로 나갈 때 기존 dispose(city)에서 함께 정리된다.
const ArchiveStudio = (() => {
  'use strict';
  const ink='#18393f', edge='#315452', paper='#fff7df', jade='#198873', mint='#88e6ba',
        brass='#e5a245', wood='#c68155', cloud='#e7eeeb', night='#0b262e';
  const group=(p,x=0,y=0,z=0)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);return g};
  const block=(p,c,x,y,z,w,h,d,r=.055)=>cozyBox(w,h,d,x,y,z,c,p,r);
  const oval=(p,c,x,y,z,a,b,d)=>cozyOval(x,y,z,a,b,d,c,p);
  function solid(p,c,x,y,z,geo){
    const m=new THREE.Mesh(geo,cozyMaterial(c));m.position.set(x,y,z);p.add(m);m.castShadow=true;m.receiveShadow=true;return m;
  }
  function disc(p,c,x,y,z,r,d,front=false){
    const m=solid(p,c,x,y,z,new THREE.CylinderGeometry(r,r,d,32));
    if(front)m.rotation.x=Math.PI/2;return m;
  }
  const ring=(p,c,x,y,z,r,t)=>solid(p,c,x,y,z,new THREE.TorusGeometry(r,t,8,36));
  // 색이 다른 고정 부품도 물체당 한 번에 그린다. 화면과 회전 부품은 독립적으로 남긴다.
  function fuse(p){
    const pos=[],norm=[],rgb=[],m=new THREE.Matrix4(),n=new THREE.Matrix3(),v=new THREE.Vector3();
    p.updateWorldMatrix(true,true);const inverse=p.matrixWorld.clone().invert(),parts=[];
    p.traverse(o=>{
      if(!o.isMesh || !o.material.isMeshStandardMaterial || o.material.map || o.material.transparent)return;
      m.multiplyMatrices(inverse,o.matrixWorld);n.getNormalMatrix(m);
      const g=o.geometry,a=g.attributes.position,b=g.attributes.normal,c=o.material.color;
      for(let k=0;k<(g.index?.count??a.count);k++){
        const j=g.index?g.index.getX(k):k;
        v.fromBufferAttribute(a,j).applyMatrix4(m);pos.push(v.x,v.y,v.z);
        v.fromBufferAttribute(b,j).applyNormalMatrix(n);norm.push(v.x,v.y,v.z);
        rgb.push(c.r,c.g,c.b);
      }
      parts.push(o);
    });
    for(const o of parts){o.parent.remove(o);if(o.geometry.type!=='ExtrudeGeometry')o.geometry.dispose()}
    const geo=new THREE.BufferGeometry();
    for(const [key,values] of Object.entries({position:pos,normal:norm,color:rgb}))
      geo.setAttribute(key,new THREE.Float32BufferAttribute(values,3));
    const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.74}));
    mesh.castShadow=mesh.receiveShadow=true;p.add(mesh);return mesh;
  }
  function panel(p,x,y,z,w,h,draw){
    const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);
    const pen=c.getContext('2d'),H=c.height;
    const rect=(x,y,w,h,color)=>{pen.fillStyle=color;pen.fillRect(x,y,w,h)};
    const txt=(s,x,y,size,color=paper,align='left',max=955)=>{
      pen.fillStyle=color;pen.font='bold '+size+'px "Malgun Gothic", sans-serif';
      pen.textAlign=align;pen.textBaseline='middle';pen.fillText(s,x,y,max);
    };
    rect(0,0,1024,H,night);draw({pen,rect,txt,H});
    const map=pixelTexture(c);map.encoding=THREE.sRGBEncoding;
    map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map,toneMapped:false}));
    mesh.position.set(x,y,z);p.add(mesh);return mesh;
  }
  // 전시 모니터도 탐구 화면과 같은 연도와 같은 경계의 수치를 쓴다.
  function timeline({pen,rect,txt,H}){
    const rows=D.countries.World.co2.filter(r=>Number.isFinite(r.co2)&&r.year>=1950&&r.year<=2024);
    txt('세계 연간 CO₂ 배출량',44,58,49);txt('백만 tCO₂',980,60,34,'#a7c4c7','right');
    if(rows.length<2){txt('자료 없음',512,H/2,52,paper,'center');return}
    const left=143,wide=823,bottom=H-84,high=bottom-138;
    const max=Math.ceil(Math.max(...rows.map(r=>r.co2))/10000)*10000;
    const at=r=>[left+(r.year-1950)*wide/74,bottom-high*r.co2/max];
    for(let i=0;i<=2;i++){
      const y=bottom-i*high/2;
      rect(left,y,wide,3,'#365660');txt(fmt(max*i/2,0),left-14,y,31,'#cae0dc','right');
    }
    const path=()=>{pen.beginPath();rows.forEach((r,i)=>i?pen.lineTo(...at(r)):pen.moveTo(...at(r)))};
    path();pen.lineTo(left+wide,bottom);pen.lineTo(left,bottom);pen.closePath();
    const fill=pen.createLinearGradient(0,110,0,bottom);fill.addColorStop(0,'#ec8758');fill.addColorStop(1,'#373836');pen.fillStyle=fill;pen.fill();
    path();pen.strokeStyle='#ffb56a';pen.lineWidth=9;pen.lineJoin='round';pen.stroke();
    for(const r of [rows[0],rows.at(-1)]){
      const [x,y]=at(r);pen.beginPath();pen.arc(x,y,13,0,Math.PI*2);pen.fillStyle=paper;pen.fill();
      txt(r.year+'년',x,bottom+46,38,paper,r===rows[0]?'left':'right');
    }
    txt('OWID',550,bottom+46,26,'#94b7b6','center');
  }
  function ratio({pen,rect,txt,H}){
    const row=D.countries.World.energy.find(r=>r.year===2024);
    const fossil=row?.fossil_share_energy,low=row?.low_carbon_share_energy;
    txt('세계 1차에너지 구성',44,64,52);txt('2024년',982,64,41,'#bfdeda','right');
    if(!Number.isFinite(low)||!Number.isFinite(fossil)){txt('자료 없음',512,H/2,52,paper,'center');return}
    const y=(H+67)/2,rad=Math.min(157,H*.27);
    for(const [col,a,b] of [['#64e2ae',0,low],['#8ba2ae',low,low+fossil]]){
      pen.beginPath();pen.arc(240,y,rad,(a/50-.5)*Math.PI,(b/50-.5)*Math.PI);
      pen.strokeStyle=col;pen.lineWidth=rad*.39;pen.stroke();
    }
    txt('전체',240,y-32,39,'#c5dfd8','center');txt('100%',240,y+25,53,paper,'center');
    for(const [i,col,name,value] of [[0,'#8ba2ae','화석연료',fossil],[1,'#64e2ae','저탄소',low]]){
      const Y=y+(i?1:-1)*H*.117;rect(480,Y-17,34,34,col);
      txt(name,540,Y,47,paper);txt(fmt(value,1)+'%',979,Y,57,col,'right');
    }
    txt('Our World in Data',972,H-37,28,'#96b8bd','right');
  }
  function plaque(p,x,y,z,w,h,c,title,rot=0){
    const s=panel(p,x,y,z,w,h,({rect,txt,H})=>{rect(0,0,1024,H,c);txt(title,512,H/2,Math.min(H*.68,136),'#ffffff','center',950)});
    s.rotation.y=rot;return s;
  }
  function foot(p,w,tone){
    block(p,ink,0,.145,0,w-.18,.19,1.27);
    block(p,tone,0,.28,0,w,.18,1.38);
    block(p,paper,0,.66,0,w-.17,.7,1.19,.09);
    block(p,ink,0,.986,0,w,.135,1.34);
    block(p,'#e7bb87',0,1.088,0,w+.07,.122,1.41);
    for(const a of [-1,1]){
      block(p,wood,a*(w/2-.22),.665,0,.18,.66,1.224);
      for(let i=0;i<4;i++)block(p,edge,a*(w/2-.53+i*.068),.66,.6,.034,.23,.03,.01);
    }
  }
  function monitor(p,w,h,x,y,z,color,paint,tilt=-.21){
    const shell=group(p,x,y,z);shell.rotation.x=tilt;
    block(shell,color,0,0,-.08,w+.38,h+.39,.31,.1);
    block(shell,ink,0,0,.052,w+.22,h+.22,.18);
    panel(shell,0,0,.151,w,h,paint);
    for(const dx of [-1,1])block(shell,brass,dx*(w/2+.115),0,.118,.074,.29,.075,.026);
    return shell;
  }
  function keyboard(p,x,z,w,c){
    block(p,edge,x,1.161,z,w,.045,.33,.014);
    for(let i=-2;i<=2;i++)block(p,i===2?c:paper,x+i*w*.17,1.204,z,w*.145,.065,.195,.019);
  }
  function station(p,step,e){
    const color=e.color,w=[3.8,3.95,3.55,3.22,3.21][step];
    p.userData.studio='exhibit-'+(step+1);p.rotation.y=e.z>0?Math.PI:0;
    foot(p,w,color);
    const title='0'+(step+1)+'   '+e.name;
    for(const a of [-1,1]){
      if((a<0&&step>=3)||step===4){
        for(const u of [-1,1]){
          block(p,edge,u*.46,.665,a*.607,.825,.328,.049,.022);
          block(p,'#d4ded2',u*.46,.665,a*.644,.759,.27,.041,.018);
          block(p,brass,u*.46,.69,a*.68,.257,.073,.068,.02);
        }
      }else plaque(p,0,.665,a*.608,w-1.14,.36,ink,title,a<0?Math.PI:0);
    }
    if(step<=1){
      // 1. 시간의 벽과 2. 에너지 단말기
      for(const a of [-1,1]){
        block(p,color,a*1.13,1.62,-.27,.2,.98,.35);
        block(p,brass,a*1.13,1.21,-.27,.34,.13,.46);
      }
      const w0=w-.64,h=step===0?1.59:1.69;
      const m=monitor(p,w0,h,0,2.32,-.18,color,step===0?timeline:ratio);
      block(m,paper,0,h/2+.18,0,w0*.67,.088,.19,.03);
      for(const a of [-1,1]){
        disc(p,ink,a*1.38,1.205,.414,.18,.117);
        disc(p,step===0?brass:mint,a*1.38,1.296,.414,.137,.083);
      }
      keyboard(p,0,.427,1.62,step===0?brass:mint);
    }else if(step===2){
      // 3. 접힌 두 쪽을 읽는 기록대
      for(const a of [-1,1]){
        block(p,color,a*.93,1.46,-.24,.18,.66,.24);
        const tablet=monitor(p,1.29,1.33,a*.874,1.962,-.129,color,({txt,rect,H})=>{
          rect(0,0,1024,H,'#fef6dd');rect(0,0,1024,258,a===-1?'#286693':'#176955');
          txt(a===-1?'처음 생각':'지금 생각',512,125,148,'#ffffff','center');
          for(const y of [592,854])rect(100,y,827,6,'#adc9c3');
          txt(a===-1?'어떤 근거를':'무엇이',512,496,126,ink,'center');
          txt(a===-1?'골랐나요?':'달라졌나요?',512,760,130,ink,'center');
        },-.39);
        tablet.rotation.order='YXZ';tablet.rotation.y=-a*.15;
      }
      disc(p,ink,0,1.465,.21,.072,.6);
      for(const a of [-1,1]){block(p,a===-1?'#6fb1d6':mint,a*.697,1.198,.49,1.08,.092,.235)}
    }else if(step===3){
      // 4. 양면 판독기와 확대경
      block(p,ink,0,1.42,-.18,2.88,.52,.31);
      const display=monitor(p,2.48,1.02,0,1.91,-.137,color,({txt,rect,H})=>{
        txt('AI 설명 확인',60,74,72,brass);
        rect(54,140,917,4,'#628888');
        ['수치가 맞나요?','원인을 단정했나요?'].forEach((s,i)=>{
          const y=211+i*123;rect(65,y-31,60,60,mint);rect(73,y-23,44,44,night);txt(s,173,y,59,paper,'left',490);
        });
      },-.37);
      plaque(display,0,0,-.248,2.47,.404,ink,title,Math.PI);
      for(let i=-2;i<=2;i++)block(display,brass,i*.29,-.405,-.245,.21,.055,.037);
      const lens=group(p,1,1.886,.375);lens.rotation.x=-.33;
      disc(p,ink,1.37,1.216,.522,.19,.133);
      block(p,brass,1.37,1.352,.524,.152,.221,.156);
      ring(lens,ink,0,0,0,.316,.07);ring(lens,brass,0,0,.024,.305,.044);
      block(lens,ink,.34,-.34,0,.121,.42,.121).rotation.z=.785;
      keyboard(p,-.42,.48,1.51,brass);
    }else{
      // 5. 주장·근거·추론을 모으는 서류함
      block(p,color,0,1.545,-.49,3.08,.813,.212);
      for(const a of [-1,1])plaque(p,0,1.69,-.49+a*.118,2.855,.39,color,title,a<0?Math.PI:0);
      for(let i=0;i<3;i++){
        const x=(i-1)*.985,k=[color,jade,'#49658d'][i];
        block(p,ink,x,1.185,.145,.922,.092,1.022);
        for(let j=0;j<3;j++)block(p,j===1?'#d3dcd5':paper,x,1.253+j*.05,.142-j*.026,.828,.049,.924,.014);
        const tag=group(p,x,1.391,.139);tag.rotation.x=-Math.PI/2;
        plaque(tag,0,.032,0,.74,.36,k,['주장','근거','추론'][i]);
        for(const a of [-1,1])block(p,k,x+a*.424,1.357,.145,.047,.31,1.01);
        block(p,k,x,1.28,.636,.882,.14,.05);
      }
    }
    fuse(p);p.traverse(o=>{if(o.isMesh)o.userData.step=step});
  }
  // 에코의 얼굴은 전방(+Z)에 있다. 지도·기록관·완료 장면에서 같은 모형을 쓴다.
  function guide(p){
    p.userData.lessonModel='eco-guide';
    p.userData.studio='eco';
    const g=group(p);
    block(g,jade,0,.776,-.201,.68,.646,.42,.118);
    block(g,paper,0,.71,.044,.732,.665,.608,.166);
    disc(g,ink,0,1.042,0,.21,.18);
    block(g,ink,0,.729,.362,.4,.231,.056);
    for(let i=0;i<3;i++)block(g,i===2?brass:mint,(i-1)*.108,.73,.405,.07,.11,.037,.016);
    block(g,jade,0,1.371,-.056,1.024,.728,.668,.196);
    block(g,paper,0,1.367,.058,1.05,.723,.672,.198);
    block(g,edge,0,1.363,.318,.954,.563,.248,.079);
    block(g,night,0,1.36,.372,.884,.483,.228,.075);
    for(const s of [-1,1]){
      oval(g,'#9afed9',s*.176,1.406,.492,.05,.089,.026);
      oval(g,'#ffd78d',s*.293,1.288,.49,.053,.017,.012);
      const headphone=disc(g,brass,s*.529,1.36,0,.178,.103);
      headphone.rotation.z=Math.PI/2;
      disc(g,ink,s*.59,1.36,0,.103,.044).rotation.z=Math.PI/2;
      oval(g,jade,s*.386,.906,0,.146,.154,.163);
      block(g,paper,s*.478,.717,.057,.172,.394,.247,.076).rotation.z=s*.27;
      oval(g,ink,s*.541,.489,.118,.107,.115,.133);
      block(g,edge,s*.193,.32,0,.19,.285,.183);
      block(g,jade,s*.193,.151,.042,.287,.224,.418,.077);
      block(g,ink,s*.193,.058,.042,.31,.091,.431,.036);
      oval(g,s===1?'#70b441':'#299164',s*.14,1.931,0,.186,.084,.084).rotation.z=s*.508;
    }
    solid(g,mint,0,1.309,.496,new THREE.TorusGeometry(.061,.013,6,14,Math.PI)).rotation.z=Math.PI;
    disc(g,jade,0,1.723,0,.121,.083);disc(g,edge,0,1.808,0,.029,.159);
    fuse(g);
    return p;
  }
  function orb(r=.11){
    const g=new THREE.Group();g.userData.energyBall=true;g.userData.studio='energy-ball';
    const ball=group(g,0,r,0);ball.scale.setScalar(r);
    solid(ball,ink,0,0,0,new THREE.SphereGeometry(.939,24,16));
    for(const s of [-1,1]){
      solid(ball,paper,0,0,0,new THREE.SphereGeometry(.986,24,14,0,Math.PI*2,0,1.29)).rotation.x=s>0?0:Math.PI;
      ring(ball,jade,0,.227*s,0,.91,.066).rotation.x=Math.PI/2;
    }
    ring(ball,mint,0,0,0,.925,.044).rotation.x=Math.PI/2;
    disc(ball,edge,0,0,.829,.466,.219,true);
    ring(ball,brass,0,0,.967,.38,.076);
    disc(ball,jade,0,0,.983,.312,.116,true);
    oval(ball,'#b4ffe2',0,0,1.03,.227,.227,.092);
    fuse(g);return g;
  }
  function casework(p){
    block(p,ink,0,.099,0,.99,.18,.827);
    block(p,paper,0,.453,0,.92,.718,.78,.078);
    block(p,jade,0,.785,0,.993,.11,.824);
    for(const x of [-.431,.431])for(const z of [-.34,.34]){
      block(p,brass,x,1.277,z,.073,.95,.077,.024);
      block(p,ink,x,1.69,z,.096,.17,.096);
    }
    block(p,edge,0,1.779,0,.968,.097,.82);
    block(p,jade,0,1.865,0,.814,.092,.647);
    block(p,mint,0,1.705,0,.621,.057,.48);
    fuse(p);
    const pane=new THREE.Mesh(new THREE.BoxGeometry(.838,.88,.662),new THREE.MeshStandardMaterial({
      color:new THREE.Color('#bae5df').convertSRGBToLinear(),transparent:true,opacity:.14,roughness:.2,depthWrite:false
    }));
    pane.position.y=1.26;p.add(pane);
  }
  function books(p,x){
    const colors=['#d99060','#658e8a','#f9dda8','#6a8399','#367968','#eda962','#96b3bd'];
    const items=[];
    for(let j=0;j<3;j++){
      for(let i=0;i<9;i++){
        const z=(i-4)*.21,base=.075+j*.72,height=.403+((i*7+j*3)%4)*.052;
        items.push([0,base+height/2,z,.38,height,.185,colors[(i+j*3)%colors.length]]);
        items.push([-Math.sign(x)*.195,base+height-.108,z,.018,.086,.123,paper]);
      }
    }
    cozyBatch(new THREE.BoxGeometry(1,1,1),items,p);
    for(const k of [-1,1]){
      const pot=group(p,0,2.19,k*.659);
      disc(pot,wood,0,.113,0,.191,.235);disc(pot,paper,0,.22,0,.207,.053);
      for(let i=-1;i<=1;i++)oval(pot,i===0?jade:'#80ab59',0,.407,.139*i,.101,.232,.109).rotation.x=i*.91;
      fuse(pot);
    }
  }
  // 십자 통로 바닥의 새싹 상감은 보행이나 클릭 영역에 포함하지 않는다.
  function inlay(room){
    const p=group(room,0,.072,0);
    disc(p,edge,0,0,0,1.369,.018);
    disc(p,'#eac791',0,.011,0,1.307,.012);
    disc(p,'#f6eed9',0,.023,0,1.252,.017);
    const band=ring(p,'#9cbfb1',0,.039,0,1.103,.022);band.rotation.x=Math.PI/2;
    for(let j=0;j<4;j++){
      const mark=group(p);mark.rotation.y=j*Math.PI/2;
      block(mark,edge,0,.042,1.09,.078,.013,.255,.004);
    }
    for(const a of [-1,1]){
      const leaf=oval(p,a===1?jade:'#7faf5a',a*.317,.048,a>0?-.283:-.149,a===1?.274:.232,.014,a>0?.537:.412);
      leaf.rotation.y=-a*.825;
    }
    block(p,edge,0,.054,.406,.102,.015,.7,.004);
    fuse(p);
  }
  return Object.freeze({station,guide,orb,casework,books,inlay});
})();

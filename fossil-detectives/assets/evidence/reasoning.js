/* 화석 수사대 · 문장 완성 도구 */
'use strict';
(() => {
  // 맨 끝의 빈칸은 친구에게 들은 말이나 자신의 이유를 짧게 덧붙이는 자리다.
  const pick = (label,...options) => ({label,options});
  const write = label => ({label});
  const clues = pick('자료에서 확인한 단서',
    '[P1] 펑라이탄 지층에서 해양 화석군이 급감했다.',
    '[P1] 탄소 동위원소 비율과 해수 온도 지표가 변했다.',
    '[P3] 대멸종보다 훨씬 앞서 대륙 대부분이 모여 있었다.',
    '[P5] 많은 용암이 비교적 짧은 기간에 분출했다.',
    '[K1] 칙술루브에 충돌 구조가 남아 있다.',
    '[K1] 경계층에서 이리듐 농도가 높게 나타났다.');
  const effects = pick('생존에 영향을 줄 수 있는 과정',
    '수온이 오르면 물에 녹는 산소량이 줄 수 있다.',
    '햇빛이 줄면 광합성으로 만드는 유기물이 줄 수 있다.',
    '서식 공간이 달라지면 먹이를 구하기 어려울 수 있다.',
    '화산 기체가 기후와 바다의 환경을 바꿀 수 있다.');
  const limits = pick('더 확인할 점','변화가 일어난 정확한 시기','다른 지역의 같은 시기 기록','생물군마다 달랐던 영향','같은 시기에 일어난 다른 사건');
  const environment = pick('환경 단서',
    '[P1] 펑라이탄에서 소멸 전후로 수온 지표가 변했다.',
    '[P1] 펑라이탄에서 소멸 직후 수온이 더 올랐다.',
    '[K2] 충돌 직후 먼지 등으로 햇빛이 줄었을 수 있다.',
    '[K2] 충돌 직후 기온이 낮아졌을 수 있다.');
  const biology = pick('생물 단서',
    '[P1] 펑라이탄에서 페름기형 종의 기록이 끊겼다.',
    '[P1] 지역별로 해양 생물의 생존 양상이 달랐다.',
    '[P2] 백악기 말에 새가 아닌 공룡이 사라졌다.',
    '[P2] 백악기 말에 살아남은 일부 집단은 이후 다양해졌다.');
  const questions = pick('남은 질문','두 변화는 언제부터 겹쳤을까?','다른 지역도 같은 변화를 겪었을까?','어떤 생물이 특히 영향을 받았을까?','또 어떤 환경 요인이 작용했을까?');
  const boundary = pick('비교할 경계','고생대 말과 중생대 초','중생대 말과 신생대 초');
  const labels = ['T1 삼엽충','T2 암모나이트','T3 양치식물','T4 조개'];
  const inference = [
    pick('설명에 쓴 표본 정보',...labels),' 자료와 사진을 함께 보면 ',
    pick('해석','바다에 살던 생물로 볼 수 있다','식물이 살았던 흔적으로 볼 수 있다','서식지의 물이 바닷물인지 민물인지 더 조사해야 한다'),
    '. 다만 ',pick('아직 모르는 것','정확한 수심','정확한 수온','살던 곳과 묻힌 곳이 같은지','정확히 살았던 연도'),'까지는 알 수 없다.'
  ];
  const plans = {
    '1-0': {
      '감소 구간':['나는 이 설명에 ',pick('내 판단','동의한다','동의하지 않는다'),'. 페름기 말에 해양 생물 과의 수가 ',
        pick('페름기 말의 변화','급격히 줄었고','늘었고','거의 일정했고'),', 이후에는 ',pick('그 이후의 변화','계속 줄었기','다시 늘었기','거의 그대로였기'),' 때문이다.'],
      '감소 구간과 원인':['붉은 화살표가 표시한 곳은 ',pick('표시된 구간 수','세','네','다섯','여섯'),' 구간이다. 이 그래프로 ',
        pick('판단할 수 있는 범위','감소 시기를 짚을 수 있지만 원인은 더 조사해야 한다','감소 시기와 원인을 모두 알 수 있다','감소 원인을 알 수 있지만 시기는 알 수 없다'),'.']
    },
    '1-1':{
      '가설 선택 이유':[clues,' ',write('이 단서와 가설은 어떻게 이어지나요?')]
    },
    '1-2':{
      '자료의 관찰 사실':[clues],
      '자료의 해석':[effects,' ',pick('가설과의 관계','이 과정이 실제로 있었는지 살펴봐야 한다.','이 과정을 확인할 자료가 부족해 판단을 미룬다.','이 과정 외에 다른 원인도 작용했는지 확인하고 싶다.')],
      '판단 이유':[pick('그렇게 판단한 까닭','가설이 예측한 변화와 단서가 맞는다.','사건이 일어난 시기가 맞지 않는다.','같은 단서를 다른 가설로도 설명할 수 있다.','원인과 결과 사이의 연결이 빠져 있다.'),' 다음에는 ',limits,'에 관한 자료를 살펴보겠다.']
    },
    '2-0':{
      '분류 이유':['몸이 남지 않아도 ',pick('남은 것','생물이 움직인 자국이','사람이 그린 복원 그림이','자갈이 굴러간 자국이'),' 지층에 보존되면 ',pick('담고 있는 정보','당시 생물의 활동을','지층의 정확한 나이를','생물의 원래 색을'),' 알려 줄 수 있다.']
    },
    '2-1':{
      '비율 해석':['네 시대의 실제 길이는 서로 ',pick('시대의 길이','다르다','같다'),'. 25cm씩 나누면 ',pick('생길 수 있는 오해','각 시대가 같은 기간 이어졌다고','최근 시대일수록 더 길었다고','지층의 두께가 시대마다 달랐다고'),' 오해할 수 있다.']
    },
    '2-2':{
      '분류 근거':['A를 그렇게 분류한 까닭은 ',pick('암모나이트 종의 특징','널리 분포했고 생존 기간이 짧기','한 개체의 수명이 짧기','따뜻한 바다에서만 살기'),' 때문이다. B는 ',pick('산호의 특징','껍데기의 크기가 일정하다는','산호초가 자라는 조건이 정해져 있다는','모든 시대에 똑같이 번성했다는'),' 점에 주목했다.']
    },
    '2-3':{
      '수정 문장':['산호초를 이루던 산호 화석은 ',pick('추리할 수 있는 것','따뜻하고 얕은 바다였다는','지층의 정확한 연도를 알 수 있다는','물이 매우 깊었다는'),' 단서가 된다. 다만 ',pick('확인하기 어려운 것','지층이 만들어진 정확한 연도','그 지층에 화석이 있는지','화석이 생물과 관련 있는지'),'까지 단정할 수는 없다.']
    },
    '3-0':{
      '추론 문장':inference,
      '구분 근거':['첫 문장은 ',pick('관찰의 근거','사진에서 직접 보이는 모습','복원 과정에서 가정한 모습'),'을 담았고, 둘째 문장은 ',pick('추론의 근거','표본 설명을 근거로 해석한 내용','사진에서 확인한 모양만'),'을 담았다.']
    },
    '3-1':{
      '환경 추론':inference,
      '관찰 한계':[pick('사진으로 알 수 없는 부분','표본의 뒷면을','생물의 원래 색을','정확한 수온을','발굴 당시 위치를'),' 확인하려면 ',
        pick('살펴볼 자료','다른 방향에서 찍은 표본 사진','색소의 흔적을 분석한 자료','같은 지층의 수온 지표','발굴 당시의 위치 기록'),'이 필요하다.']
    },
    '3-2':{
      '추론 요소':['모형에서 ',pick('덧붙인 부분','녹색으로 칠한 부분은','좌우 대칭을 가정해 채운 부분은','몸을 나눈 마디는'),' ',pick('확실성 판단','사진에서 직접 확인된다','복원자가 추정한 부분이다','다른 표본과 비교해 봐야 한다'),'.']
    },
    '3-3':{
      '수정 보고서':['복원 모형의 녹색은 ',pick('색의 출처','복원자가 선택한 색이다','실제 색이 남은 것이다'),'. 실제 색을 알려면 ',pick('추가 정보','색소에 관한 다른 단서가 필요하다','모형의 색만 보면 된다','몸의 마디만 세면 된다'),'.']
    },
    '4-0':{
      '공통 연결':[environment,' ',biology,' ',questions]
    },
    '4-1':{
      '환경 변화':[environment],
      '생물 변화':[biology],
      '인과 근거':[effects,' 그 결과 ',pick('생물 변화와 연결','산소가 필요한 해양 생물의 생존이 어려워질 수 있다.','먹이가 부족해 일부 생물군이 줄 수 있다.','견딜 수 있는 환경 범위에 따라 생물군의 변화가 다를 수 있다.'),
        ' ',pick('검토할 자료','[P1] 수온 지표와 해양 화석 기록을 대조하겠다.','[K2] 햇빛과 광합성 변화에 관한 연구를 살펴보겠다.','[P2] 여러 생물군의 소멸·생존 기록을 대조하겠다.')],
      '설명의 한계':[pick('더 알아보려는 이유','한 지역의 사례만으로는 부족해','두 변화 중 무엇이 먼저였는지 알려고','다른 설명도 가능한지 보려고','모든 생물이 똑같이 반응했는지 알아보려고'),' ',limits,'에 관한 자료가 더 필요하다.']
    },
    '4-2':{
      '동료의 지지':['친구가 ',pick('이야기한 부분','환경 단서와 출처','화석의 변화','생존 조건과 생물 변화의 연결','설명의 범위'),'에 대해 ',pick('받은 의견','근거가 충분하다고 했다','더 확인해야 한다고 했다','판단을 보류했다'),'.'],
      '설명 수정':[pick('다시 확인한 자료','[P1] 펑라이탄 지층','[P2] 생물군의 변화','[K1] 충돌 단서','[K2] 충돌 직후의 환경','우리 모둠의 복원지도'),' 자료를 다시 보고 ',
        pick('설명을 어떻게 바꿨나요?','설명을 유지했다.','설명의 범위를 좁혔다.','중간 과정을 보완했다.','판단을 미뤘다.'),' ',write('어떤 근거가 결정적이었나요?')]
    },
    '4-3':{
      '탐구 제목':[boundary,'에 ',pick('질문','생물군은 왜 달라졌을까?','서식 조건은 어떻게 달라졌을까?','어떤 생물이 살아남았을까?')],
      '시대 선정':[boundary,'를 비교한다. ',write('이 경계를 고른 까닭은 무엇인가요?')],
      '환경 특징':[environment],
      '화석 근거':[biology],
      '변천 설명':[effects,' ',write('여기서 생물의 변화까지 어떻게 이어지나요?')],
      '결론':['화석은 ',pick('화석의 가치','어떤 생물군이 사라졌는지','서식 환경이 어땠는지','어떤 생물군이 살아남았는지'),' 알아보는 데 도움이 된다. ',questions],
      '마지막 문장':['화석은 과거를 설명하는 ',pick('한마디로 표현하면','생물의 기록','환경 변화의 단서','가설을 검토할 증거'),'이다.']
    }
  };

  function node(tag, cls, content) {
    const el=document.createElement(tag);
    if(cls) el.className=cls;
    if(content) el.textContent=content;
    return el;
  }
  function mount(form, chapter, step, state) {
    const key=chapter+'-'+step;
    if(!plans[key]) return;
    if(!state.sentenceParts || typeof state.sentenceParts!=='object')state.sentenceParts={};
    const drafts=state.sentenceParts;
    if(typeof drafts[key]!=='object')drafts[key]={};
    const draft=drafts[key]??={};
    const modes=new Map();
    const guide=node('p','fc-guide','빈칸마다 근거에 맞는 말을 고르세요. ‘직접 쓰기’를 누르면 선택한 문장도 고칠 수 있어요.');
    form.querySelector('.pill')?.after(guide);
    for(const [name,template] of Object.entries(plans[key])){
      const target=form.elements.namedItem(name);
      const old=target?.closest('label.field');
      if(!old)continue;
      const title=old.querySelector('span').textContent;
      const frame=node('fieldset','fc-sentence');
      const toggle=node('button','fc-toggle');
      toggle.type='button';
      const legend=node('legend','',title);
      const row=node('div','fc-slots');
      const output=node('p','fc-result');
      output.setAttribute('aria-live','polite');
      output.setAttribute('aria-atomic','true');
      const saved=Array.isArray(draft[name])?draft[name]:null;
      const fields=template.filter(t=>typeof t!=='string').map((part,i)=>{
        const el=node(part.options?'select':'input');
        if(part.options){
          el.add(new Option(part.label,''));
          part.options.forEach(opt=>el.add(new Option(opt,opt)));
          if(part.options.some(s=>s.length>13))el.classList.add('fc-long');
          if(Number.isInteger(saved?.[i])&&el.options[saved[i]])el.selectedIndex=saved[i];
        }else{
          el.type='text';el.placeholder=part.label;el.maxLength=240;
          if(typeof saved?.[i]==='string')el.value=saved[i];
        }
        el.setAttribute('aria-label',part.label);
        row.append(el);
        return el;
      });
      const sentence=()=>{
        let i=0;
        return template.map(t=>typeof t==='string'?t:fields[i++].value.trim()||'___').join('');
      };
      const ready=()=>fields.every(f=>f.value.trim());
      const renderSentence=()=>{
        output.textContent=template.length===1&&!fields[0].value?'':sentence();
      };
      const original=target.value;
      let choiceMode=!original||!!saved&&sentence()===original;
      const setMode=choice=>{
        choiceMode=choice;
        toggle.textContent=choice?'직접 쓰기':'말을 골라 완성하기';
        toggle.setAttribute('aria-label',title.replace(/\s*\*$/,'')+' · '+toggle.textContent);
        row.hidden=output.hidden=!choice;
        target.hidden=choice;
        target.required=!choice;
        fields.forEach(el=>{el.required=choice;el.disabled=!choice});
        renderSentence();
      };
      // 기존 교실·채점·내보내기에서 읽는 필드 이름은 그대로 둔다.
      // 선택하다 나온 경우에는 조각만 따로 기억하고 완성된 문장만 답으로 저장한다.
      const sync=()=>{
        if(!choiceMode)return;
        renderSentence();
        draft[name]=fields.map(el=>el.tagName==='SELECT'?el.selectedIndex:el.value);
        target.value=ready()?sentence():'';
      };
      row.addEventListener('input',sync);
      row.addEventListener('change',sync);
      let manual=target.value;
      toggle.onclick=()=>{
        if(!choiceMode)manual=target.value;
        setMode(!choiceMode);
        if(choiceMode){
          if(ready())sync();
          // 직전에 쓴 글은 선택을 시작하기 전까지 지우지 않는다.
        }else{
          if(!ready())target.value=manual;
          delete draft[name];
        }
        target.dispatchEvent(new Event('input',{bubbles:true}));
        (choiceMode?fields[0]:target).focus();
      };
      target.setAttribute('aria-label',title);
      old.replaceWith(frame);
      frame.append(legend,row,output,target,toggle);
      modes.set(name,{target,fields,showFree:()=>setMode(false)});
      setMode(choiceMode);
    }
    if(key==='3-1'){
      const detailed=form.elements.namedItem('상세 표본');
      const reference=modes.get('환경 추론').fields[0];
      const align=()=>{
        if(reference.disabled)return;
        reference.value=labels[detailed.selectedIndex-1]||'';
        reference.dispatchEvent(new Event('input',{bubbles:true}));
      };
      detailed.addEventListener('change',align);
      reference.addEventListener('change',()=>{
        detailed.selectedIndex=reference.selectedIndex;
      });
      if(detailed.value&&!reference.value)align();
    }
    if(key==='4-3'){
      const previous=state.records['4-1']||{};
      const links=[['환경 특징','환경 변화'],['화석 근거','생물 변화'],['변천 설명','인과 근거']];
      const reusable=()=>links.filter(([name,source])=>typeof previous[source]==='string'&&previous[source].trim()&&!modes.get(name)?.target.value&&!draft[name]);
      if(reusable().length){
        const reuse=node('button','fc-reuse','탐구 2에서 쓴 환경·생물·인과 기록 가져오기');
        reuse.type='button';
        guide.after(reuse);
        reuse.onclick=()=>{
          const open=reusable();
          for(const [name,source] of open){
            const mode=modes.get(name);
            mode.showFree();
            mode.target.value=previous[source];
            mode.target.dispatchEvent(new Event('input',{bubbles:true}));
          }
          reuse.replaceWith(node('p','fc-guide',open.length?'빈칸 '+open.length+'곳에 내 기록을 넣었어요. 친구와 검토한 내용을 반영해 다듬어 보세요.':'이미 작성한 문장은 그대로 두었어요.'));
        };
      }
    }
  }


  function illustration(kind, accessible, inner) {
    return '<svg class="fc-picture fc-'+kind+'" viewBox="0 0 240 142" role="img" aria-label="'+accessible+'" xmlns="http://www.w3.org/2000/svg">'+inner+'</svg>';
  }
  function classify(credit,source){
    const foot=illustration('track','암석 표면에 오목하게 눌린 세 갈래 발자국의 모식도',`
      <rect width="240" height="142" fill="#e6ebe8"/>
      <path d="M8 27L153 5L224 24L232 108L76 139L9 111Z" fill="#8b7460"/>
      <path d="M8 21L153 1L224 18L232 96L76 127L8 101Z" fill="#cab48a"/>
      <path stroke="#ad9369" fill="none" stroke-width="2" d="M12 64L39 52L60 59L86 42 M49 15L52 41L46 51 M169 111L161 90L194 64L226 62 M194 64L203 44L219 41 M72 123L77 117L105 114"/>
      <defs><path id="fc-toes" d="M102 100C94 94 94 86 85 78Q67 69 57 42Q76 42 99 65Q92 32 111 12Q124 31 119 65Q145 35 163 43Q157 59 139 75Q129 81 127 98Q112 111 102 100Z"/></defs>
      <use href="#fc-toes" y="3" fill="#ebd4a5"/><use href="#fc-toes" fill="#735c43"/>
      <use href="#fc-toes" y="7" fill="#977a55" transform="translate(11 3) scale(.9 .88)"/>
      <g fill="#927852"><circle cx="42" cy="84" r="4"/><circle cx="187" cy="27" r="3"/><circle cx="174" cy="71" r="4"/><circle cx="144" cy="87" r="2"/></g>`);
    const animal=illustration('animal','말린 껍데기에 몸과 촉수 등을 상상해 덧그린 복원 예시',`
      <rect width="240" height="142" fill="#cbe5e5"/>
      <path d="M0 108Q33 92 82 109T173 109T246 108V150H0Z" fill="#88c0ba"/>
      <g fill="none" stroke="#f8ffff" stroke-width="2"><circle cx="201" cy="20" r="5"/><circle cx="194" cy="35" r="3"/><circle cx="31" cy="89" r="6"/></g>
      <g fill="none" stroke="#165659" stroke-width="6" stroke-linecap="round">
        <path d="M151 82Q180 41 199 57T226 48M151 89Q177 66 196 78T221 67M151 91Q187 106 204 102T228 111M151 93Q163 123 199 123"/>
      </g>
      <path d="M94 92Q144 54 169 72Q194 93 153 109Q122 120 94 92" fill="#206c69"/>
      <circle cx="156" cy="83" r="8" fill="#fff2d0"/><circle cx="159" cy="82" r="4" fill="#163732"/>
      <g fill="#d79551" stroke="#794b36" stroke-width="3"><path d="M139 96C174 7 60 -24 39 59C19 126 112 138 120 86C127 46 69 35 64 71C61 99 98 101 98 79C98 67 85 63 81 75" />
      <path d="M138 96Q119 96 116 86M143 72Q129 73 119 65M144 52L115 58M134 32L103 52M115 19L97 47M92 13L88 47M60 25L78 48M43 48L68 58M37 68L62 71M40 90L67 86M52 106L76 93M71 116L84 97M91 117L92 95M109 107L99 91" fill="none" stroke="#87432a" stroke-width="4"/></g>`);
    return `<h2>세 자료에서 어디까지 확인할 수 있을까요?</h2>
      <div class="fc-classify">
        <figure><h3>A. 암석 속 껍데기</h3><img src="assets/evidence/ammonite.jpg" alt="암석에 보존된 암모나이트 껍데기"><figcaption>${credit}</figcaption></figure>
        <figure><h3>B. 지층에 남은 발자국</h3>${foot}<figcaption>오래된 발자국이 눌린 자리를 나타낸 모식도</figcaption></figure>
        <figure><h3>C. 생물을 복원한 그림</h3>${animal}<figcaption>껍데기를 참고해 몸과 색을 상상해서 그린 그림</figcaption></figure>
      </div><p class="source-link">${source}</p>`;
  }
  function landscape(id){
    const sea=illustration('ocean','펑라이탄 해양 지층과 그 안에서 조사한 두 가지 단서',`
      <rect width="240" height="142" fill="#d7e7e9"/>
      <path fill="#52656c" d="M0 35L44 31L88 7L139 33L179 27L240 47V142H0Z"/>
      <path fill="#71999e" d="M0 38Q34 28 73 40T156 39T240 42V142H0Z"/>
      <path d="M0 53Q38 48 91 54T240 57V142H0Z" fill="#9e8260"/>
      <path d="M0 65Q65 51 132 67T240 69V85Q152 92 103 78T0 80Z" fill="#d8bb8a"/>
      <path d="M0 67Q65 58 132 70T240 73" stroke="#60473c" fill="none" stroke-width="4"/>
      <path d="M0 111Q55 104 134 114T240 118V142H0Z" fill="#735742"/>
      <g fill="none" stroke="#fff1cd" stroke-width="2.3">
        <path id="fc-ammonite" d="M33 98C42 79 13 76 14 91C13 105 30 103 30 92C30 84 20 86 21 92Q23 96 26 92"/>
        <use href="#fc-ammonite" x="46" y="23"/><use href="#fc-ammonite" x="85" y="8"/><use href="#fc-ammonite" x="144" y="30"/><use href="#fc-ammonite" x="185" y="12"/>
      </g>`);
    const crater=illustration('crater','충돌 후 대기 중에 입자가 퍼지는 과정을 상상한 그림',`
      <rect width="240" height="142" fill="#cbdfe3"/><circle cx="42" cy="24" r="16" fill="#e9ab3b"/>
      <path fill="#806748" d="M0 110L69 104Q118 151 164 104L240 109V142H0Z"/>
      <path fill="#917858" d="M0 109L46 106L72 95Q99 112 104 73L86 51Q116 62 147 50L129 78Q138 106 163 95L200 107L240 109L164 111Q116 152 69 111Z"/>
      <path fill="#657579" d="M17 57Q16 40 46 45Q51 28 75 38Q85 19 112 34Q144 12 158 34Q182 29 194 45Q222 39 227 57Q156 72 149 65Q126 72 121 98Q100 69 85 68Z"/>
      <path stroke="#636361" stroke-dasharray="3 6" stroke-width="4" fill="none" d="M46 63L57 88M196 62L181 91M91 64L84 81"/>
      <path d="M7 118L68 118Q116 156 171 118H236" fill="none" stroke="#dac59e" stroke-width="3"/>`);
    const p=id==='permian';
    return `<div class="fc-process">
        ${p?sea:crater}
        <div><strong>${p?'지층에서 찾은 단서 [P1]':'충돌의 단서 [K1]'}</strong>
        <p>${p?'화산 기원 물질과 해양 화석군의 변화':'충돌 구조와 이리듐 농도 이상'}</p>
        <strong>${p?'검토할 가설 [P5]':'검토할 가설 [K2]'}</strong>
        <p>${p?'수온이 오르면 바닷속 산소는 어떻게 될까요?':'공기 중 먼지가 햇빛을 가리면 광합성은 어떻게 될까요?'}</p></div>
      </div><p class="fc-key">과정을 이해하기 위한 모식도입니다. 크기와 개수는 측정값이 아닙니다.</p>`;
  }
  function chronology(names){
    return '<ol class="fc-sequence" aria-label="다섯 대멸종의 발생 순서">'+
      names.map(([n,title],i)=>'<li><b>'+n+'</b>'+title+'<small>'+(['','','P1~P5','','K1·K2'][i])+'</small></li>').join('')+'</ol>';
  }
  window.FossilChoices={mount,classify,landscape,chronology,labels};
})();

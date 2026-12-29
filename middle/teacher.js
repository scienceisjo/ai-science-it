(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const {esc, rpc, normCode} = window.ASI;
  const {prefix, schema, valid, check, room, cruiseRef} = window.MiddleClass;
  const steps = ['배출량 읽기','에너지 비율','예상 다시 보기','AI 설명 확인','도시 제안서'];
  const fields = {place:'먼저 바꿀 곳', policy:'제안한 정책', policy2:'함께 할 정책', plan:'구체적인 계획', evidence:'선택한 근거', reason:'근거와 정책의 연결', concern:'어려운 점과 해결 방법', cityCheck:'3D 초안에서 잘 나타난 점과 고칠 점',predict:'처음 예상',co2:'배출량 변화',mix:'화석연료 비율',amount:'가상 실험 사용량',keep:'예상 유지 또는 수정',why:'판단한 이유',qa:'AI 설명 ①',qb:'AI 설명 ②',more:'추가로 필요한 자료',moreText:'더 필요한 자료(직접 쓴 것)',limit:'더 확인할 점',extra:'기간 비교'};
  const groupSchema = schema + '-class';
  const list = Object.keys(fields);
  // view: progress 진행 상황, answers 답변 모아보기, cities 3D 도시(2026-12-29), chats 학생 AI 대화(2026-12-21)
  let rows = [], session, polling = false, view = 'progress', source = '';
  let chatLive = null, chatData = null, chatBusy = false, cruiseLive = null, cruiseBusy = false, chatPick = '';
  const alias = i => '학생 ' + String(i + 1).padStart(2,'0');
  const label = (r,i) => $('showNames').checked && r.name ? r.name : alias(i);
  function value(d,k) {
    const x = (k === 'evidence' ? d?.evidence : d?.answers[k]);
    return Array.isArray(x) ? x.join('\n') : x || '';
  }
  function notify(message, warning = false) {
    $('status').classList.toggle('warning', warning);
    $('status').textContent = message;
  }
  function render() {
    const counts = [['제출', rows.filter(r => r.data?.submittedAt).length],
      ...steps.map((s,i) => [s, rows.filter(r => r.data?.done[i]).length])];
    $('summary').innerHTML = counts.map(([s,n]) => '<div>'+s+'<b>'+n+' / '+rows.length+'</b></div>').join('');
    $('csv').disabled = $('json').disabled = !rows.length;
    const answers = view === 'answers', chats = view === 'chats';
    $('progress').setAttribute('aria-pressed', view === 'progress');
    $('answers').setAttribute('aria-pressed', answers);
    $('chats').setAttribute('aria-pressed', chats);
    $('cities').setAttribute('aria-pressed', view === 'cities');
    $('chats').hidden = !chatReady();
    $('question').hidden = !answers;
    $('chatWho').hidden = $('chatNote').hidden = !chats;
    drawBar(); drawCruise();
    if (chats) return drawChats();
    if (view === 'cities') return drawCities();
    const key = $('field').value;
    const heads = ['학생','과정',...(answers ? [fields[key]] : steps),'제출'];
    const body = rows.map((r,i) => {
      const d = r.data, who = label(r,i);
      const cells = answers ? '<td class="answer">'+esc(value(d,key) || '—')+'</td>'
        : steps.map((_,j) => d?.done[j] ? '<td class="done">완료</td>' : '<td>—</td>').join('');
      return '<tr><th scope="row">'+esc(who)+'</th><td>'+(d?.level || '—')+'</td>'+cells+
        (d?.submittedAt ? '<td class="done">제출</td>' : '<td>미제출</td>')+'</tr>';
    }).join('');
    $('results').innerHTML = rows.length ? '<table><thead><tr>'+heads.map(h => '<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table>'
      : '<p class="empty">입장한 학생의 기록이 여기에 표시됩니다.</p>';
  }

  // ---------- 학생들의 3D 도시(2026-12-29) ----------
  // 학생 답안의 city 칸(배치표)을 그린다. 서버를 따로 부르지 않는다.
  function drawCities() {
    window.CityGallery.draw($('results'), rows.map((r,i) => {
      const a = r.data?.answers || {};
      return {id:r.id ?? i, name:label(r,i), layout:a.city, info:[
        ...['place','policy','policy2','plan','reason','concern','cityCheck'].map(k => [fields[k], value(r.data,k)]),
        ['초안을 만든 방법', a.cityBy === 'ai' ? 'AI가 제안서를 읽고 만들었습니다. 제안서에 없는 부분은 AI가 정했습니다.' : '학생이 고른 장소와 방법으로 만들었습니다. 나머지는 기본 도시입니다.']]};
    }), {when:'학생이 「도시 제안서」에서 3D 도시 초안을 만들면 여기에 나타납니다.'});
  }

  // ---------- 학생 AI 대화(2026-12-21) ----------
  // 열면 학생 화면 위쪽에 「AI 대화」 버튼이 생긴다(학생 화면은 15초마다 확인). 지침과 횟수 제한은 서버(asi-ai, chat-20261209.sql)가 맡는다.
  // 고교 교사 화면(assets/class/dashboard.js)과 같은 서버 함수 asi_teacher_live, asi_teacher_chat, asi_teacher_chat_delete 를 쓴다.
  const chatReady = () => !!session || source === '예시';
  function drawBar() {
    const bar = $('chatbar'), on = !!chatLive?.on;
    bar.hidden = !chatReady();
    if (bar.hidden) return;
    if (on && chatLive.limit && document.activeElement !== $('chatLimit')) $('chatLimit').value = String(chatLive.limit);
    $('chatState').textContent = !session ? '예시 수업에서는 AI 대화를 열 수 없습니다. 「AI 대화」에서 예시 대화를 볼 수 있습니다.'
      : chatLive == null ? 'AI 대화 상태를 확인하는 중입니다.'
      : on ? '학생 AI 대화가 열려 있습니다. 학생 화면 위쪽에 「AI 대화」 버튼이 보입니다.'
      : '학생 AI 대화가 닫혀 있습니다. 열면 학생이 탐구하다 막히는 점을 AI에게 물어볼 수 있습니다.';
    $('chatToggle').textContent = on ? 'AI 대화 닫기' : 'AI 대화 열기';
    $('chatToggle').className = on ? '' : 'primary';
    $('chatToggle').disabled = $('chatLimit').disabled = !session || chatLive == null || chatBusy;
  }
  async function loadLive() {
    if (!session) return;
    try {
      const o = await rpc('asi_teacher_overview',{p_tok:session.token});
      chatLive = o?.live?.chat || {on:false};
      if (!cruiseBusy) cruiseLive = o?.live?.screen?.ref === cruiseRef;
    } catch {}   // 상태를 확인하지 못하면 마지막 상태를 그대로 둔다
  }
  async function setChat(patch) {
    if (!session || chatBusy) return;
    chatBusy = true; drawBar();
    try {
      const r = await rpc('asi_teacher_live',{p_tok:session.token,p_patch:{chat:patch}});
      chatLive = r?.live?.chat || {on:false};
      if (patch.on && !chatLive.on) notify('AI 대화는 학급 서버에 AI 대화 추가분(SQL)을 실행한 뒤에 쓸 수 있습니다.',true);
      else notify(patch.on ? 'AI 대화를 열었습니다. 학생 화면 위쪽에 「AI 대화」 버튼이 15초 안에 나타납니다.' : 'AI 대화를 닫았습니다.');
    } catch (e) { notify('AI 대화 설정 실패 · '+e.message,true); }
    finally { chatBusy = false; drawBar(); }
  }
  // ---------- 크루즈 모드(2026-12-27) ----------
  // 켜면 수업에 참여한 모든 학생이 크루즈 모드가 되고 학생은 끌 수 없다(학생 화면은 3초마다 확인, 나중에 들어온 학생도 같다).
  // 서버의 수업 상태 screen 칸을 빌려 쓴다. 중학교 앱은 이 칸을 다른 데 쓰지 않는다.
  function drawCruise() {
    $('cruisebar').hidden = !chatReady();
    $('cruiseState').textContent = !session ? '예시 수업에서는 크루즈 모드를 켤 수 없습니다.'
      : cruiseLive == null ? '크루즈 모드 상태를 확인하는 중입니다.'
      : cruiseLive ? '크루즈 모드가 켜져 있습니다. 모든 학생이 다음 장소로 자동으로 이동하고, 학생은 끌 수 없습니다.'
      : '크루즈 모드가 꺼져 있습니다. 켜면 모든 학생이 다음 장소까지 자동으로 걸어가 활동 화면을 엽니다. 답은 학생이 직접 고르고 저장합니다.';
    $('cruiseToggle').textContent = cruiseLive ? '크루즈 모드 끄기' : '크루즈 모드 켜기';
    $('cruiseToggle').className = cruiseLive ? '' : 'primary';
    $('cruiseToggle').disabled = !session || cruiseLive == null || cruiseBusy;
  }
  async function setCruise(on) {
    if (!session || cruiseBusy) return;
    cruiseBusy = true; drawCruise();
    try {
      const r = await rpc('asi_teacher_live',{p_tok:session.token,p_patch:{screen:on ? {kind:'notice',ref:cruiseRef,page:0,text:''} : null}});
      cruiseLive = r?.live?.screen?.ref === cruiseRef;
      if (cruiseLive !== on) notify('크루즈 모드를 바꾸지 못했습니다. 다시 눌러 주세요.',true);
      else notify(on ? '크루즈 모드를 켰습니다. 학생 화면에 몇 초 안에 적용됩니다.' : '크루즈 모드를 껐습니다. 학생이 직접 움직입니다.');
    } catch (e) { notify('크루즈 모드 설정 실패 · '+e.message,true); }
    finally { cruiseBusy = false; drawCruise(); }
  }
  async function loadChats() {
    if (!session) return;
    try {
      const r = await rpc('asi_teacher_chat',{p_tok:session.token,p_student_id:null});
      chatData = {turns:Array.isArray(r?.turns) ? r.turns : [],total:r?.total || {}};
    } catch (e) {
      chatData = {turns:chatData?.turns || [],total:chatData?.total || {},
        error:e.code === 'not_installed' ? '학급 서버에 AI 대화 추가분(SQL)을 실행한 뒤에 볼 수 있습니다.' : '대화를 불러오지 못했습니다. '+e.message};
    }
  }
  function drawChats() {
    // 학생 고르기: 명단이 바뀔 때만 다시 그린다(고르는 도중에 닫히지 않게)
    const sel = $('chatStudent');
    const opts = '<option value="">모든 학생</option>'+rows.map((r,i) => r.id == null ? '' : '<option value="'+esc(r.id)+'">'+esc(label(r,i))+'</option>').join('');
    if (sel.dataset.opts !== opts) { sel.innerHTML = sel.dataset.opts = opts; sel.value = chatPick; if (sel.value !== chatPick) chatPick = sel.value = ''; }
    if (!chatData) { $('results').innerHTML = '<p class="empty">대화를 불러오는 중입니다.</p>'; return; }
    const who = t => {
      const i = rows.findIndex(r => r.id != null && String(r.id) === String(t.student_id));
      return i >= 0 ? label(rows[i],i) : $('showNames').checked && t.student_no ? t.student_no+'번 '+(t.name || '') : '학생';
    };
    const when = at => { const d = new Date(at); return isNaN(d) ? '' : d.toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}); };
    const list = chatData.turns.filter(t => !chatPick || String(t.student_id) === chatPick);
    const n = x => Number(x || 0).toLocaleString('ko-KR'), tot = chatData.total;
    const head = (chatData.error ? '<p class="warning">'+esc(chatData.error)+'</p>' : '')
      + '<p class="chat-total">'+(source === '예시' ? '예시 대화입니다. ' : '')+'이 수업에서 학생 '+n(tot.students)+'명이 질문 '+n(tot.count)+'개를 보냈습니다.'
      + (session ? ' AI 사용량은 입력 '+n(tot.tokens_in)+'토큰, 출력 '+n(tot.tokens_out)+'토큰입니다.' : '')+'</p>';
    const body = list.map(t => '<tr><th scope="row">'+esc(who(t))+'</th><td class="where">'+(/^\[3D 만들기\]/.test(t.q || '') ? '5. 도시 제안서' : Number.isInteger(t.step) && steps[t.step] ? (t.step+1)+'. '+steps[t.step] : '—')+'</td>'
      + '<td class="answer">'+esc(t.q)+'</td><td class="answer">'+(t.state === 'done' ? esc(t.a)
        : '<small>'+(t.state === 'refused' ? 'AI가 답하지 않은 질문입니다.' : 'AI의 답을 기다리는 중입니다.')+'</small>')+'</td>'
      + '<td>'+esc(when(t.at))+'</td><td><button type="button" data-del="'+esc(t.id)+'">지우기</button></td></tr>').join('');
    $('results').innerHTML = head + (list.length
      ? '<table><thead><tr>'+['학생','활동','학생의 질문','AI의 답','시각',''].map(h => '<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table>'
      : '<p class="empty">'+(chatPick ? '이 학생이 나눈 대화가 아직 없습니다.' : '아직 나눈 대화가 없습니다.')+'</p>');
  }
  async function deleteChat(id) {
    if (!confirm('이 대화를 지울까요? 학생의 질문과 AI의 답이 서버의 대화 기록에서 함께 지워집니다.')) return;
    if (!session) { chatData.turns = chatData.turns.filter(t => String(t.id) !== id); drawChats(); return; }
    try { await rpc('asi_teacher_chat_delete',{p_tok:session.token,p_id:Number(id)}); }
    catch (e) { notify('대화를 지우지 못했습니다. '+e.message,true); }
    await loadChats(); render();
  }
  function show(title, mode) {
    source = mode;
    $('title').textContent = title;
    $('start').hidden = true;
    $('board').hidden = false;
    $('invite').hidden = $('refresh').hidden = $('names').hidden = !session;
    if (session) {
      $('code').textContent = session.code;
      $('url').value = new URL('./?code=' + encodeURIComponent(session.code), location.href).href;
    }
    render();
  }
  async function refresh() {
    if (!session || polling) return;
    polling = true;
    $('refresh').disabled = true;
    try {
      const [data] = await Promise.all([rpc('asi_teacher_answers',{p_tok:session.token,p_path:['middle']}),
        loadLive(), view === 'chats' ? loadChats() : null]);
      if (!Array.isArray(data)) throw new Error('답안 목록을 확인할 수 없습니다.');
      rows = data.filter(r => r && typeof r.student_no === 'string' && typeof r.name === 'string'
        && (valid(r.value) || (r.value === null && !r.updated_at)))
        .sort((a,b) => Number(a.student_id)-Number(b.student_id))
        .map(r => ({id:r.student_id,name:r.student_no+'번 '+r.name,data:r.value}));
      const bad = data.length - rows.length;
      notify('입장 '+rows.length+'명 · '+new Date().toLocaleTimeString('ko-KR')+' 확인 · 5초마다 갱신'+(bad ? ' · 다른 형식의 기록 '+bad+'건 제외' : ''), !!bad);
      render();
    } catch (e) {
      notify('동기화 실패 · '+e.message+' 현재 표는 마지막으로 확인한 기록입니다.',true);
      if (['expired','no_session'].includes(e.code)) { session = null; $('refresh').hidden = true; }
    } finally { polling = false; $('refresh').disabled = false; }
  }
  function disableForms(b) {
    document.querySelectorAll('#start button').forEach(el => { el.disabled = b; });
  }
  async function enter(e) {
    e.preventDefault();
    const create = e.target.id === 'create', f = e.target.elements, p_pass = f.pass.value;
    disableForms(true);
    $('error').textContent = '수업을 여는 중입니다.';
    try {
      if (create) {
        const title = f.title.value.trim();
        if (!title) throw new Error('수업 이름을 입력하세요.');
        if (p_pass !== f.again.value) throw new Error('두 비밀번호를 같게 입력하세요.');
        const r = await rpc('asi_create_room',{p_program:'netzero',p_title:prefix+title,p_pass,p_school:''});
        if (!r?.token || !/^[A-Z0-9]{6}$/.test(r.code)) throw new Error('수업 정보를 확인하지 못했습니다.');
        session = r;
        show(title,'수업');
      } else {
        const code = normCode(f.code.value);
        await check(code);
        const r = await rpc('asi_teacher_login',{p_code:code,p_pass});
        const title = room(r.room, code).title.slice(prefix.length);
        if (!r.token) throw new Error('로그인 정보를 확인하지 못했습니다.');
        session = {token:r.token,code};
        show(title,'수업');
      }
      e.target.reset();
      await refresh();
    } catch (err) { $('error').textContent = err.message; }
    finally { disableForms(false); }
  }
  function sample() {
    const now = new Date().toISOString();
    rows = [5,4,5,2,1,3].map((n,i) => {
      const answers = {predict:i%2 ? '증가했다' : '감소했다',co2:'증가했다'};
      if (n >= 2) Object.assign(answers,{mix:'낮아졌다',amount:'늘었다'});
      if (n >= 3) Object.assign(answers,{keep:i%2 ? '유지':'수정',why:i===5
        ? '화석 연료 비율이 낮아지면 배출량은 반드시 줄어든다.'
        : '전체 에너지 사용량이 달라지면 비율이 낮아져도 사용량은 늘 수 있다.'});
      if (n >= 4) Object.assign(answers,{qa:'확인 가능',qb:'추가 자료 필요',more:['교통 부문 배출량']});
      if (n >= 5) Object.assign(answers,i === 0 ?
        {policy:'태양광 발전 늘리기',reason:'화석연료 비율이 여전히 높아요. 학교 옥상에서 전기를 생산해 화석연료 발전을 일부 대체하면 좋겠어요.'} :
        {policy:'대중교통 이용 늘리기',reason:'배출량이 1990년보다 늘었어요. 승용차 대신 버스를 타면 휘발유 사용량을 줄일 수 있어요.'});
      if (n >= 5) Object.assign(answers,i === 0 ?
        {place:'학교',policy2:'건물 단열 개선하기',plan:'학교 옥상 두 곳에 태양광 판을 놓고 교실 창문을 이중창으로 바꿔요.',concern:'설치비가 많이 들어요. 한 동씩 나누어 설치하면 부담을 줄일 수 있어요.',cityCheck:'학교 지붕의 태양광은 잘 나타났어요. 운동장 옆에 나무를 더 심고 싶어요.'} :
        {place:'도로와 정류장',policy2:'자전거길과 걷는 길 늘리기',plan:'큰길 두 곳에 버스 전용 차로를 만들고 학교 앞에 자전거길을 놓아요.',concern:'차로가 줄어 길이 막힐 수 있어요. 출근 시간에 버스를 더 자주 다니게 해요.',cityCheck:'버스 차로는 잘 보여요. 정류장을 학교 가까이에 두고 싶어요.'});
      if (i === 1) Object.assign(answers,{place:'주택과 아파트',policy:'건물 단열 개선하기',policy2:'태양광 발전 늘리기',plan:'오래된 아파트의 창문을 이중창으로 바꾸고 옥상에 태양광 판을 놓아요.',reason:'난방에 쓰는 에너지를 줄이면 화석연료도 덜 써요.'});
      if (answers.place) Object.assign(answers,{city:JSON.stringify(window.MiddleCity.fromChoices({place:answers.place,first:answers.policy,second:answers.policy2})),cityBy:'choice'});
      if (i === 2) Object.assign(answers,{extra:'감소했다',limit:'승용차를 버스로 바꾸면 얼마나 줄일 수 있는지 알려면 승용차 배출량부터 알아야 해요.',more:['교통 부문 배출량','발전·산업 등 다른 부문 배출량','자동차 등록 대수와 주행 거리']});
      return {id:i+1,data:{schema,updatedAt:now,level:i===2 ? '심화' : '기본',done:steps.map((_,j)=>j<n),answers,
        evidence:['대한민국 CO₂ 배출량 1990년 250.5 → 2024년 583.7백만 톤','대한민국 화석 연료 비율 1990년 85.1% → 2024년 82.5%'].slice(0,n),
        submittedAt:n===5 ? now : null}};
    });
    // AI 대화 예시: 질문과 답 모두 이 수업 화면에 있는 자료만 쓴다
    const at = m => new Date(Date.now() - m*60000).toISOString();
    const turns = [
      {id:3,student_id:6,step:0,q:'백만 톤이 무슨 뜻이에요?',state:'done',at:at(4),
        a:'1백만 톤은 100만 톤이에요. 자료실의 이산화 탄소 설명에도 나와 있어요. 그래프에서 2024년 값은 몇 백만 톤인가요?'},
      {id:2,student_id:4,step:3,q:'나 문장은 맞는 말이에요?',state:'done',at:at(9),
        a:'나 문장은 무엇이 원인이라고 말하고 있나요? 화면의 두 근거 가운데 자동차에 관한 자료가 있는지 먼저 확인해 볼까요?'},
      {id:1,student_id:1,step:1,q:'비율이 낮아졌는데 왜 사용량이 늘어요?',state:'done',at:at(15),
        a:'가상 실험에서 전체 사용량을 100에서 150으로 바꿨을 때 화석 연료 사용량 막대는 어떻게 변했나요? 비율과 사용량 가운데 무엇을 비교하고 있는지 먼저 적어 볼까요?'}];
    chatData = {turns,total:{count:turns.length,students:new Set(turns.map(t => t.student_id)).size}};
    show('예시 수업','예시');
    notify('가상 학생 6명의 예시입니다. 실제 수업에 전송되지 않습니다.');
  }
  async function loadFiles() {
    const files = [...$('files').files];
    $('files').value = '';
    if (!files.length) return;
    const records = [];
    let bad = 0;
    disableForms(true);
    for (const f of files) {
      try {
        if (f.size > 5000000) throw new Error();
        const x = JSON.parse(await f.text());
        if (valid(x)) records.push({data:x});
        else if (x?.schema === groupSchema && Array.isArray(x.records)) {
          for (const item of x.records) {
            if (item && (item.data === null || valid(item.data))) records.push({data:item.data});
            else bad++;
          }
        } else bad++;
      } catch { bad++; }
    }
    disableForms(false);
    if (!records.length) { $('error').textContent = '읽을 수 있는 중학교 1차시 답안이 없습니다. JSON 파일을 확인하세요.'; return; }
    rows = records;
    show('불러온 답안','파일');
    notify('이 기기에서만 확인 · '+rows.length+'건 불러옴'+(bad ? ' · 잘못된 파일 또는 답안 '+bad+'건 제외' : ''),!!bad);
  }
  function download(ext) {
    // 학생 파일에 포함된 임의의 메타데이터와 명단 정보를 내보내지 않는다.
    const records = rows.map(({data:d},i) => ({alias:alias(i),data:d && {
      schema,updatedAt:d.updatedAt,submittedAt:d.submittedAt || null,level:d.level,done:d.done,evidence:d.evidence,
      answers:Object.fromEntries([...list,...(ext === 'json' ? ['city','cityBy'] : [])].filter(k=>k!=='evidence' && Object.hasOwn(d.answers,k)).map(k=>[k,d.answers[k]]))
    }}));
    const cell = x => {
      const s = String(x ?? '');
      return '"' + (/^\s*[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g,'""')+'"';
    };
    const csv = ext === 'csv';
    const content = csv ? '\uFEFF'+[['학생','과정','제출 시각',...steps,...Object.values(fields)],
      ...records.map(({alias,data:d}) => [alias,d?.level,d?.submittedAt,...steps.map((_,j)=>d?.done[j]?'완료':''),...list.map(k=>value(d,k))])]
      .map(line=>line.map(cell).join(',')).join('\r\n') : JSON.stringify({schema:groupSchema,source,records},null,2);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content],{type:csv?'text/csv;charset=utf-8':'application/json'}));
    a.download = '넷제로_중학교_1차시_'+source+'_'+new Date().toISOString().slice(0,10)+'.'+ext;
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }
  $('create').onsubmit = $('login').onsubmit = enter;
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText($('url').value); $('copy').textContent = '복사 완료'; }
    catch { $('url').select(); $('copy').textContent = '선택된 주소를 복사하세요'; }
    setTimeout(()=>{ $('copy').textContent = '학생 링크 복사'; },2600);
  };
  $('field').innerHTML = list.map(k=>'<option value="'+k+'">'+fields[k]+'</option>').join('');
  $('field').onchange = $('showNames').onchange = render;
  $('refresh').onclick = refresh;
  $('answers').onclick = () => { view = 'answers'; render(); };
  $('progress').onclick = () => { view = 'progress'; render(); };
  $('cities').onclick = () => { view = 'cities'; render(); };
  $('chats').onclick = async () => {
    view = 'chats'; render();
    if (session) { await loadChats(); if (view === 'chats') render(); }
  };
  $('chatStudent').onchange = e => { chatPick = e.target.value; render(); };
  $('results').addEventListener('click', e => { const b = e.target.closest('[data-del]'); if (b) deleteChat(b.dataset.del); });
  $('cruiseToggle').onclick = () => setCruise(!cruiseLive);
  $('chatToggle').onclick = () => setChat(chatLive?.on ? {on:false} : {on:true,limit:+$('chatLimit').value || 20});
  $('chatLimit').onchange = () => { if (chatLive?.on) setChat({on:true,limit:+$('chatLimit').value || 20}); };
  $('openFiles').onclick = () => $('files').click();
  $('files').onchange = loadFiles;
  $('csv').onclick = () => download('csv');
  $('json').onclick = () => download('json');
  $('close').onclick = async () => {
    if (session) {
      const tok = session.token;
      session = null;
      $('board').hidden = true;
      try { await rpc('asi_teacher_logout',{p_tok:tok},{timeout:3000}); } catch {}
    }
    location.replace('teacher.html');
  };
  if (new URLSearchParams(location.search).get('demo') === '1') sample();
  setInterval(() => { if (!document.hidden) refresh(); },5000);
})();

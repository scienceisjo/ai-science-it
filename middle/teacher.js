(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const {esc, rpc, normCode} = window.ASI;
  const {prefix, schema, valid, check, room} = window.MiddleClass;
  const steps = ['배출량 읽기','에너지 비율','예상 다시 보기','AI 설명 확인','도시 제안서'];
  const fields = {policy:'제안한 정책', evidence:'선택한 근거', reason:'근거와 정책의 연결',predict:'처음 예상',co2:'배출량 변화',mix:'화석연료 비율',amount:'가상 실험 사용량',keep:'예상 유지 또는 수정',why:'판단한 이유',qa:'AI 설명 ①',qb:'AI 설명 ②',more:'추가로 필요한 자료',limit:'더 확인할 점',extra:'기간 비교'};
  const groupSchema = schema + '-class';
  const list = Object.keys(fields);
  let rows = [], session, polling = false, answers = false, source = '';
  const alias = i => '학생 ' + String(i + 1).padStart(2,'0');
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
    $('progress').setAttribute('aria-pressed', !answers);
    $('answers').setAttribute('aria-pressed', answers);
    $('question').hidden = !answers;
    const key = $('field').value;
    const heads = ['학생','과정',...(answers ? [fields[key]] : steps),'제출'];
    const body = rows.map(({data:d,name},i) => {
      const who = $('showNames').checked && name ? name : alias(i);
      const cells = answers ? '<td class="answer">'+esc(value(d,key) || '—')+'</td>'
        : steps.map((_,j) => d?.done[j] ? '<td class="done">완료</td>' : '<td>—</td>').join('');
      return '<tr><th scope="row">'+esc(who)+'</th><td>'+(d?.level || '—')+'</td>'+cells+
        (d?.submittedAt ? '<td class="done">제출</td>' : '<td>미제출</td>')+'</tr>';
    }).join('');
    $('results').innerHTML = rows.length ? '<table><thead><tr>'+heads.map(h => '<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table>'
      : '<p class="empty">입장한 학생의 기록이 여기에 표시됩니다.</p>';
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
      const data = await rpc('asi_teacher_answers',{p_tok:session.token,p_path:['middle']});
      if (!Array.isArray(data)) throw new Error('답안 목록을 확인할 수 없습니다.');
      rows = data.filter(r => r && typeof r.student_no === 'string' && typeof r.name === 'string'
        && (valid(r.value) || (r.value === null && !r.updated_at)))
        .sort((a,b) => Number(a.student_id)-Number(b.student_id))
        .map(r => ({name:r.student_no+'번 '+r.name,data:r.value}));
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
      if (i === 2) Object.assign(answers,{extra:'감소했다',limit:'승용차를 버스로 바꾸면 얼마나 줄일 수 있는지 알려면 승용차 배출량부터 알아야 해요.',more:['교통 부문 배출량','발전·산업 등 다른 부문 배출량','자동차 등록 대수와 주행 거리']});
      return {data:{schema,updatedAt:now,level:i===2 ? '심화' : '기본',done:steps.map((_,j)=>j<n),answers,
        evidence:['대한민국 CO₂ 배출량 1990년 250.5 → 2024년 583.7백만 톤','대한민국 화석 연료 비율 1990년 85.1% → 2024년 82.5%'].slice(0,n),
        submittedAt:n===5 ? now : null}};
    });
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
      answers:Object.fromEntries(list.filter(k=>k!=='evidence' && Object.hasOwn(d.answers,k)).map(k=>[k,d.answers[k]]))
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
  $('answers').onclick = () => { answers = true; render(); };
  $('progress').onclick = () => { answers = false; render(); };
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

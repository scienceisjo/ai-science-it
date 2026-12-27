// 중학교 수업의 방, 학생 세션, 답안 형식을 고교 앱과 구분한다.
(() => {
  'use strict';
  const prefix = '[중학교] ', schema = 'middle-nz-v1';
  const sessionKey = schema + ':session';
  const api = window.ASI;
  const iso = s => typeof s === 'string' && /^\d{4}-\d\d-\d\dT/.test(s) && Number.isFinite(Date.parse(s));
  const strings = x => Array.isArray(x) && x.length <= 20 && x.every(s => typeof s === 'string' && s.length <= 2000);
  function valid(x) {
    return !!x && x.schema === schema && iso(x.updatedAt) && ['기본','심화'].includes(x.level)
      && Array.isArray(x.done) && x.done.length === 5 && x.done.every(d => typeof d === 'boolean')
      && typeof x.answers === 'object' && !!x.answers && !Array.isArray(x.answers)
      && Object.entries(x.answers).every(([k,v]) => k === 'more' ? strings(v) : typeof v === 'string' && v.length <= 5000)
      && strings(x.evidence) && x.evidence.length <= 2
      && (x.submittedAt == null || (iso(x.submittedAt) && x.done.every(Boolean)
        && x.evidence.length === 2 && x.answers.more?.length > 0
        && ['predict','co2','mix','amount','keep','why','qa','qb','policy','reason',...(x.level === '심화' ? ['limit','extra'] : [])]
          .every(k => x.answers[k]?.trim())));
  }
  function room(r, code) {
    if (!r) throw new Error(api.MSG.no_room);
    if (r.code !== code || r.program !== 'netzero' || !r.title?.startsWith(prefix))
      throw new Error('중학교용 넷제로 시티 입장 코드를 확인해 주세요.');
    return r;
  }
  async function check(code) {
    if (!/^[A-Z0-9]{6}$/.test(code)) throw new Error('입장 코드 6자리를 확인해 주세요.');
    return room(await api.rpc('asi_room_public', {p_code: code}), code);
  }
  let student = null, pending = null, busy = false, blocked = false, timer, message = '';
  function status(text) {
    message = text;
    window.dispatchEvent(new Event('middle-class-change'));
  }
  function read(key, storage) {
    try { return JSON.parse(storage.getItem(key)); } catch { return null; }
  }
  function remember() {
    sessionStorage.setItem(sessionKey, JSON.stringify(student));
  }
  function unwrap(r) {
    if (!r || !Number.isInteger(r.rev) || r.rev < 0 || (r.rev ? !valid(r.data?.middle) : r.data !== null))
      throw new Error('중학교 답안 형식을 확인할 수 없어 전송을 중지했어요.');
    return r.data?.middle || null;
  }
  async function send() {
    if (busy || !student || !pending || blocked) return;
    busy = true;
    const current = pending;
    status('전송 중…');
    let wait = 0;
    try {
      const r = await api.rpc('asi_save', {
        p_token: student.token, p_base_rev: student.rev,
        p_data: {middle: current}, p_progress: {schema, done: current.done, submitted: !!current.submittedAt}
      });
      if (r?.conflict) {
        blocked = true;
        status('다른 기기에서 수정했어요. 새로고침해 주세요.');
        return;
      }
      if (!r?.ok || r.rev !== student.rev + 1) throw new Error('서버 응답을 확인하지 못했어요.');
      if (current === pending) pending = null;
      student.rev = r.rev;
      student.dirty = !!pending;
      remember();
      status(pending ? '전송 대기' : current.submittedAt ? '제출 완료' : '수업에 저장됨');
    } catch (e) {
      wait = 9000;
      blocked = ['records_locked','no_student','bad_data','bad_progress','too_long'].includes(e.code);
      status('전송 실패 · ' + e.message + (blocked ? '' : ' 다시 시도합니다.'));
    } finally {
      busy = false;
      if (pending && !blocked) timer = setTimeout(send, wait);
    }
  }
  function sync(record) {
    if (!student) return;
    if (!valid(record)) { status('답안 형식 오류 · 전송하지 못했어요.'); return; }
    pending = JSON.parse(JSON.stringify(record));
    student.dirty = true;
    try { remember(); } catch { status('기기에 수업 정보를 저장할 수 없어요.'); }
    if (blocked || busy) return;
    status('전송 대기');
    clearTimeout(timer);
    timer = setTimeout(send, record.submittedAt ? 0 : 750);
  }
  function cleanURL() {
    const url = new URL(location.href);
    url.searchParams.delete('code');
    history.replaceState(null, '', url);
  }
  function join(code = '') {
    if (student || document.querySelector('#nzJoin')) return;
    // 새 방에는 선택한 과정만 가져온다. 개인용 답안은 읽거나 전송하지 않는다.
    const chosen = document.querySelector('.levels [aria-pressed="true"]');
    const advanced = chosen ? chosen.dataset.action === 'level1' : new URLSearchParams(location.search).get('level') === '3';
    const dialog = document.createElement('dialog');
    dialog.id = 'nzJoin';
    dialog.setAttribute('aria-labelledby','nzJoinHeading');
    dialog.innerHTML = '<style>#nzJoin{margin:auto;position:fixed;inset:0;width:min(430px,92vw);max-height:90dvh;overflow:auto;background:#fffef8;color:#143f39;padding:25px;border:0;border-radius:20px;font:16px/1.5 "Malgun Gothic",sans-serif;box-sizing:border-box}#nzJoin::backdrop{background:#002922aa}#nzJoin h2{font-size:23px;margin:0}#nzJoin label{display:block;font-weight:700;margin:12px 0}#nzJoin p{font-size:14px;margin:10px 0}#nzJoin [role=alert]{color:#9f311b}#nzJoin input,#nzJoin button{font:inherit;border:1px solid #94b7ad;border-radius:10px;padding:10px;background:white;color:inherit;box-sizing:border-box}#nzJoin input{display:block;width:100%;margin-top:4px}#nzJoin button{cursor:pointer;font-weight:bold}#nzJoin button[type=submit]{background:#04695c;color:white}</style>'
      + '<form autocomplete="off"><h2 id="nzJoinHeading">중학교 수업 입장</h2>'
      + '<p>이 수업에서 쓴 답과 진행 상황은 선생님께 전송돼요. 개인 활동 기록은 따로 남아요.</p>'
      + '<label>입장 코드<input name="code" maxlength="16" required></label>'
      + '<label>출석 번호<input name="number" inputmode="numeric" pattern="[0-9]{1,4}" maxlength="4" required></label>'
      + '<label>별명<input name="nick" required maxlength="20" placeholder="실명은 쓰지 마세요"></label>'
      + '<p>다시 입장할 때도 같은 출석 번호와 별명을 써 주세요.</p><p role="alert"></p>'
      + '<div style="display:flex;flex-wrap:wrap;gap:8px"><button type="submit">입장하기</button><button type="button">개인 활동으로 돌아가기</button></div></form>';
    document.body.append(dialog);
    const form = dialog.querySelector('form'), fields = form.elements;
    fields.code.value = typeof code === 'string' ? code : '';
    dialog.onclose = () => { cleanURL(); dialog.remove(); };
    dialog.querySelector('[type=button]').onclick = () => dialog.close();
    form.onsubmit = async e => {
      e.preventDefault();
      const box = dialog.querySelector('[role=alert]'), submit = dialog.querySelector('[type=submit]');
      submit.disabled = true;
      box.textContent = '입장 코드를 확인하고 있어요.';
      try {
        const c = api.normCode(fields.code.value), no = String(Number(fields.number.value)), nick = fields.nick.value.trim();
        if (!nick || no === '0') throw new Error('출석 번호와 별명을 확인해 주세요.');
        await check(c);
        if (!dialog.open) return;
        const r = await api.rpc('asi_join', {p_code:c, p_no:no, p_name:nick});
        if (!dialog.open) return;
        room(r.room, c);
        if (!r.token || r.student_no !== no) throw new Error('입장 정보를 다시 확인해 주세요.');
        if (r.record) unwrap(r.record);
        const key = schema + ':class:' + c + ':' + crypto.getRandomValues(new Uint32Array(3)).join('-');
        if (r.record) localStorage.setItem(key, JSON.stringify(r.record.data.middle));
        sessionStorage.setItem(sessionKey, JSON.stringify({key, code:c, token:r.token, nick, advanced, rev:r.record?.rev || 0, dirty:false}));
        cleanURL();
        location.reload();
      } catch (err) {
        box.textContent = err.code === 'name_mismatch' ? '이미 입장한 번호예요. 처음 쓴 별명을 확인해 주세요.' : err.message;
        submit.disabled = false;
      }
    };
    dialog.showModal();
    (fields.code.value ? fields.number : fields.code).focus();
  }
  async function boot() {
    const code = api.normCode(new URLSearchParams(location.search).get('code'));
    const saved = read(sessionKey, sessionStorage);
    if (!saved?.token || typeof saved.key !== 'string' || !saved.key.startsWith(schema + ':class:' + saved.code + ':')) {
      if (code) join(code);
      return null;
    }
    student = saved;
    if (code && code !== saved.code) {
      if (confirm('다른 수업의 링크입니다. 현재 수업에서 나가고 새로 입장할까요?' + (saved.dirty ? ' 전송되지 않은 답이 있어요.' : ''))) {
        sessionStorage.removeItem(sessionKey);
        student = null;
        join(code);
        return null;
      }
    }
    if (code) cleanURL();
    const key = student.key, local = read(key, localStorage);
    let record = valid(local) ? local : null;
    try {
      await check(student.code);
      const r = await api.rpc('asi_load', {p_token:student.token});
      const remote = unwrap(r);
      if (record && student.dirty && remote && r.rev !== student.rev) {
        if (!confirm('다른 기기에서도 저장했어요. 이 기기의 답으로 수업 답을 바꾸려면 확인을 누르세요. 취소하면 서버 답을 불러옵니다.')) student.dirty = false;
      }
      student.rev = r.rev;
      if (record && student.dirty) sync(record);
      else {
        record = remote;
        student.dirty = false;
        remember();
        status(record?.submittedAt ? '제출 완료' : '수업 연결됨');
      }
    } catch (e) {
      blocked = true;
      status('수업 연결 실패 · 새로고침해 주세요. ' + e.message);
    }
    if (!record && student.advanced) {
      record = {schema,updatedAt:new Date().toISOString(),level:'심화',done:Array(5).fill(false),answers:{},evidence:[],submittedAt:null};
    }
    return {key,record};
  }
  function leave() {
    if (!student || !confirm(student.dirty ? '전송되지 않은 답이 사라져요. 그래도 나갈까요?' : '이 수업에서 나가고 기기의 수업 기록을 지울까요? 서버 기록은 유지됩니다.')) return;
    clearTimeout(timer);
    sessionStorage.removeItem(sessionKey);
    localStorage.removeItem(student.key);
    student = null;
    cleanURL();
    location.reload();
  }
  window.addEventListener('online',send);
  document.addEventListener('visibilitychange', () => { if (document.hidden) send(); });
  window.MiddleClass = {boot, join, leave, sync, status:() => message, joined:() => !!student, name:() => student?.nick || '', token:() => student?.token || '', prefix, check, room, valid, schema, cruiseRef:'middle-cruise'};
})();

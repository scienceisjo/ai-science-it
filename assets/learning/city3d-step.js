/* 4차시 4단계(3D 결과 검증)의 「3D 도시 만들기」(2026-12-22)
   3단계에서 쓴 3D 프롬프트(S.simple.l4.pf)를 서버(Edge Function asi-ai 의 action "city3d")로 보내면
   Claude 가 정해 둔 부품으로 도시 배치표를 만들고, city3d.js 가 그 배치표를 그린다.
   학생 AI 대화와 같은 열림(선생님 화면의 AI 대화 열기)과 같은 한 시간 횟수를 쓴다. 열림은 서버가 판단한다.
   버튼은 만드는 동안에만 끈다. 만들 수 없을 때 누르면 까닭을 보여 주고 city3d_fail 로 적는다(2026-12-27, 수업에서 버튼이 켜지지 않는다는 까닭을 알 수 없었다).
   5단계(최종 산출물)에도 같은 칸을 띄운다. 이미 5단계까지 간 학생이 4단계로 돌아가지 않아도 만들고 볼 수 있다.
   비교집단도 만들 수 있다(3D 결과 검증은 두 집단이 함께 하는 활동이고, AI 코치 질문과는 다르다).
   결과는 S.city3d 에 둔다(S.simple 은 iframe 이 통째로 덮어쓰므로 따로 둔다). simple-embed.js 다음에 불러온다. */
(() => {
  'use strict';
  const NZ = window.NZSimple;
  if (!NZ || !NZ.active || !Array.isArray(NZ.PF) || !window.City3D || !window.THREE) return;
  if (typeof INQUIRY_PAGE === 'undefined' || !INQUIRY_PAGE) return;
  const L = 3, STEP = 3, LAST = 4;

  const MSG = {
    chat_closed: '아직 AI 대화가 열려 있지 않아요. 선생님이 열면 바로 만들 수 있어요.',
    too_many: '한 시간에 할 수 있는 AI 대화와 3D 만들기를 모두 썼어요. 조금 뒤에 다시 해 주세요.',
    chat_busy: 'AI가 내 다른 질문에 답하는 중이에요. 답이 온 뒤에 다시 눌러 주세요.',
    bad_body: '프롬프트를 3000자 안으로 줄여 주세요.',
    refusal: 'AI가 이 프롬프트로는 도시를 만들지 않았어요. 3단계에서 도시 계획 내용으로 고친 뒤 다시 눌러 주세요.',
    rate_limited: 'AI에게 요청이 몰렸어요. 1분쯤 뒤에 다시 눌러 주세요.',
    network: '인터넷 연결을 확인한 뒤 다시 눌러 주세요.',
    timeout: '시간이 너무 오래 걸렸어요. 다시 눌러 주세요.',
    no_student: '수업 참여가 끊겼어요. 화면을 새로 고친 뒤 다시 들어와 주세요.'
  };
  // 키가 없거나, 서버 함수를 아직 새 판으로 올리지 않았을 때(예전 판은 학생 열쇠를 선생님 열쇠로 읽어 expired 로 답한다)
  const NOT_READY = ['ai_no_key', 'ai_missing', 'not_installed', 'bad_action', 'expired', 'no_session'];
  const NOT_READY_MSG = '3D 만들기가 아직 준비되지 않았어요. 선생님께 말씀해 주세요.';
  const FAILED_MSG = 'AI가 도시를 만들지 못했어요. 다시 눌러 주세요.';
  const NO_VIEW_MSG = '3D 화면을 열지 못했어요. 화면을 새로 고쳐 주세요. 만든 도시는 저장되어 있어요.';

  let viewer = null, busy = false, info = '', error = '', wasOpen = null, blockedBy = '', tries = 0;
  const shows = (l, s) => l === L && (s === STEP || s === LAST);
  const here = () => shows(S.lesson, (S.steps || [])[L]);
  const saved = () => (S.city3d && typeof S.city3d === 'object' && S.city3d.layout) ? S.city3d : null;
  // netzero-simple 의 promptText() 와 같은 모양([칸 이름] 값 줄). 칸이 모두 비면 빈칸
  function promptNow() {
    const pf = (S.simple && S.simple.l4 && S.simple.l4.pf) || {};
    if (!NZ.PF.some(([k]) => String(pf[k] || '').trim())) return '';
    return NZ.PF.map(([k, n]) => '[' + n + '] ' + String(pf[k] || '')).join('\n');
  }
  function access() {
    const CL = window.ClassLink, ses = CL && CL.active ? CL.session : null;
    if (!ses || !ses.token) return { code: 'no_session', why: '수업에 참여하면 3D 도시를 만들 수 있어요.' };
    const chat = (CL.live || {}).chat, open = !!(chat && chat.on);
    if (!promptNow()) return { open, code: 'no_prompt', why: '3단계에서 3D 프롬프트를 먼저 써 주세요.' };
    return { token: ses.token, open };
  }

  function panel(s) {
    return '<section class="city3d-step" id="city3d-step" aria-labelledby="c3-title">'
      + '<div class="c3-top"><div><h3 id="c3-title">3D 도시 만들기</h3>'
      + '<p>3단계에서 쓴 3D 프롬프트를 AI에게 보내 3D 도시를 만들어요. AI는 정해 둔 부품(건물, 지붕, 발전 시설, 나무, 길, 차)으로 도시를 짓고, 프롬프트에 없는 부분은 스스로 정해서 채워요. '
      + (s === LAST ? '여기서 만든 도시는 4단계에서도 보여요. 4단계 표에서 내 계획과 비교해요.' : '만든 도시를 내 계획과 비교해서 아래 표를 채워요.') + '</p></div>'
      + '<button type="button" class="c3-make" id="c3-make">3D 만들기</button></div>'
      + '<p class="c3-msg" id="c3-msg" role="status" aria-live="polite"></p>'
      + '<div class="c3-view" id="c3-view"><p class="c3-empty">아직 만든 도시가 없어요.</p></div>'
      + '<p class="c3-fine">끌어서 돌리고, 휠이나 두 손가락으로 크게 볼 수 있어요. 바닥의 방위표로 북쪽과 남쪽을 확인할 수 있어요.</p>'
      + '</section>';
  }

  function update() {
    const box = document.getElementById('city3d-step');
    if (!box) { drop(); return; }
    const btn = box.querySelector('#c3-make'), msg = box.querySelector('#c3-msg');
    const a = access(), p = promptNow(), s = saved();
    if (wasOpen !== null && wasOpen !== !!a.open) error = '';   // 선생님이 열거나 닫으면 앞의 안내는 지운다
    if (blockedBy && blockedBy !== a.code) { error = ''; blockedBy = ''; }
    wasOpen = !!a.open;
    btn.textContent = busy ? '만드는 중' : s ? '다시 만들기' : '3D 만들기';
    btn.disabled = busy;
    btn.classList.toggle('off', !a.token || !a.open);
    let m = '', bad = false;
    if (busy) m = 'AI가 3D 도시를 만들고 있어요.';
    else if (error) { m = error; bad = true; }
    else if (!a.token) m = a.why;
    else if (!a.open) m = '선생님이 AI 대화를 열면 3D 도시를 만들 수 있어요.';
    else if (s && s.prompt !== p) m = '도시를 만든 뒤에 3단계 프롬프트가 바뀌었어요. 다시 만들면 바뀐 프롬프트로 만들어요.';
    else m = info;
    if (msg.textContent !== m) msg.textContent = m;
    msg.classList.toggle('err', bad);
  }

  function drop() { const v = viewer; viewer = null; if (v) { try { v.dispose(); } catch (e) {} } }
  function show() {
    const box = document.getElementById('city3d-step'), s = saved();
    if (!box) { drop(); return; }
    if (!s) return;
    const el = box.querySelector('#c3-view');
    if (viewer && el.contains(viewer.canvas)) { if (viewer.at !== s.at) { viewer.set(s.layout); viewer.at = s.at; } return; }
    drop();
    const empty = el.querySelector('.c3-empty'); if (empty) empty.remove();
    try {
      viewer = City3D.mount(el, s.layout); viewer.at = s.at; tries = 0;
      if (error === NO_VIEW_MSG) error = '';
      // 기기가 그래픽 자원을 거두어 가면 지우고, 아래 1.5초 확인에서 다시 그린다
      viewer.canvas.addEventListener('webglcontextlost', e => { if (viewer && viewer.canvas === e.target) drop(); });
    } catch (e) { viewer = null; if (++tries >= 4) error = NO_VIEW_MSG; }
  }

  async function make() {
    if (busy) return;
    const a = access(), p = promptNow();
    if (!a.token) {
      error = a.why; blockedBy = a.code; update();
      try { log('city3d_fail', { code: a.code }); } catch (x) {}
      return;
    }
    busy = true; info = ''; error = ''; blockedBy = ''; update();
    try {
      const r = await ASI.ai({ token: a.token, action: 'city3d', text: p });
      const before = saved();
      S.city3d = { layout: City3D.clean(r && r.layout), prompt: p, summary: String((r && r.summary) || '').slice(0, 4000), id: (r && r.id) || null, at: new Date().toISOString(), n: ((before && before.n) || 0) + 1 };
      if (Number.isInteger(r && r.left) && Number.isInteger(r && r.limit)) info = 'AI 대화와 3D 만들기를 합쳐 한 시간에 ' + r.limit + '번까지 할 수 있어요. 지금 ' + r.left + '번 더 할 수 있어요.';
      try { log('city3d_make', { n: S.city3d.n }); } catch (e) { save(); }
    } catch (e) {
      const code = e && (e.raw || e.code);
      error = MSG[code] || (NOT_READY.includes(code) ? NOT_READY_MSG : FAILED_MSG);
      try { log('city3d_fail', { code: String(code || ''), open: !!a.open }); } catch (x) {}
    } finally {
      busy = false;
      if (document.getElementById('city3d-step')) show();
      update();
    }
  }

  // 4단계와 5단계 본문 위에 붙인다(지도 화면의 숨은 패널에서는 띄우지 않는다)
  const baseContent = getContent;
  getContent = function (l, s) {
    const html = baseContent.apply(this, arguments);
    return shows(l, s) ? panel(s) + html : html;
  };
  const baseRender = render;
  render = function () {
    const r = baseRender.apply(this, arguments);
    try { if (here() && document.getElementById('city3d-step')) { show(); update(); } else drop(); } catch (e) {}
    return r;
  };
  document.addEventListener('click', e => { if (e.target && e.target.closest && e.target.closest('#c3-make')) make(); });
  // 선생님이 AI 대화를 열고 닫는 것, 다른 단계에서 프롬프트를 고친 것을 버튼에 반영한다
  // 3D 화면을 열지 못했으면 네 번까지 다시 연다
  setInterval(() => {
    try {
      if (!document.getElementById('city3d-step')) { drop(); tries = 0; return; }
      if (saved() && !viewer && tries < 4) show();
      update();
    } catch (e) {}
  }, 1500);

  const css = document.createElement('style');
  css.textContent = '.city3d-step{margin:0 0 14px;padding:16px 18px;border:1px solid var(--line,#d9e2e2);border-radius:10px;background:#fff}'
    + '.city3d-step .c3-top{display:flex;gap:16px;align-items:flex-start;justify-content:space-between}'
    + '.city3d-step h3{margin:0 0 6px;font-size:1.05rem;color:var(--ink,#172b2c)}'
    + '.city3d-step .c3-top p{margin:0;line-height:1.6;color:var(--ink,#172b2c);max-width:72ch}'
    + '.city3d-step .c3-make{flex:none;min-height:44px;padding:0 18px;border:1px solid var(--green,#166758);border-radius:10px;background:var(--green,#166758);color:#fff;font:inherit;font-weight:700;cursor:pointer}'
    + '.city3d-step .c3-make:disabled{background:#9fb5ad;border-color:#9fb5ad;cursor:not-allowed}'
    + '.city3d-step .c3-make.off:not(:disabled){background:#fff;color:var(--green,#166758)}'
    + '.city3d-step .c3-make:focus-visible{outline:3px solid var(--blue,#226695);outline-offset:2px}'
    + '.city3d-step .c3-msg{margin:10px 0 0;min-height:1.5em;line-height:1.5;color:var(--muted,#5d6d70)}'
    + '.city3d-step .c3-msg.err{color:var(--coral,#b94636);font-weight:600}'
    + '.city3d-step .c3-view{position:relative;height:clamp(300px,52vh,460px);margin-top:10px;border-radius:8px;overflow:hidden;background:#e7f0ee}'
    + '.city3d-step .c3-empty{position:absolute;inset:0;display:grid;place-items:center;margin:0;color:var(--muted,#5d6d70)}'
    + '.city3d-step .c3-fine{margin:8px 0 0;font-size:.9rem;color:var(--muted,#5d6d70)}'
    + '@media (max-width:700px){.city3d-step .c3-top{flex-direction:column}}';
  document.head.appendChild(css);
})();

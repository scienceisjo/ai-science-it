// 중학교 학생 AI 대화(2026-12-21). 고교 앱(assets/class/link-core.js)의 대화 창과 같은 규칙을 따른다.
// 선생님이 교사 화면에서 AI 대화를 열면 위쪽에 「AI 대화」 버튼이 생긴다. 학생이 쓴 말과 지금 화면(활동, 문항, 고른 답, 담은 근거)만
// 서버 함수 asi-ai 로 가고, 별명과 출석 번호는 보내지 않는다. 중학교 지침과 지난 대화는 서버가 붙인다(context.grade 'middle').
// 나눈 대화는 서버에 저장되어 교사 화면 「AI 대화」에서 모두 보인다.
(() => {
  'use strict';
  const api = window.ASI, C = window.MiddleClass, esc = api.esc;
  const ERR = {
    chat_closed: '선생님이 AI 대화를 닫았어요.',
    chat_busy: '앞에 보낸 질문의 답을 기다리고 있어요. 답이 온 뒤에 다시 보내 주세요.',
    too_many: '한 시간에 보낼 수 있는 질문을 모두 보냈어요. 조금 뒤에 다시 보내 주세요.',
    bad_body: '질문을 600자 안으로 써 주세요.',
    refusal: 'AI가 이 질문에는 답하지 않았어요. 탐구와 관련된 질문으로 바꿔서 다시 보내 주세요.',
    rate_limited: 'AI에게 질문이 몰렸어요. 1분쯤 뒤에 다시 보내 주세요.',
    ai_no_key: 'AI 대화가 아직 준비되지 않았어요. 선생님께 말씀해 주세요.',
    ai_missing: 'AI 대화가 아직 준비되지 않았어요. 선생님께 말씀해 주세요.',
    not_installed: 'AI 대화가 아직 준비되지 않았어요. 선생님께 말씀해 주세요.',
    no_student: '수업 참여 정보를 찾지 못했어요. 수업에서 나간 뒤 입장 코드로 다시 참여해 주세요.'
  };
  const bootAt = Date.now();
  let on = false, chat = null, sending = '', timer = 0, running = false, stopped = false, loading = false;
  let hooks = {note: () => {}, context: () => ({}), change: () => {}};

  const dlg = document.createElement('dialog');
  dlg.id = 'chat-dlg';
  dlg.setAttribute('aria-labelledby', 'chat-title');
  dlg.innerHTML = '<div class="sheet-head"><h2 id="chat-title">AI 대화</h2><button type="button" class="quiet" id="chat-close">닫기 ×</button></div>'
    + '<p>탐구하다 막히는 점을 AI에게 물어볼 수 있어요. AI는 지금 하고 있는 활동과 내가 고르거나 쓴 답을 읽고, 다음에 확인할 것을 질문으로 알려 줘요. 여기서 나눈 대화는 선생님도 볼 수 있어요.</p>'
    + '<div id="chat-log" aria-live="polite"></div><p id="chat-err" role="alert"></p>'
    + '<textarea id="chat-in" maxlength="600" rows="3" aria-label="AI에게 보낼 말" placeholder="지금 하고 있는 활동에서 궁금한 점이나 막히는 점을 써 주세요. 이름과 연락처는 쓰지 마세요. (600자까지)"></textarea>'
    + '<div class="end"><small id="chat-left"></small><button type="button" class="primary" id="chat-go">보내기</button></div>';
  document.body.append(dlg);
  const $ = id => dlg.querySelector('#' + id), input = $('chat-in'), err = $('chat-err');
  $('chat-close').onclick = () => dlg.close();
  $('chat-go').onclick = send;
  input.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } };

  function set(now) {
    if (now === on) return;
    on = now;
    if (Date.now() - bootAt > 5000) hooks.note(now ? '선생님이 AI 대화를 열었어요. 위쪽 「AI 대화」를 누르면 탐구하다 막히는 점을 물어볼 수 있어요.' : '선생님이 AI 대화를 닫았어요.');
    if (!now) { chat = null; if (dlg.open) dlg.close(); }
    hooks.change();
  }
  // 열림 여부와 지난 대화: 수업에 참여한 동안 15초마다(답을 기다리는 질문이 있고 창이 열려 있으면 4초마다) 묻는다
  async function load() {
    clearTimeout(timer);
    if (stopped || !C.joined() || !C.token()) { running = false; return; }
    running = true;
    if (loading) return;   // 묻는 중이면 그 결과가 다음 확인을 잡는다
    loading = true;
    if (!document.hidden) {
      try {
        const c = await api.rpc('asi_chat', {p_token: C.token()}, {timeout: 8000});
        if (c && c.on) { if (!sending) chat = c; set(true); }
        else set(false);
      } catch (e) {
        // 서버에 대화 함수가 없거나 학생 열쇠가 맞지 않으면 더 묻지 않는다
        if (e.code === 'not_installed' || e.raw === 'no_student') { stopped = true; running = loading = false; set(false); return; }
      }
      draw();
    }
    loading = false;
    const waiting = dlg.open && chat && chat.turns.some(t => t.state === 'pending');
    timer = setTimeout(load, waiting ? 4000 : 15000);
  }
  function start() { if (!running && !stopped && C.joined()) load(); }

  const turnHTML = t => /^\[3D 만들기\]/.test(t.q || '') ? '<small>제안서로 3D 도시 초안을 만들었어요.</small>' : '<div class="chat-turn"><p class="chat-q"><b>나</b>' + esc(t.q) + '</p>'
    + (t.state === 'done' ? '<p class="chat-a"><b>AI</b>' + esc(t.a) + '</p>'
      : t.state === 'refused' ? '<small>AI가 이 질문에는 답하지 않았어요.</small>'
      : '<small>AI가 답을 쓰고 있어요.</small>') + '</div>';
  function draw() {
    const c = chat || {limit: 20, left: null, turns: []};
    const turns = c.turns.concat(sending ? [{q: sending, state: 'pending'}] : []);
    const log = $('chat-log');
    log.innerHTML = turns.length ? turns.map(turnHTML).join('') : '<small>아직 나눈 대화가 없어요.</small>';
    log.scrollTop = log.scrollHeight;
    $('chat-left').textContent = c.left == null ? ''
      : c.left > 0 ? '한 시간에 ' + c.limit + '번까지 보낼 수 있어요. 지금 ' + c.left + '번 더 보낼 수 있어요.'
      : '한 시간에 보낼 수 있는 질문 ' + c.limit + '번을 모두 보냈어요. 조금 뒤에 다시 보낼 수 있어요.';
    const go = $('chat-go'), waiting = !!sending || c.turns.some(t => t.state === 'pending');
    go.disabled = waiting || c.left === 0;
    go.textContent = waiting ? '답을 기다리는 중' : '보내기';
  }
  function open(text) {
    if (!on) return;
    if (typeof text === 'string' && !input.value.trim()) input.value = text;
    err.textContent = '';
    draw();
    if (!dlg.open) dlg.showModal();
    load();
  }
  async function send() {
    if (sending || !on) return;
    const v = input.value.trim();
    if (!v) { input.focus(); return; }
    let ctx = {};
    try { ctx = hooks.context() || {}; } catch {}
    sending = v; err.textContent = ''; input.value = ''; draw();
    try {
      const r = await api.ai({token: C.token(), action: 'chat', text: v, context: ctx});
      sending = '';
      if (!on) return;
      if (!chat) chat = {on: true, limit: r.limit, left: r.left, turns: []};
      chat.turns.push({id: r.id, q: v, a: r.reply, state: 'done', at: new Date().toISOString()});
      chat.left = r.left; chat.limit = r.limit;
      draw();
      if (!dlg.open) hooks.note('AI의 답이 왔어요. 위쪽 「AI 대화」를 누르면 볼 수 있어요.');
    } catch (e) {
      sending = '';
      const raw = e && (e.raw || e.code);
      err.textContent = (e && (ERR[e.raw] || ERR[e.code] || e.message)) || '';
      if (raw !== 'refusal' && !input.value) input.value = v;   // 보내지 못한 글은 칸에 돌려놓는다(거절된 질문은 서버에 적혀 대화 목록에 보인다)
      if (raw === 'chat_closed') set(false);
      draw(); load();
    }
  }
  const button = () => on ? '<button type="button" data-action="chat" class="dark" id="chat-open" title="탐구하다 막히는 점을 AI에게 물어봐요">AI 대화</button>' : '';

  window.addEventListener('middle-class-change', start);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && running) load(); });
  window.MiddleChat = {
    setup(h) { hooks = Object.assign(hooks, h); start(); },
    button, open, isOpen: () => on
  };
})();

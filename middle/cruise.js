// 중학교 크루즈 모드(2026-12-27). 다음 장소까지 자동으로 걸어가 활동 화면을 열고, 기록을 저장하면 다음 장소로 이어 간다.
// 답을 고르고 쓰는 일과 「기록 저장」은 학생이 한다. 학생이 스스로 켜거나, 선생님이 교사 화면에서 반 전체에 켠다(켜 둔 동안 학생은 끌 수 없다).
// 선생님 신호는 서버의 수업 상태 screen 칸에 ref 'middle-cruise' 로 담는다(이미 있는 칸이라 SQL 추가분이 필요 없다).
(() => {
  'use strict';
  const api = window.ASI, C = window.MiddleClass;
  const OWN = 'middle-cruise', WAIT = 10, POLL = 3000, WALK_LIMIT = 60, LOAD_LIMIT = 35;
  let own = false, forced = false, rev = null, stopped = false, polling = false;
  let left = 0, spent = 0, loading = 0, h = null;
  try { own = sessionStorage.getItem(OWN) === '1'; } catch {}
  const active = () => own || forced;
  const isOn = live => live?.screen?.ref === C.cruiseRef;

  // 남은 시간 한 줄: 활동 화면의 결과 칸 아래에 붙인다
  function drawWait() {
    let el = document.querySelector('#cruise-wait');
    if (!left) { el?.remove(); return; }
    if (!el) {
      const box = document.querySelector('#result');
      if (!box) return;
      el = document.createElement('div');
      el.id = 'cruise-wait'; el.setAttribute('aria-live', 'off');
      el.innerHTML = '<span></span><button type="button" class="quiet" data-action="cruisehold">여기 더 보기</button>';
      box.after(el);
    }
    el.firstChild.textContent = left + '초 뒤 ' + (h.state().next < 0 ? '제안서를 열어요.' : '다음 장소로 걸어가요.');
  }
  function saved() { if (active()) { left = WAIT; drawWait(); } }
  function hold() { left = 0; drawWait(); }
  function reset() { left = spent = loading = 0; }   // 화면이 바뀔 때마다

  // 켜진 순간 지금 화면에서 이어 간다
  function changed(was) {
    const now = active(), s = h.state();
    h.map()?.auto(now);
    if (!now) hold();
    else if (!was) {
      if (s.mode === 'step' && s.done[s.idx]) saved();
      else if (s.mode === 'home' && forced && s.predicted && s.next >= 0) h.showMap();
    }
    h.change();
  }
  function toggle() {
    if (forced) return;
    const was = active();
    own = !own;
    try { sessionStorage.setItem(OWN, own ? '1' : '0'); } catch {}
    changed(was);
    h.note(own ? '크루즈 모드를 켰어요. 다음 장소까지 자동으로 걸어가 활동을 열어요.' : '크루즈 모드를 껐어요. 직접 움직여 탐구해 보세요.');
  }
  function force(on) {
    if (on === forced) return;
    const was = active();
    forced = on;
    changed(was);
    h.note(on ? '선생님이 크루즈 모드를 켰어요. 답을 고르고 저장하면 다음 장소로 자동으로 이동해요.'
      : own ? '선생님이 크루즈 모드를 풀었어요. 이제 직접 끌 수 있어요.' : '선생님이 크루즈 모드를 껐어요. 직접 움직여 탐구해 보세요.');
  }

  async function poll() {
    if (stopped || polling || document.hidden || !C.joined() || !C.token()) return;
    polling = true;
    const s = h.state();
    try {
      const r = await api.rpc('asi_tick', {p_token: C.token(), p_lesson: 1, p_step: s.mode === 'step' ? s.idx : null,
        p_place: s.mode === 'step' ? 'inquiry' : s.mode, p_after: 0, p_live_rev: rev}, {timeout: 8000});
      if (r?.live) force(isOn(r.live));
      if (r && r.live_rev != null) rev = r.live_rev;
    } catch (e) {
      // 연결이 잠깐 끊기면 마지막 상태를 그대로 둔다. 학생 열쇠가 맞지 않으면 더 묻지 않는다
      if (e.code === 'not_installed' || e.raw === 'no_student') stopped = true;
    }
    polling = false;
  }

  // 1초마다: 활동 화면에서는 남은 시간을 줄이고, 지도에서는 걷고 있지 않으면 다음 장소로 보낸다
  function beat() {
    if (!active() || document.hidden || document.querySelector('dialog[open]')) return;
    const s = h.state();
    if (s.mode === 'step') {
      if (!left) return;
      if (!s.done[s.idx]) return hold();
      left--; drawWait(); if (left && left < 4) window.MiddleFx?.play('tick', 40);
      if (!left) s.next < 0 ? h.report() : h.showMap();
      return;
    }
    if (s.mode !== 'map' || s.next < 0) return;
    const map = h.map();
    // 지도가 열리지 않거나 길이 막히면 활동 화면을 바로 연다
    if (!map) { if (s.mapFailed || ++loading > LOAD_LIMIT) h.step(s.next); return; }
    const r = map.cruise(s.next);
    if (r !== 'busy' && ++spent > WALK_LIMIT) h.step(s.next);
  }
  const button = () => '<button type="button" data-action="cruise" id="cruise" class="' + (active() ? 'green' : 'dark') + '" aria-pressed="' + active() + '"'
    + (forced ? ' disabled title="선생님이 켠 크루즈 모드예요"' : ' title="다음 장소까지 자동으로 걸어가 활동을 열어요"') + '>'
    + (forced ? '크루즈<span> · 선생님이 켬</span>' : active() ? '크루즈 끄기' : '크루즈 켜기') + '</button>';

  window.MiddleCruise = {
    setup(hooks) {
      h = hooks;
      h.change();
      setInterval(beat, 1000);
      if (C.joined()) { poll(); setInterval(poll, POLL); }
    },
    button: () => h ? button() : '', toggle, saved, hold, reset, active
  };
})();

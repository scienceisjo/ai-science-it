/* AI와 과학을 IT다 · 수업 연결 공통 몸체(학생 화면)
   NET ZERO ECO-CITY(assets/class/link.js)와 화석 수사대(fossil-detectives/assets/class/link.js)가 함께 쓴다.
   앱마다 다른 것(기록 변수, 저장 키, 장소, 설명 화면, 순간이동)은 연결부(adapter)가 맡고, 여기는
   ① 입장(코드+학번+이름) ② 기기에 먼저 저장 → asi_save(판 번호 충돌 처리) ③ 2초 asi_tick(위치·상태·명령)
   ④ 멈춤·설명 화면·이동 잠금·타이머·공지·카드 ⑤ 손들기·내 정보·나가기 ⑥ 갤러리 ⑦ AI 대화 를 맡는다.
   AI 대화에서 연결부가 줄 수 있는 것(없어도 됨): chatContext() → {lesson, step, title, task, draft, evidence},
   chatAllowed() → 이 학생에게 대화 단추를 보일지, onChat({question, reply, at}) → 답을 받은 뒤 앱 기록에 적기.
   화석 폴더에는 이 파일의 사본이 있다. 고치면 scripts/class-sync.cjs 로 맞출 것. */
window.ASILink = (() => {
  'use strict';
  const DEVICE_KEY = 'asi_device';
  const MAX_CHARS = 340000;                 // 서버 한 줄 40만 자(jsonb 글자 수)보다 넉넉히 작게
  const SEND_WAIT = 1500, SEND_MAXWAIT = 8000, SAME_RESEND = 60000;
  const PROGRAM_NAMES = { netzero: 'NET ZERO ECO-CITY', fossil: '화석 수사대' };

  function create(A) {
    const store = {
      get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
      set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
      del(k) { try { localStorage.removeItem(k); } catch (e) {} }
    };
    const device = (() => {
      let d = store.get(DEVICE_KEY, '');
      if (!/^[A-Za-z0-9-]{8,40}$/.test(d)) { d = (self.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); store.set(DEVICE_KEY, d); }
      return d;
    })();
    const esc = s => window.ASI ? ASI.esc(s) : String(s == null ? '' : s);
    const q = s => document.querySelector(s);
    const SESSION_KEY = 'asi_' + A.id + '_session', NOTE_KEY = 'asi_' + A.id + '_note', RELOAD_KEY = 'asi_' + A.id + '_reloaded';

    let ses = null, on = false, ready = false, initAt = 0, pendingCode = '', key = '';
    let sync = { rev: 0, dirty: false };
    let live = {}, liveRev = -1, lastCmd = null, locked = false, offline = false, helpAt = null, skew = 0;
    let skipped = false, sendTimer = 0, inflight = false, firstDirty = 0, changes = 0, lastSig = '', lastSent = 0, tooBig = false, conflict = null, lastSavedAt = null;
    let helpLocalAt = 0, tickTimer = 0, ticking = false, bypass = false, clockTimer = 0;
    // 연구 요약: 학습 시간(조작이 있던 시간만, 멈춤·설명 화면은 뺌)과 앱이 세는 횟수. 횟수는 기기를 바꿔도 줄지 않게 서버 값과 큰 쪽을 쓴다
    let timeAcc = {}, lastInput = Date.now(), lastTimeTick = 0, prevResearch = {};
    // 친구 캐릭터(2026-11-13): 지도를 보고 있을 때만 내 좌표를 보내고(움직였을 때만), 같은 차시 지도의 친구 위치를 받아 2초 사이를 잇는다
    const peers = new Map();   // 학생 번호 → { obj, label, text, inMap, from, to, t0 }
    let peerSupport = true, peerSince = null, peerMode = null, sentPos = null, peerRaf = 0, peerView = null;
    ['pointerdown', 'keydown', 'input', 'wheel', 'touchstart'].forEach(ev => window.addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true, capture: true }));

    const eligible = () => { try { return !!window.ASI && A.eligible(); } catch (e) { return false; } };
    const keyFor = (code, no) => A.keyPrefix + code + '_' + no;
    const writeSync = () => store.set(key + '_sync', sync);
    const saveCmd = () => store.set(key + '_cmd', lastCmd);
    const keepConflict = (data, rev) => store.set(key + '_conflict', { kept_at: new Date().toISOString(), base_rev: rev, data });
    function readSession() {
      const v = store.get(SESSION_KEY, null);
      return v && typeof v === 'object' && /^[A-Z0-9]{4,12}$/.test(v.code || '') && /^[0-9a-f-]{36}$/i.test(v.token || '') && v.no ? v : null;
    }
    function readLocal(k) { try { const v = JSON.parse(localStorage.getItem(k)); return v && A.validRecord(v) ? v : null; } catch (e) { return null; } }
    // 서버 기록에서 학생 앱이 쓰지 않는 칸을 뺀다
    function strip(d) { const o = Object.assign({}, d || {}); delete o.studentWritten; delete o._sync; delete o.research; return o; }
    function useRecord(d) {
      const rec = A.makeRecord(d ? strip(d) : null);
      A.setRecord(rec);
      try { localStorage.setItem(key, JSON.stringify(rec)); } catch (e) {}
    }

    // 키 순서와 상관없이 같은 내용이면 같은 지문(서버 jsonb 는 키 순서를 바꾼다)
    function stable(v) {
      if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
      if (v && typeof v === 'object') return '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
      return JSON.stringify(v === undefined ? null : v);
    }
    function sigOf(d) {
      const o = Object.assign({}, d || {});
      delete o._sync; delete o.studentWritten; delete o.research;
      for (const k of A.volatileKeys || []) delete o[k];
      const s = stable(o);
      let h = 2166136261;
      for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
      return (h >>> 0).toString(36) + ':' + s.length;
    }

    // 화면을 그리기 전에 저장 키를 정해야 하는 앱(화석)을 위해: 이 기기에 남은 입장 정보로 키만 돌려준다
    function keyAtParse() {
      try {
        if (!eligible()) return null;
        const asked = ASI.normCode(new URLSearchParams(location.search).get('room') || '');
        const s = readSession();
        if (!s || (asked && asked !== s.code)) return null;
        return keyFor(s.code, s.no);
      } catch (e) { return null; }
    }

    // ---------- 어떤 기록으로 시작할지 고르기 ----------
    // 넷제로: 화면을 그리기 전에 부른다. 화석(A.lateBoot): 화면을 그린 뒤에 불러서, 서버 기록이 더 새로우면 다시 연다.
    async function boot() {
      try {
        if (!eligible()) return;
        const asked = ASI.normCode(new URLSearchParams(location.search).get('room') || '');
        ses = readSession();
        if (asked && (!ses || ses.code !== asked)) pendingCode = asked;
        if (!ses || pendingCode) { if (pendingCode) ses = null; return; }
        on = true;
        key = keyFor(ses.code, ses.no);
        A.useKey(key);
        sync = Object.assign({ rev: 0, dirty: false }, store.get(key + '_sync', {}));
        lastCmd = store.get(key + '_cmd', null);
        timeAcc = store.get(key + '_time', {}) || {};
        const local = readLocal(key);
        let server = null;
        try { server = await ASI.rpc('asi_load', { p_token: ses.token }, { timeout: 6000 }); }
        catch (e) { if (e.code === 'no_student') return lost('no_student'); offline = true; }
        let replaced = false;
        if (server) {
          const sd = server.data && typeof server.data === 'object' ? server.data : null;
          if (sd && sd.research && typeof sd.research === 'object') {
            prevResearch = sd.research;
            const act = sd.research.active || {};
            for (const k of Object.keys(act)) if (typeof act[k] === 'number') timeAcc[k] = Math.max(timeAcc[k] || 0, act[k]);
          }
          if (sd && server.rev > 0) {
            const own = sd._sync && sd._sync.device === device;
            if (local && sync.dirty && (sync.rev === server.rev || own)) { if (!A.lateBoot) useRecord(local); sync.rev = server.rev; }
            else if (local && sync.dirty) {
              keepConflict(local, sync.rev); useRecord(sd); replaced = true; sync = { rev: server.rev, dirty: false };
              note('다른 기기에서 고친 기록이 있어서 서버 기록을 열었어요. 이 기기에서 쓰던 기록은 따로 보관했어요(내 정보 → 보관한 기록 내려받기).');
            } else {
              const same = local && sigOf(local) === sigOf(sd);
              if (!A.lateBoot || !same) { useRecord(sd); replaced = !same; }
              sync = { rev: server.rev, dirty: false }; lastSig = sigOf(sd); lastSent = Date.now();
            }
            lastSavedAt = server.updated_at || null;
          } else if (local) { if (!A.lateBoot) useRecord(local); sync = { rev: 0, dirty: true }; }
          else { if (!A.lateBoot) useRecord(null); sync = { rev: 0, dirty: false }; }
        } else if (!A.lateBoot) useRecord(local);
        writeSync();
        // 화면을 이미 그린 앱은 서버 기록으로 바꾼 뒤 한 번만 다시 연다
        if (A.lateBoot && replaced && !sessionStorage.getItem(RELOAD_KEY)) {
          sessionStorage.setItem(RELOAD_KEY, '1'); location.reload(); return 'reload';
        }
        sessionStorage.removeItem(RELOAD_KEY);
      } catch (e) { console.warn('class boot', e && e.message); }
    }

    // ---------- 화면이 준비된 뒤 ----------
    function init() {
      if (!eligible()) return;
      buildButtons();
      const msg = sessionStorage.getItem(NOTE_KEY); if (msg) sessionStorage.removeItem(NOTE_KEY);
      if (!on) { if (pendingCode) setTimeout(() => openJoin(pendingCode, msg || ''), 300); return; }
      A.wrap(api);
      ready = true; initAt = Date.now();
      status(); renderHand();
      if (msg) setTimeout(() => openMe(msg), 500);
      document.addEventListener('visibilitychange', () => { if (!document.hidden && on) { tick(); queueSend(0); } });
      window.addEventListener('online', () => { if (on) { tick(); queueSend(0); } });
      window.addEventListener('beforeunload', () => { if (on) writeSync(); });
      window.addEventListener('resize', placeBars);
      tickTimer = setTimeout(tick, 900);
      schedule();
    }

    // ---------- 저장 ----------
    function schedule() {
      if (!on || !ready) return;
      changes++;
      if (!sync.dirty) { sync.dirty = true; writeSync(); }
      if (!firstDirty) firstDirty = Date.now();
      queueSend(Date.now() - firstDirty > SEND_MAXWAIT ? 0 : SEND_WAIT);
    }
    function queueSend(ms) { if (!on) return; clearTimeout(sendTimer); sendTimer = setTimeout(send, Math.max(0, ms || 0)); }
    function payload() {
      const d = Object.assign({}, A.getRecord());
      A.trim(d, 0);
      d.research = research();
      d._sync = { device, at: new Date().toISOString(), v: 1 };
      for (let level = 1; level <= 2 && JSON.stringify(d).length > MAX_CHARS; level++) A.trim(d, level);
      return JSON.stringify(d).length > MAX_CHARS ? null : d;
    }
    async function send(force) {
      if (!on || inflight || locked || conflict) return;
      if (!sync.dirty && !force) return;
      const d = payload();
      if (!d) { tooBig = true; status(); return; }
      tooBig = false;
      const sig = sigOf(d);
      if (!force && sig === lastSig && Date.now() - lastSent < SAME_RESEND) {   // 클릭 기록만 늘었으면 1분에 한 번만
        queueSend(SAME_RESEND - (Date.now() - lastSent) + 50);
        if (!skipped) { skipped = true; status(); }
        return;
      }
      skipped = false; inflight = true;
      const mark = changes;
      try {
        let prog = {}; try { prog = A.progress() || {}; } catch (e) {}
        const r = await ASI.rpc('asi_save', { p_token: ses.token, p_data: d, p_progress: prog, p_base_rev: sync.rev }, { timeout: 15000 });
        if (r && r.conflict) { await onConflict(r); return; }
        sync.rev = r.rev; lastSig = sig; lastSent = Date.now(); lastSavedAt = r.updated_at || new Date().toISOString();
        if (changes === mark) { sync.dirty = false; firstDirty = 0; }
        writeSync();
        offline = false;
      } catch (e) {
        if (e.code === 'records_locked') locked = true;
        else if (e.code === 'no_student') return lost('no_student');
        else if (e.code === 'too_long') tooBig = true;
        else offline = true;
      } finally {
        inflight = false;
        status();
        if (on && sync.dirty && !locked && !conflict && !tooBig) queueSend(offline ? 5000 : 2000);
      }
    }
    // 판 번호가 달라 저장되지 않았을 때: 같은 기기가 먼저 보낸 것이면 판만 맞추고, 다른 기기면 학생이 고른다
    async function onConflict(r) {
      let server = null;
      try { server = await ASI.rpc('asi_load', { p_token: ses.token }); } catch (e) {}
      const sd = server && server.data;
      if (sd && sd._sync && sd._sync.device === device) { sync.rev = server.rev; writeSync(); queueSend(0); return; }
      conflict = { rev: server ? server.rev : r.rev, updated_at: server ? server.updated_at : r.updated_at };
      status();
      openMe();
    }
    async function resolve(choice) {
      if (!conflict) return;
      const server = await ASI.rpc('asi_load', { p_token: ses.token });
      if (choice === 'server') {
        keepConflict(JSON.parse(JSON.stringify(A.getRecord())), sync.rev);
        useRecord(server.data);
        sync = { rev: server.rev, dirty: false }; writeSync();
        conflict = null;
        location.reload();
      } else {
        if (server && server.data) keepConflict(server.data, server.rev);
        sync.rev = server ? server.rev : conflict.rev; conflict = null; writeSync();
        await send(true);
        openMe();
      }
    }

    // ---------- 2초 신호 ----------
    async function tick() {
      clearTimeout(tickTimer);
      if (!on) return;
      if (ticking) { tickTimer = setTimeout(tick, 1000); return; }
      ticking = true;
      try {
        if (Date.now() - initAt > 1500 && A.applyGoto) A.applyGoto();
        const pos = position();
        countTime(pos);
        const sentAt = Date.now();
        const base = { p_token: ses.token, p_lesson: pos.lesson, p_step: pos.step, p_place: pos.place, p_after: lastCmd == null ? 0 : lastCmd, p_live_rev: liveRev };
        const c = peerSupport ? myCoords() : null;
        const want = !!c && !document.hidden && (live.peers || 'name') !== 'off';
        const moved = !!c && (!sentPos || Math.hypot(c.x - sentPos.x, c.z - sentPos.z) > 0.25 || Math.abs(turn(c.ry, sentPos.ry)) > 0.35);
        let r;
        if (peerSupport) {
          try {
            r = await ASI.rpc('asi_tick', Object.assign({}, base, {
              p_x: moved ? round(c.x, 1) : null, p_z: moved ? round(c.z, 1) : null, p_ry: moved ? round(c.ry, 2) : null,
              p_peers: want, p_peers_since: want ? peerSince : null }), { timeout: 8000 });
            if (moved) sentPos = c;
          } catch (e) {
            if (e.code !== 'not_installed') throw e;
            peerSupport = false; clearPeers();   // 서버에 11-13 SQL 이 아직 없으면 예전 방식으로
          }
        }
        if (!r) r = await ASI.rpc('asi_tick', base, { timeout: 8000 });
        if (offline) { offline = false; queueSend(0); }
        if (r.now) skew = Date.parse(r.now) - Date.now();
        if (r.live && typeof r.live === 'object') { live = r.live; liveRev = r.live_rev; renderLive(); galleryState(); chatState(); }
        else if (liveShown() && Array.from(document.querySelectorAll('dialog[open]')).some(x => x.id !== 'class-live')) renderLive();
        if (!!r.records_locked !== locked) { locked = !!r.records_locked; if (!locked) queueSend(0); }
        if (r.group_no !== undefined && ses.group !== r.group_no) { ses.group = r.group_no; store.set(SESSION_KEY, ses); }
        if ('help_at' in r && sentAt > helpLocalAt && (r.help_at || null) !== (helpAt || null)) { helpAt = r.help_at || null; renderHand(); }
        const cmds = Array.isArray(r.commands) ? r.commands : [];
        if (lastCmd == null) { lastCmd = cmds.reduce((m, c) => Math.max(m, c.id), 0); saveCmd(); }   // 번호를 모르면 지난 명령은 건너뛴다
        else for (const c of cmds) { if (c.id <= lastCmd) continue; lastCmd = c.id; saveCmd(); run(c); }
        if (peerSupport) handlePeers(r, want);
      } catch (e) {
        if (e.code === 'no_student') { ticking = false; return lost('no_student'); }
        offline = true;
      } finally {
        ticking = false;
        status();
        if (on) tickTimer = setTimeout(tick, document.hidden ? 10000 : 2000);
      }
    }
    // ---------- 친구 캐릭터 ----------
    const PEER_COLORS = ['#3b7dd8', '#d9a21b', '#7b5fc7', '#2f9e77', '#d1598a', '#5a8f2e', '#3f8f9e', '#a05a2c'];
    const PEER_GLIDE = 2100;   // 2초 신호 사이를 이 시간 동안 이어 움직인다
    const round = (v, d) => Math.round(v * Math.pow(10, d)) / Math.pow(10, d);
    const turn = (a, b) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
    function myCoords() {
      try {
        const c = A.coords && A.coords();
        return c && isFinite(c.x) && isFinite(c.z) ? { x: +c.x, z: +c.z, ry: isFinite(c.ry) ? +c.ry : 0 } : null;
      } catch (e) { return null; }
    }
    function peerScene() {
      let v = null;
      try { v = A.peerScene && A.peerScene(); } catch (e) {}
      if (!v || !v.THREE || !v.parent || !v.make) return null;
      if (peerView && peerView.parent !== v.parent) { clearPeers(); peerSince = null; }   // 장면을 새로 만들었으면 다시
      peerView = v;
      return v;
    }
    const groundY = (x, z) => { try { const y = peerView.groundY ? peerView.groundY(x, z) : 0; return isFinite(y) ? y : 0; } catch (e) { return 0; } };
    function setLabel(p, text) {
      const T = peerView.THREE, show = text + (p.inMap ? '' : ' · 탐구 중');
      const cv = document.createElement('canvas'), ctx = cv.getContext('2d'), font = '700 40px Pretendard, "Malgun Gothic", sans-serif';
      ctx.font = font;
      cv.width = Math.ceil(ctx.measureText(show).width) + 36; cv.height = 64;
      ctx.font = font; ctx.fillStyle = 'rgba(18,40,38,.8)';
      const w = cv.width, h = cv.height, rr = 22;
      ctx.beginPath(); ctx.moveTo(rr, 0); ctx.arcTo(w, 0, w, h, rr); ctx.arcTo(w, h, 0, h, rr); ctx.arcTo(0, h, 0, 0, rr); ctx.arcTo(0, 0, w, 0, rr); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(show, 18, 34);
      const tex = new T.CanvasTexture(cv);
      tex.minFilter = T.LinearFilter;
      if (!p.label) {
        p.label = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
        p.label.renderOrder = 999; p.obj.add(p.label);
      } else { p.label.material.map.dispose(); p.label.material.map = tex; p.label.material.needsUpdate = true; }
      const s = 0.42; p.label.scale.set(s * w / h, s, 1); p.label.position.set(0, peerView.labelY || 2, 0);
      p.label.material.opacity = p.inMap ? 1 : 0.7;
      p.text = text;
    }
    function setInMap(p, flag) {
      p.inMap = flag ? 1 : 0;
      p.obj.traverse(m => { if (m.isMesh && m.material) { m.material.transparent = !p.inMap; m.material.opacity = p.inMap ? 1 : 0.38; m.material.depthWrite = !!p.inMap; } });
      setLabel(p, p.text);
    }
    function makePeer(id, text, at) {
      const obj = peerView.make(PEER_COLORS[Math.abs(id) % PEER_COLORS.length]);
      obj.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.castShadow = false; m.receiveShadow = false; } });
      obj.userData.asiPeer = id;
      obj.position.set(at.x, at.y, at.z); obj.rotation.y = at.ry;
      const p = { id, obj, text: '', inMap: 1, label: null, from: at, to: at, t0: 0 };
      setLabel(p, text);
      peerView.parent.add(obj);
      return p;
    }
    function removePeer(id) {
      const p = peers.get(id); if (!p) return;
      if (p.obj.parent) p.obj.parent.remove(p.obj);
      p.obj.traverse(m => { if (m.isMesh && m.material && m.material.dispose) m.material.dispose(); });
      if (p.label) { p.label.material.map.dispose(); p.label.material.dispose(); }
      peers.delete(id);
    }
    function clearPeers() { for (const id of Array.from(peers.keys())) removePeer(id); }
    function glide(p, now) {
      const far = Math.hypot(p.to.x - p.from.x, p.to.z - p.from.z) > 12;   // 순간이동은 바로
      const t = far ? 1 : Math.min(1, Math.max(0, (now - p.t0) / PEER_GLIDE));
      return { x: p.from.x + (p.to.x - p.from.x) * t, y: p.from.y + (p.to.y - p.from.y) * t, z: p.from.z + (p.to.z - p.from.z) * t, ry: p.from.ry + turn(p.to.ry, p.from.ry) * t };
    }
    function animatePeers() {
      peerRaf = 0;
      if (!peers.size) return;
      const now = performance.now();
      for (const p of peers.values()) { const c = glide(p, now); p.obj.position.set(c.x, c.y, c.z); p.obj.rotation.y = c.ry; }
      peerRaf = requestAnimationFrame(animatePeers);
    }
    function handlePeers(r, want) {
      const mode = r.peers_mode || null;
      if (!want || !Array.isArray(r.here) || !peerScene()) { if (peers.size) clearPeers(); peerSince = null; peerMode = mode; return; }
      const now = performance.now(), hereMap = new Map(r.here.map(h => [h[0], h[1]]));
      for (const id of Array.from(peers.keys())) if (!hereMap.has(id)) removePeer(id);
      for (const e of (Array.isArray(r.peers) ? r.peers : [])) {
        const [id, text, x, z, ry] = e;
        if (!isFinite(x) || !isFinite(z)) continue;
        const at = { x, z, y: groundY(x, z), ry: isFinite(ry) ? ry : 0 };
        const p = peers.get(id);
        if (!p) peers.set(id, makePeer(id, String(text || ''), at));
        else { p.from = glide(p, now); p.to = at; p.t0 = now; if (p.text !== String(text || '')) setLabel(p, String(text || '')); }
      }
      for (const [id, flag] of hereMap) { const p = peers.get(id); if (p && p.inMap !== (flag ? 1 : 0)) setInMap(p, flag); }
      const unknown = Array.from(hereMap.keys()).some(id => !peers.has(id));
      // 표시 방식이 바뀌었거나 위치를 모르는 친구가 있으면 다음 신호에 모두 다시 받는다
      peerSince = (peerMode && mode !== peerMode) || unknown ? null : (r.now || null);
      peerMode = mode;
      if (peers.size && !peerRaf) peerRaf = requestAnimationFrame(animatePeers);
    }

    // 2초 신호마다: 화면이 보이고, 90초 안에 조작이 있었고, 선생님 화면이 떠 있지 않을 때만 그 차시-단계의 학습 시간에 더한다
    function countTime(pos) {
      const now = Date.now(), dt = lastTimeTick ? Math.min(10, (now - lastTimeTick) / 1000) : 0;
      lastTimeTick = now;
      if (!dt || document.hidden || now - lastInput > 90000 || liveShown() || pos.lesson == null) return;
      const k = pos.lesson + '-' + (pos.step == null ? 0 : pos.step);
      timeAcc[k] = Math.round(((timeAcc[k] || 0) + dt) * 10) / 10;
      store.set(key + '_time', timeAcc);
    }
    function research() {
      let r = {};
      try { r = (A.research && A.research()) || {}; } catch (e) {}
      // 세는 값은 줄어들지 않게(다른 기기로 옮기면 기기 안 클릭 기록이 짧아지므로)
      for (const k of Object.keys(prevResearch)) if (typeof prevResearch[k] === 'number' && typeof r[k] === 'number' && prevResearch[k] > r[k]) r[k] = prevResearch[k];
      if (prevResearch.first && typeof prevResearch.first === 'object') r.first = Object.assign({}, r.first || {}, prevResearch.first);   // 처음 답은 먼저 남은 쪽
      return Object.assign({ v: 1, active: Object.assign({}, timeAcc) }, r);
    }
    function position() {
      let p = {};
      try { p = A.position() || {}; } catch (e) {}
      return { lesson: Number.isInteger(p.lesson) ? p.lesson : null, step: Number.isInteger(p.step) ? p.step : null, place: typeof p.place === 'string' ? p.place : 'map' };
    }

    // ---------- 명령 ----------
    function flush() { try { A.flush(); } catch (e) {} }
    function run(c) {
      const p = c.payload && typeof c.payload === 'object' ? c.payload : {};
      try {
        if (c.kind === 'gather' || c.kind === 'teleport') { if (A.placeRe.test(String(p.place || ''))) A.goPlace(String(p.place), Number(p.lesson) || 0, c.kind === 'gather'); }
        else if (c.kind === 'open_step') { const l = Number(p.lesson), s = Number(p.step); if (l >= 1 && l <= 4 && Number.isInteger(s) && s >= 0 && s <= 4) A.openStep(l, s); }
        else if (c.kind === 'view') { if (A.setView) A.setView(String(p.mode || '')); }
        else if (c.kind === 'card') showCard(String(p.kind || ''), String(p.text || ''));
        else if (c.kind === 'reload') { flush(); setTimeout(() => location.reload(), 300); }
      } catch (e) { console.warn('class command', c.kind, e && e.message); }
    }
    // 같은 곳에 모여도 겹치지 않게 학번마다 조금씩 다른 자리
    function spread() {
      let h = 0; for (const ch of String(ses && ses.no || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      return { a: (h % 360) * Math.PI / 180, r: 0.9 + (h % 7) * 0.18 };
    }
    function showCard(kind, text) {
      if (!text.trim()) return;
      let el = q('#class-card');
      if (!el) {
        el = document.createElement('section');
        el.id = 'class-card'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
        document.body.append(el);
      }
      const title = kind === 'praise' ? '선생님 한마디' : kind === 'hint' ? '선생님 힌트' : '선생님 메시지';
      el.dataset.kind = kind;
      el.innerHTML = '<h3>' + title + '</h3><p></p><button type="button" id="class-card-close">확인</button>';
      el.querySelector('p').textContent = text.slice(0, 300);
      el.hidden = false;
      el.querySelector('button').onclick = () => { el.hidden = true; };
    }

    // ---------- 수업 상태(멈춤·설명 화면·이동 잠금·타이머·공지) ----------
    function liveDialog() {
      let d = q('#class-live');
      if (!d) {
        d = document.createElement('dialog');
        d.id = 'class-live'; d.setAttribute('aria-labelledby', 'class-live-title');
        d.addEventListener('cancel', e => e.preventDefault());   // Esc 로 닫지 못함: 선생님이 닫는다
        document.body.append(d);
      }
      return d;
    }
    const liveShown = () => { const d = q('#class-live'); return !!(d && d.open); };
    function screenHTML(sc) {
      const kind = sc.kind, page = Number(sc.page) || 0;
      let head = '선생님이 띄운 화면', body = '';
      if (kind === 'learn' || kind === 'slide') {
        const r = A.screen(sc) || { head, body: '<h2 id="class-live-title">화면을 찾지 못했어요.</h2>' };
        head = r.head; body = r.body;
      } else if (kind === 'answer') {
        const label = (A.answerLabel && A.answerLabel(sc.ref)) || '';
        head = '친구의 답 · 이름은 가렸어요';
        body = (label ? '<p class="class-q">' + esc(label) + '</p>' : '') + '<h2 id="class-live-title" class="sr-only">친구의 답</h2><blockquote class="class-answer"></blockquote>';
      } else {
        head = '선생님 알림';
        body = '<h2 id="class-live-title" class="class-big"></h2>';
      }
      return '<div class="class-live-head"><span>' + esc(head) + '</span></div><div class="class-live-body">' + body + '</div>'
        + '<p class="class-live-foot">선생님이 화면을 닫으면 하던 활동으로 돌아가요.</p>';
    }
    const pauseHTML = () => '<div class="class-pause"><h2 id="class-live-title">잠깐 멈춤</h2><p>선생님을 봐 주세요.</p>' + (live.notice ? '<p class="class-pause-note"></p>' : '') + '</div>';
    function renderLive() {
      const sc = live.screen && typeof live.screen === 'object' ? live.screen : null;
      const want = sc ? 'screen' : live.paused ? 'pause' : '';
      const d = liveDialog();
      if (!want) { if (d.open) d.close(); d.dataset.key = ''; }
      else {
        const k = want + ':' + (sc ? stable(sc) : '') + ':' + (want === 'pause' ? (live.notice || '') : '');
        if (d.dataset.key !== k) {
          d.dataset.key = k; d.dataset.mode = want; d.dataset.kind = sc ? sc.kind : '';
          d.innerHTML = want === 'screen' ? screenHTML(sc) : pauseHTML();
          if (sc && sc.kind === 'answer') d.querySelector('.class-answer').textContent = sc.text || '';
          if (sc && sc.kind === 'notice') d.querySelector('.class-big').textContent = sc.text || '';
          const pn = d.querySelector('.class-pause-note'); if (pn) pn.textContent = live.notice;
        }
        const others = Array.from(document.querySelectorAll('dialog[open]')).filter(x => x !== d);
        if (!d.open) { flush(); d.showModal(); }
        else if (others.length) { d.close(); d.showModal(); }   // 뒤에 열린 창보다 위로
        if (A.stopMovement) A.stopMovement();
      }
      document.body.classList.toggle('class-move-lock', !!live.move_lock);
      let lockEl = q('#class-lock');
      if (live.move_lock && !lockEl) { lockEl = document.createElement('div'); lockEl.id = 'class-lock'; lockEl.textContent = '선생님이 이동을 잠갔어요'; document.body.append(lockEl); }
      if (lockEl) lockEl.hidden = !live.move_lock;
      if (live.move_lock && A.stopMovement) A.stopMovement();
      let nb = q('#class-notice');
      if (live.notice) {
        if (!nb) { nb = document.createElement('div'); nb.id = 'class-notice'; nb.setAttribute('role', 'status'); nb.innerHTML = '<span></span><button type="button" aria-label="공지 접기" title="접기">접기</button>'; document.body.append(nb); nb.querySelector('button').onclick = () => { nb.hidden = true; nb.dataset.closed = nb.dataset.text; }; }
        nb.dataset.text = live.notice; nb.querySelector('span').textContent = live.notice;
        nb.hidden = nb.dataset.closed === live.notice;
      } else if (nb) nb.hidden = true;
      placeBars();
      clearInterval(clockTimer);
      if (live.timer_end) clockTimer = setInterval(drawTimer, 1000);
      drawTimer();
      if (A.onLive) A.onLive(live);
    }
    function placeBars() {
      const h = A.headerEl ? A.headerEl() : q('body>header'), top = h ? Math.max(0, h.getBoundingClientRect().bottom) + 8 : 8;
      for (const id of ['#class-notice', '#class-timer']) { const el = q(id); if (el) el.style.top = (id === '#class-timer' && q('#class-notice') && !q('#class-notice').hidden ? top + 44 : top) + 'px'; }
    }
    function drawTimer() {
      let el = q('#class-timer');
      const end = live.timer_end ? Date.parse(live.timer_end) : NaN;
      const left = Math.round((end - (Date.now() + skew)) / 1000);
      if (!live.timer_end || isNaN(end) || left < -30) { if (el) el.hidden = true; clearInterval(clockTimer); return; }
      if (!el) { el = document.createElement('div'); el.id = 'class-timer'; el.setAttribute('role', 'timer'); document.body.append(el); placeBars(); }
      el.hidden = false;
      el.classList.toggle('class-timer-end', left <= 0);
      el.textContent = left <= 0 ? '시간이 다 됐어요' : '남은 시간 ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
    }

    // ---------- 머리줄 버튼·입장·내 정보 ----------
    function buildButtons() {
      const tools = A.tools();
      if (!tools || q('#class-me,#class-join-open')) return;
      if (!on) {
        const b = document.createElement('button');
        b.id = 'class-join-open'; b.type = 'button'; b.title = '수업 참여 · 입장 코드로 들어가기';
        b.innerHTML = '<i data-lucide="log-in"></i><span>수업 참여</span>';
        b.onclick = () => openJoin('', '');
        tools.prepend(b);
      } else {
        const me = document.createElement('button');
        me.id = 'class-me'; me.type = 'button';
        me.innerHTML = '<i class="class-dot" aria-hidden="true"></i><span>' + esc(ses.no + ' ' + ses.name) + '</span>';
        me.onclick = () => openMe();
        const hand = document.createElement('button');
        hand.id = 'class-hand'; hand.type = 'button'; hand.setAttribute('aria-pressed', 'false');
        hand.innerHTML = '<i data-lucide="hand"></i><span>손들기</span>';
        hand.onclick = toggleHand;
        tools.prepend(hand); tools.prepend(me);
      }
      try { A.icons(); } catch (e) {}
    }
    function status() {
      if (!on) return;
      const st = locked ? ['lock', '기록 확정됨 · 더 저장되지 않아요']
        : conflict ? ['warn', '다른 기기 기록과 겹침 · 이어 갈 쪽을 골라 주세요']
        : tooBig ? ['warn', '기록이 너무 커서 서버에 못 보냄 · 이 기기에는 저장됨']
        : offline ? ['off', '연결 끊김 · 이 기기에 저장됨']
        : sync.dirty && !skipped ? ['wait', '학급 서버로 보내는 중']
        : ['ok', '학급 서버에 저장됨'];
      for (const el of A.statusEls ? A.statusEls() : [q('#save-status')]) if (el) el.textContent = st[1];
      const me = q('#class-me');
      if (me) { me.dataset.state = st[0]; me.title = (ses.title || '수업') + ' · ' + st[1]; me.setAttribute('aria-label', ses.no + ' ' + ses.name + ' · ' + st[1]); }
      const d = q('#class-me-dlg'); if (d && d.open) fillMe();
    }
    function renderHand() {
      const b = q('#class-hand'); if (!b) return;
      b.setAttribute('aria-pressed', String(!!helpAt));
      b.classList.toggle('class-hand-on', !!helpAt);
      b.querySelector('span').textContent = helpAt ? '손 내리기' : '손들기';
      b.title = helpAt ? '손 든 표시를 내립니다' : '선생님 화면에 손 든 표시를 띄웁니다';
    }
    async function toggleHand() {
      const b = q('#class-hand'); if (b) b.disabled = true;
      try {
        helpAt = await ASI.rpc('asi_help', { p_token: ses.token, p_on: !helpAt });
        helpLocalAt = Date.now();
        renderHand();
        A.toast(helpAt ? '선생님 화면에 손 든 표시가 떴어요.' : '손 든 표시를 내렸어요.');
      } catch (e) { A.toast(e.message); }
      finally { if (b) b.disabled = false; }
    }
    // ---------- 갤러리 워크(2026-11-20) ----------
    // 선생님이 갤러리를 열면: 친구 캐릭터에 다가가거나 위쪽 「갤러리」를 눌러 친구 카드 한 장을 보고 질문 한 줄을 남긴다.
    // 친구에게 가는 것은 선생님이 고른 칸뿐이고(서버가 고른다), 오간 질문과 답은 선생님 화면에 모두 보인다.
    let gal = null, galTimer = 0, galNearTimer = 0, galSupport = true, galWas = false, galNearId = null, galPeer = null, galTab = 'cards', galSeen = 0, galMiss = 0;
    const galOn = () => on && galSupport && !!(live.gallery && live.gallery.on);
    const GAL_ERR = { gallery_closed: '선생님이 갤러리를 닫았어요.', too_many: '질문은 한 시간에 30개까지 남길 수 있어요.', bad_body: '한 글자 이상 써 주세요.', bad_target: '이 친구에게는 질문을 남길 수 없어요.', no_note: '이 질문을 찾지 못했어요.' };
    const galFilled = c => c.values.some(v => String(v || '').trim());
    async function loadGallery() {
      clearTimeout(galTimer);
      if (!galOn()) return;
      try {
        const g = await ASI.rpc('asi_gallery', { p_token: ses.token }, { timeout: 8000 });
        if (g && g.on) {
          const waiting = g.inbox.filter(n => !n.reply).length, top = g.inbox.reduce((m, n) => Math.max(m, n.id), 0);
          if (gal && top > galSeen && waiting) A.toast('새 질문이 왔어요. 위쪽 「갤러리」에서 확인해 보세요.');
          galSeen = Math.max(galSeen, top);
          gal = g; galButton();
          const d = q('#class-gallery-dlg');
          if (d && d.open && !Array.from(d.querySelectorAll('textarea')).some(t => t.value)) drawGallery();
        }
      } catch (e) { if (e.code === 'not_installed') { galSupport = false; galleryState(); return; } }
      if (galOn()) galTimer = setTimeout(loadGallery, document.hidden ? 30000 : 12000);
    }
    function galButton() {
      let b = q('#class-gallery');
      if (!galOn()) { if (b) b.remove(); return; }
      const tools = A.tools();
      if (!b && tools) {
        b = document.createElement('button'); b.id = 'class-gallery'; b.type = 'button';
        b.onclick = () => openGallery(null);
        const hand = q('#class-hand'); if (hand && hand.parentNode === tools) hand.after(b); else tools.prepend(b);
      }
      if (!b) return;
      const waiting = gal ? gal.inbox.filter(n => !n.reply).length : 0;
      b.innerHTML = '<i data-lucide="users"></i><span>갤러리' + (waiting ? ' ' + waiting : '') + '</span>';
      b.title = waiting ? '답을 기다리는 질문 ' + waiting + '개' : '친구 카드를 보고 질문을 남겨요';
      b.classList.toggle('class-gallery-new', waiting > 0);
      try { A.icons(); } catch (e) {}
    }
    function galleryState() {
      const now = galOn();
      if (now && !galWas) {
        if (Date.now() - initAt > 5000) A.toast('선생님이 갤러리를 열었어요. 친구 캐릭터에 다가가거나 위쪽 「갤러리」를 눌러 보세요.');
        loadGallery();
        if (!galNearTimer) galNearTimer = setInterval(nearPeer, 600);
      }
      if (!now && galWas) {
        A.toast('선생님이 갤러리를 닫았어요.');
        const d = q('#class-gallery-dlg'); if (d && d.open) d.close();
        gal = null; clearTimeout(galTimer); clearInterval(galNearTimer); galNearTimer = 0; nearPeer();
      }
      galWas = now; galButton();
    }
    // 가까이 있는 친구 캐릭터가 있으면 화면 아래에 「○○ 카드 보기」
    function nearPeer() {
      const b = q('#class-near');
      const c = galOn() && peers.size && !document.querySelector('dialog[open]') ? myCoords() : null;
      let best = null;
      if (c) {
        const R = A.galleryRadius || 3;
        for (const p of peers.values()) {
          if (!p.inMap) continue;
          const d = Math.hypot(p.to.x - c.x, p.to.z - c.z);
          if (d <= R && (!best || d < best.d)) best = { id: p.id, text: p.text, d };
        }
      }
      // 친구 위치가 한두 번 안 잡혀도 버튼이 깜빡이지 않게(갤러리가 닫히거나 창이 열리면 바로 숨김)
      if (!best) { if (c && ++galMiss < 3) return; if (b) b.hidden = true; galNearId = null; return; }
      galMiss = 0;
      let el = b;
      if (!el) { el = document.createElement('button'); el.id = 'class-near'; el.type = 'button'; el.onclick = () => openGallery(galNearId); document.body.append(el); }
      if (galNearId !== best.id || el.hidden) { galNearId = best.id; el.textContent = best.text + ' 카드 보기'; el.hidden = false; }
    }
    function openGallery(peerId) {
      const d = dialog('class-gallery-dlg', '갤러리');
      d.classList.add('class-gallery');
      if (peerId != null) { galPeer = peerId; galTab = 'cards'; }
      drawGallery();
      if (!d.open) d.showModal();
      loadGallery();
    }
    function drawGallery() {
      const d = q('#class-gallery-dlg'); if (!d) return;
      const g = gal || { title: (live.gallery || {}).title || '', labels: [], cards: [], inbox: [], sent: [] };
      const waiting = g.inbox.filter(n => !n.reply).length, title = g.title || '카드';
      if (galPeer == null || !g.cards.some(c => c.id === galPeer)) { const first = g.cards.find(galFilled) || g.cards[0]; galPeer = first ? first.id : null; }
      const cur = g.cards.find(c => c.id === galPeer) || null;
      let body = '';
      if (galTab === 'inbox') {
        body = g.inbox.length ? g.inbox.slice().reverse().map(n => '<div class="class-gnote"><p><b>' + esc(n.from) + '</b> ' + esc(n.body) + '</p>'
            + (n.reply ? '<p class="class-greply"><b>내 답</b> ' + esc(n.reply) + '</p>' : '')
            + '<div class="class-grow"><textarea maxlength="200" rows="2" data-reply="' + n.id + '" placeholder="' + (n.reply ? '답을 고치려면 다시 써 주세요.' : '답을 써 주세요. (200자까지)') + '"></textarea><button type="button" data-reply-go="' + n.id + '">' + (n.reply ? '답 고치기' : '답하기') + '</button></div></div>').join('')
          : '<p class="class-sub">아직 받은 질문이 없어요.</p>';
      } else {
        const mine = cur ? g.sent.filter(n => n.to_id === cur.id) : [];
        body = '<div class="class-gpick">' + (g.cards.length ? g.cards.map(c => '<button type="button" data-peer="' + c.id + '" aria-pressed="' + (!!cur && c.id === cur.id) + '"' + (galFilled(c) ? '' : ' class="class-gempty" title="아직 쓴 내용이 없어요"') + '>' + esc(c.label) + '</button>').join('') : '<p class="class-sub">아직 같은 반 친구가 없어요.</p>') + '</div>'
          + (cur ? '<div class="class-gcard"><h3>' + esc(cur.label) + '의 ' + esc(title) + '</h3>'
              + (galFilled(cur) ? g.labels.map((l, i) => '<dl><dt>' + esc(l) + '</dt><dd>' + (String(cur.values[i] || '').trim() ? esc(cur.values[i]) : '<span class="class-sub">아직 쓰지 않았어요.</span>') + '</dd></dl>').join('') : '<p class="class-sub">아직 쓴 내용이 없어요.</p>')
              + '</div>'
              + mine.map(n => '<div class="class-gnote"><p><b>내 질문</b> ' + esc(n.body) + '</p>' + (n.reply ? '<p class="class-greply"><b>' + esc(cur.label) + '</b> ' + esc(n.reply) + '</p>' : '<p class="class-sub">아직 답이 없어요.</p>') + '</div>').join('')
              + '<div class="class-grow"><textarea id="class-gask" maxlength="100" rows="2" placeholder="카드를 읽고 궁금한 점을 한 줄로 물어보세요. (100자까지)"></textarea><button type="button" class="primary" id="class-gask-go">질문 남기기</button></div>' : '');
      }
      d.innerHTML = '<div class="class-form"><h2>갤러리 ' + esc(title) + '</h2>'
        + '<p class="class-sub">친구에게는 내 ' + esc(title) + '만 보여요. 남긴 질문과 답은 선생님도 봐요.</p>'
        + '<div class="class-gtabs"><button type="button" data-gtab="cards" aria-pressed="' + (galTab !== 'inbox') + '">친구 카드</button><button type="button" data-gtab="inbox" aria-pressed="' + (galTab === 'inbox') + '">받은 질문' + (waiting ? ' ' + waiting : '') + '</button></div>'
        + '<div class="class-gbody">' + body + '</div>'
        + '<div class="class-actions"><button type="button" data-gclose>닫기</button></div></div>';
      d.querySelector('[data-gclose]').onclick = () => d.close();
      d.querySelectorAll('[data-gtab]').forEach(b => b.onclick = () => { galTab = b.dataset.gtab; drawGallery(); });
      d.querySelectorAll('[data-peer]').forEach(b => b.onclick = () => { galPeer = +b.dataset.peer; drawGallery(); });
      const go = d.querySelector('#class-gask-go');
      if (go) go.onclick = async () => {
        const t = d.querySelector('#class-gask'), v = t.value.trim(); if (!v) { t.focus(); return; }
        go.disabled = true;
        try { await ASI.rpc('asi_gallery_ask', { p_token: ses.token, p_to: cur.id, p_body: v }); t.value = ''; A.toast('질문을 남겼어요.'); await loadGallery(); drawGallery(); }
        catch (e) { A.toast(errText(GAL_ERR, e)); go.disabled = false; }
      };
      d.querySelectorAll('[data-reply-go]').forEach(b => b.onclick = async () => {
        const t = d.querySelector('[data-reply="' + b.dataset.replyGo + '"]'), v = t.value.trim(); if (!v) { t.focus(); return; }
        b.disabled = true;
        try { await ASI.rpc('asi_gallery_reply', { p_token: ses.token, p_id: +b.dataset.replyGo, p_body: v }); t.value = ''; A.toast('답을 남겼어요.'); await loadGallery(); drawGallery(); }
        catch (e) { A.toast(errText(GAL_ERR, e)); b.disabled = false; }
      });
    }

    // ---------- AI 대화(2026-12-09) ----------
    // 선생님이 AI 대화를 열면 위쪽에 「AI 대화」 단추가 생긴다. 학생이 쓴 말과 지금 화면(차시, 단계, 쓴 답, 담은 근거)만 서버 함수 asi-ai 로 가고,
    // 지침과 지난 대화는 서버가 붙인다. 나눈 대화는 서버에 저장되어 선생님 화면에 모두 보인다.
    let chat = null, chatSupport = true, chatWas = false, chatSending = '', chatPoll = 0;
    const chatOn = () => { try { return on && chatSupport && !!(live.chat && live.chat.on) && (!A.chatAllowed || !!A.chatAllowed()); } catch (e) { return false; } };
    const CHAT_ERR = {
      chat_closed: '선생님이 AI 대화를 닫았어요.',
      chat_busy: '앞에 보낸 질문의 답을 기다리고 있어요. 답이 온 뒤에 다시 보내 주세요.',
      too_many: '한 시간에 보낼 수 있는 질문을 모두 보냈어요. 조금 뒤에 다시 보내 주세요.',
      bad_body: '질문을 600자 안으로 써 주세요.',
      refusal: 'AI가 이 질문에는 답하지 않았어요. 탐구와 관련된 질문으로 바꿔서 다시 보내 주세요.',
      rate_limited: 'AI에게 질문이 몰렸어요. 1분쯤 뒤에 다시 보내 주세요.',
      ai_no_key: 'AI 대화가 아직 준비되지 않았어요. 선생님께 말씀해 주세요.',
      ai_missing: 'AI 대화가 아직 준비되지 않았어요. 선생님께 말씀해 주세요.',
      not_installed: 'AI 대화가 아직 준비되지 않았어요. 선생님께 말씀해 주세요.'
    };
    const errText = (table, e) => (e && (table[e.raw] || table[e.code] || e.message)) || '';
    // 지금 화면: 연결부가 chatContext() 를 주면 그대로, 없으면 차시와 단계만
    function chatContext() {
      let c = null;
      try { c = A.chatContext ? A.chatContext() : null; } catch (e) {}
      if (c && typeof c === 'object') return c;
      try { const p = position() || {}; return { lesson: p.lesson, step: p.step }; } catch (e) { return {}; }
    }
    async function loadChat() {
      clearTimeout(chatPoll);
      if (!chatOn()) return;
      try {
        const c = await ASI.rpc('asi_chat', { p_token: ses.token }, { timeout: 8000 });
        if (c && c.on && !chatSending) { chat = c; drawChat(); }
      } catch (e) { if (e.code === 'not_installed') { chatSupport = false; chatState(); return; } }
      // 다른 기기나 새로 고치기 전에 보낸 질문이 답을 기다리는 중이면 창이 열려 있는 동안 다시 본다
      const d = q('#class-chat-dlg');
      if (chatOn() && d && d.open && chat && chat.turns.some(t => t.state === 'pending')) chatPoll = setTimeout(loadChat, 4000);
    }
    function chatButton() {
      let b = q('#class-chat');
      if (!chatOn()) { if (b) b.remove(); return; }
      const tools = A.tools();
      if (b || !tools) return;
      b = document.createElement('button'); b.id = 'class-chat'; b.type = 'button';
      b.title = '탐구하다 막히는 점을 AI에게 물어봐요';
      b.innerHTML = '<i data-lucide="message-circle"></i><span>AI 대화</span>';
      b.onclick = openChat;
      const before = q('#class-gallery') || q('#class-hand');
      if (before && before.parentNode === tools) before.after(b); else tools.prepend(b);
      try { A.icons(); } catch (e) {}
    }
    function chatState() {
      const now = chatOn();
      if (now && !chatWas && Date.now() - initAt > 5000) A.toast('선생님이 AI 대화를 열었어요. 위쪽 「AI 대화」를 누르면 탐구하다 막히는 점을 물어볼 수 있어요.');
      if (!now && chatWas) {
        A.toast('선생님이 AI 대화를 닫았어요.');
        const d = q('#class-chat-dlg'); if (d && d.open) d.close();
        chat = null; clearTimeout(chatPoll);
      }
      chatWas = now; chatButton();
    }
    function openChat() {
      if (!chatOn()) return;
      const d = dialog('class-chat-dlg', 'AI 대화');
      d.classList.add('class-chat');
      if (!d.querySelector('#class-chat-in')) {
        d.innerHTML = '<div class="class-form"><h2>AI 대화</h2>'
          + '<p class="class-sub">탐구하다 막히는 점을 AI에게 물어볼 수 있어요. AI는 지금 하고 있는 탐구 단계와 내가 쓴 답을 읽고, 다음에 확인할 것을 질문으로 알려 줘요. 여기서 나눈 대화는 선생님도 볼 수 있어요.</p>'
          + '<div class="class-clog" id="class-chat-log" aria-live="polite"></div>'
          + '<p class="class-err" id="class-chat-err" role="alert"></p>'
          + '<div class="class-grow"><textarea id="class-chat-in" maxlength="600" rows="3" aria-label="AI에게 보낼 말" placeholder="지금 하고 있는 탐구에서 궁금한 점이나 막히는 점을 써 주세요. (600자까지)"></textarea><button type="button" class="primary" id="class-chat-go">보내기</button></div>'
          + '<p class="class-fine" id="class-chat-left"></p>'
          + '<div class="class-actions"><button type="button" data-cclose>닫기</button></div></div>';
        d.querySelector('[data-cclose]').onclick = () => d.close();
        d.querySelector('#class-chat-go').onclick = sendChat;
        d.querySelector('#class-chat-in').onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); sendChat(); } };
      }
      drawChat();
      if (!d.open) d.showModal();
      loadChat();
    }
    // 4차시 3D 만들기(2026-12-22)도 같은 표에 적혀 횟수에 들어간다. 대화 창에는 한 줄로만 보인다
    const cityTurnHTML = t => '<div class="class-cturn"><p class="class-sub">' + (t.state === 'done' ? '3D 도시 만들기를 했어요(4차시 4단계).' : t.state === 'refused' ? 'AI가 3D 도시를 만들지 않았어요.' : 'AI가 3D 도시를 만들고 있어요.') + '</p></div>';
    const chatTurnHTML = t => /^\[3D 만들기\]/.test(t.q || '') ? cityTurnHTML(t) : '<div class="class-cturn"><p class="class-cq"><b>나</b> ' + esc(t.q) + '</p>'
      + (t.state === 'done' ? '<p class="class-ca"><b>AI</b> ' + esc(t.a) + '</p>'
        : t.state === 'refused' ? '<p class="class-sub">AI가 이 질문에는 답하지 않았어요.</p>'
        : '<p class="class-sub">AI가 답을 쓰고 있어요.</p>') + '</div>';
    function drawChat() {
      const d = q('#class-chat-dlg'), log = d && d.querySelector('#class-chat-log'); if (!log) return;
      const c = chat || { limit: (live.chat || {}).limit || 20, left: null, turns: [] };
      const turns = c.turns.concat(chatSending ? [{ q: chatSending, state: 'pending' }] : []);
      log.innerHTML = turns.length ? turns.map(chatTurnHTML).join('') : '<p class="class-sub">아직 나눈 대화가 없어요.</p>';
      log.scrollTop = log.scrollHeight;
      d.querySelector('#class-chat-left').textContent = c.left == null ? ''
        : c.left > 0 ? '한 시간에 ' + c.limit + '번까지 보낼 수 있어요. 지금 ' + c.left + '번 더 보낼 수 있어요.'
        : '한 시간에 보낼 수 있는 질문 ' + c.limit + '번을 모두 보냈어요. 조금 뒤에 다시 보낼 수 있어요.';
      const go = d.querySelector('#class-chat-go'), waiting = !!chatSending || c.turns.some(t => t.state === 'pending');
      go.disabled = waiting || c.left === 0;
      go.textContent = waiting ? '답을 기다리는 중' : '보내기';
    }
    async function sendChat() {
      const d = q('#class-chat-dlg'); if (!d || chatSending) return;
      const t = d.querySelector('#class-chat-in'), err = d.querySelector('#class-chat-err'), v = t.value.trim();
      if (!v) { t.focus(); return; }
      const ctx = chatContext();
      chatSending = v; err.textContent = ''; t.value = ''; drawChat();
      try {
        const r = await ASI.ai({ token: ses.token, action: 'chat', text: v, context: ctx });
        chatSending = '';
        if (!chatOn()) return;
        if (!chat) chat = { on: true, limit: r.limit, left: r.left, turns: [] };
        const at = new Date().toISOString();
        chat.turns.push({ id: r.id, lesson: ctx.lesson || null, step: Number.isInteger(ctx.step) ? ctx.step : null, q: v, a: r.reply, state: 'done', at });
        chat.left = r.left; chat.limit = r.limit;
        drawChat();
        if (!d.open) A.toast('AI의 답이 왔어요. 위쪽 「AI 대화」를 누르면 볼 수 있어요.');
        try { if (A.onChat) A.onChat({ question: v, reply: r.reply, at }); } catch (e) {}
      } catch (e) {
        chatSending = '';
        const raw = e && (e.raw || e.code);
        if (raw === 'no_student') return lost('no_student');
        err.textContent = errText(CHAT_ERR, e);
        if (raw !== 'refusal' && !t.value) t.value = v;   // 보내지 못한 글은 칸에 돌려놓는다(거절된 질문은 서버에 적혀 대화 목록에 보인다)
        drawChat(); loadChat();
      }
    }

    function dialog(id, label) {
      let d = q('#' + id);
      if (!d) { d = document.createElement('dialog'); d.id = id; d.className = 'class-dlg'; d.setAttribute('aria-label', label); document.body.append(d); }
      return d;
    }
    function openJoin(code, message) {
      const d = dialog('class-join-dlg', '수업 참여');
      let bring = false; try { bring = !on && !!A.anonHasWork(); } catch (e) {}
      d.innerHTML = '<form method="dialog" class="class-form" novalidate>'
        + '<h2>수업 참여</h2>'
        + '<p class="class-sub">선생님이 알려 준 입장 코드와 내 학번·이름을 적어 주세요. 다음에 다시 들어올 때도 같은 학번과 이름이면 이어서 할 수 있어요.</p>'
        + (message ? '<p class="class-msg"></p>' : '')
        + '<label>입장 코드<input name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" required></label>'
        + '<label>학번<input name="no" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="예: 10305" required></label>'
        + '<label>이름<input name="name" autocomplete="off" maxlength="20" required></label>'
        + (bring ? '<label class="class-check"><input type="checkbox" name="bring" checked> 이 기기에서 쓰던 기록 가져가기(서버에 내 기록이 없을 때만)</label>' : '')
        + '<p class="class-err" role="alert"></p>'
        + '<div class="class-actions"><button type="submit" class="primary" value="join">들어가기</button><button type="button" value="close" data-close>닫기</button></div>'
        + '<p class="class-fine">기록은 이 기기와 학급 서버에 함께 저장돼요. 학번과 이름은 선생님 수업 화면에만 보여요.</p>'
        + '</form>';
      const f = d.querySelector('form'), el = f.elements;
      if (message) d.querySelector('.class-msg').textContent = message;
      el.code.value = code || '';
      d.querySelector('[data-close]').onclick = () => d.close();
      f.addEventListener('submit', async e => {
        e.preventDefault();
        const err = d.querySelector('.class-err'), btn = f.querySelector('button[type=submit]');
        const c = ASI.normCode(el.code.value), no = ASI.normNo(el.no.value), name = el.name.value.trim();
        if (!c) { err.textContent = '입장 코드를 적어 주세요.'; el.code.focus(); return; }
        if (!no) { err.textContent = ASI.MSG.bad_no; el.no.focus(); return; }
        if (!name) { err.textContent = ASI.MSG.bad_name; el.name.focus(); return; }
        btn.disabled = true; err.textContent = '들어가는 중…';
        try {
          const r = await ASI.rpc('asi_join', { p_code: c, p_no: no, p_name: name });
          if (r.room.program && r.room.program !== A.id) { err.textContent = '이 입장 코드는 다른 프로그램(' + (PROGRAM_NAMES[r.room.program] || r.room.program) + ') 수업이에요.'; btn.disabled = false; return; }
          const k = keyFor(r.room.code, r.student_no);
          if (r.record && r.record.data) {
            localStorage.setItem(k, JSON.stringify(A.makeRecord(strip(r.record.data))));
            store.set(k + '_sync', { rev: r.record.rev, dirty: false });
          } else if (el.bring && el.bring.checked && bring) {
            localStorage.setItem(k, JSON.stringify(A.getRecord()));
            store.set(k + '_sync', { rev: 0, dirty: true });
          }
          store.set(k + '_cmd', r.last_command_id || 0);
          store.set(SESSION_KEY, { code: r.room.code, token: r.token, no: r.student_no, name: r.name, title: r.room.title, school: r.room.school, group: r.group_no, program: r.room.program });
          location.replace(A.homeURL());
        } catch (e2) { err.textContent = e2.message; btn.disabled = false; }
      });
      if (!d.open) d.showModal();
      (code ? el.no : el.code).focus();
    }
    function openMe(message) {
      const d = dialog('class-me-dlg', '내 수업 정보');
      d.dataset.msg = message || ''; d.dataset.html = '';
      fillMe();
      if (!d.open) d.showModal();
    }
    function fillMe() {
      const d = q('#class-me-dlg'); if (!d) return;
      const kept = store.get(key + '_conflict', null);
      const when = lastSavedAt ? new Date(lastSavedAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) : '';
      const stateText = (q('#class-me') || {}).title ? q('#class-me').title.split(' · ').slice(1).join(' · ') : '';
      const html = '<div class="class-form">'
        + '<h2>' + esc(ses.title || '수업') + '</h2>'
        + '<p class="class-sub">' + esc([ses.school, '입장 코드 ' + ses.code].filter(Boolean).join(' · ')) + '</p>'
        + (d.dataset.msg ? '<p class="class-msg">' + esc(d.dataset.msg) + '</p>' : '')
        + '<dl class="class-info"><dt>학번·이름</dt><dd>' + esc(ses.no + ' ' + ses.name) + '</dd>'
        + (ses.group ? '<dt>모둠</dt><dd>' + esc(ses.group) + '모둠</dd>' : '')
        + '<dt>저장</dt><dd>' + esc(stateText) + (when ? ' · 마지막 ' + esc(when) : '') + '</dd></dl>'
        + (conflict ? '<div class="class-conflict"><p>다른 기기에서 ' + esc(conflict.updated_at ? new Date(conflict.updated_at).toLocaleString('ko-KR') : '') + '에 저장한 기록이 서버에 있어요. 어느 쪽으로 이어 갈까요?</p>'
          + '<div class="class-actions"><button type="button" data-act="server">서버 기록 열기</button><button type="button" data-act="mine">이 기기 기록으로 저장</button></div>'
          + '<p class="class-fine">어느 쪽을 골라도 다른 쪽 기록은 이 기기에 따로 보관돼요.</p></div>' : '')
        + (kept ? '<p><button type="button" data-act="download">보관한 기록 내려받기</button></p>' : '')
        + '<div class="class-actions"><button type="button" data-act="close" class="primary">닫기</button><button type="button" data-act="leave">수업에서 나가기</button></div>'
        + '</div>';
      if (d.dataset.html === html) return;
      d.dataset.html = html; d.innerHTML = html;
      d.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => {
        const act = b.dataset.act;
        if (act === 'close') { d.dataset.msg = ''; d.close(); }
        else if (act === 'server' || act === 'mine') { b.disabled = true; try { await resolve(act); } catch (e) { A.toast(e.message); b.disabled = false; } }
        else if (act === 'download') {
          const blob = new Blob([JSON.stringify(store.get(key + '_conflict', null), null, 2)], { type: 'application/json' });
          const u = URL.createObjectURL(blob), a = document.createElement('a');
          a.href = u; a.download = A.id + '-보관기록-' + ses.no + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000);
        } else if (act === 'leave') leave();
      });
    }
    async function leave() {
      if (sync.dirty && !locked && !conflict) { try { await send(true); } catch (e) {} }
      if (sync.dirty && !confirm('아직 서버로 보내지 못한 기록이 있어요. 이 기기에 남겨 두고 나갈까요? 다음에 이 기기로 다시 들어오면 그때 보내요.')) return;
      if (!sync.dirty) { store.del(key); store.del(key + '_sync'); }
      store.del(SESSION_KEY);
      on = false; clearTimeout(tickTimer); clearTimeout(sendTimer);
      location.replace(A.homeURL());
    }
    // 선생님이 명단에서 지웠거나 열쇠가 바뀌었을 때
    function lost(code) {
      const s = ses;
      on = false; clearTimeout(tickTimer); clearTimeout(sendTimer);
      store.del(SESSION_KEY);
      if (A.onLost) A.onLost();
      try { sessionStorage.setItem(NOTE_KEY, ASI.MSG[code] || ASI.MSG.no_student); } catch (e) {}
      location.replace(A.homeURL() + (s ? (A.homeURL().includes('?') ? '&' : '?') + 'room=' + encodeURIComponent(s.code) : ''));
    }
    function note(m) { try { sessionStorage.setItem(NOTE_KEY, m); } catch (e) {} }

    // 시험용으로 안을 들여다보는 창(값은 복사본)
    const peek = () => ({ on, ready, code: ses && ses.code, no: ses && ses.no, sync: Object.assign({}, sync), live: JSON.parse(JSON.stringify(live)), liveRev, lastCmd, locked, offline, conflict, helpAt, place: on ? position().place : null, saveKey: on ? key : null,
      chatOn: chatOn(), chat: chat ? JSON.parse(JSON.stringify(chat)) : null, peerSupport, peerMode, peerSince, peers: Array.from(peers.values()).map(p => ({ id: p.id, text: p.text, inMap: p.inMap, x: round(p.obj.position.x, 2), z: round(p.obj.position.z, 2), to: { x: p.to.x, z: p.to.z } })) });

    // 연결부가 쓰는 창구
    const api = {
      boot, init, schedule, peek, tick, send, keyAtParse, flush, spread, liveShown, status, openChat,
      chatOn: () => chatOn(),
      place: () => position().place,
      get active() { return on; },
      get live() { return live; },
      get bypass() { return bypass; },
      withBypass(fn) { bypass = true; try { return fn(); } finally { bypass = false; } },
      get session() { return ses ? Object.assign({}, ses) : null; },
      blocked: () => on && !bypass && (!!live.move_lock || liveShown())
    };
    return api;
  }

  return { create };
})();

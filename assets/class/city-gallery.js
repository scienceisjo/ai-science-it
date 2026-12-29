/* 선생님 화면의 「3D 도시」 모아보기(2026-12-29). 중학교 middle/teacher.js 와 고등학교 dashboard.js 가 같이 쓴다.
   학생이 만든 배치표(답안과 함께 서버에 저장된 것)를 assets/learning/city3d.js 로 그린다. 서버에는 아무것도 쓰지 않는다.
   쓰는 법: CityGallery.draw(상자, [{id, name, layout, info: [[이름, 글]]}], {onStudent})
   layout 은 배치표 객체나 JSON 문자열. 없으면 아직 만들지 않은 학생으로 센다. 글은 모두 escape 해서 넣는다.
   그림은 3D 화면 하나로 차례대로 찍는다. 학생 수만큼 3D 화면을 띄우면 브라우저가 앞의 것을 꺼 버린다. */
(() => {
  'use strict';
  const base = new URL('../../', document.currentScript.src).href;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const shots = new Map();   // 배치표 → 그림 주소. 같은 도시는 다시 그리지 않는다
  let loading = null, run = 0, live = null, dlg = null, shown = [], at = 0, opts = {};

  const script = src => new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = base + src; s.onload = ok; s.onerror = () => { s.remove(); no(Error(src)); }; document.head.append(s);
  });
  function load() {
    if (window.City3D) return Promise.resolve();
    return loading ||= (window.THREE ? Promise.resolve() : script('vendor/three.min.js')).then(() => script('assets/learning/city3d.js?v=20261222'))
      .then(() => { if (!window.City3D) throw Error('City3D'); }).catch(e => { loading = null; throw e; });
  }
  function parse(x) {
    try { const v = typeof x === 'string' ? JSON.parse(x) : x; return v && typeof v === 'object' && v.lots ? v : null; } catch { return null; }
  }
  const frame = () => new Promise(ok => requestAnimationFrame(ok));

  // 아직 그림이 없는 도시를 차례로 찍는다. 새로 그리기 시작하면 앞의 일은 멈춘다
  async function shoot(box) {
    const me = ++run, todo = shown.filter(c => !shots.has(c.key));
    if (!todo.length) return;
    const stage = document.createElement('div'); stage.setAttribute('aria-hidden', 'true');
    stage.style.cssText = 'position:fixed;left:-9999px;top:0;width:480px;height:300px;pointer-events:none';
    let v = null;
    try {
      await load();
      if (me !== run) return;
      document.body.append(stage);
      for (const c of todo) {
        if (!shots.has(c.key)) {
          if (v) v.set(c.layout); else { v = window.City3D.mount(stage, c.layout); v.view({ radius: 122 }); }
          await frame(); await frame();
          if (me !== run) return;
          shots.set(c.key, v.canvas.toDataURL('image/jpeg', .85));
        }
        paint(box, c);
      }
    } catch {
      if (me === run) box.querySelectorAll('.cg-pic:not(:has(img))').forEach(el => { el.textContent = '이 기기에서는 3D 도시를 그릴 수 없습니다.'; });
    } finally {
      if (v) { v.canvas.remove(); for (let i = 0; i < 3; i++) await frame(); try { v.dispose(); } catch {} }   // 예약된 그리기가 끝난 뒤에 돌려준다
      stage.remove();
    }
  }
  function paint(box, c) {
    const el = box.querySelector('[data-cg="' + shown.indexOf(c) + '"] .cg-pic');
    if (el && !el.querySelector('img')) { const i = new Image(); i.alt = ''; i.src = shots.get(c.key); el.replaceChildren(i); }
  }

  function draw(box, items, o = {}) {
    opts = o;
    const all = items.map(x => { const layout = parse(x.layout); return { ...x, layout, key: layout && JSON.stringify(layout) }; });
    const sig = JSON.stringify(all.map(c => [c.id, c.name, c.key, c.info]));
    if (box._cg === sig && box.querySelector('.cg')) return;   // 몇 초마다 다시 불러도 바뀐 것이 없으면 그대로 둔다
    box._cg = sig;
    // 크게 보는 동안에는 보던 학생을 그대로 가리키게 한다
    const cur = dlg?.open ? shown[at]?.id : null;
    shown = all.filter(c => c.layout);
    if (cur != null) at = Math.max(0, shown.findIndex(c => c.id === cur));
    const none = all.filter(c => !c.layout);
    box.innerHTML = '<div class="cg"><p class="cg-count">3D 도시를 만든 학생 <b>' + shown.length + ' / ' + all.length + '</b>명' + (shown.length ? ' · 그림을 누르면 크게 돌려 볼 수 있습니다.' : '') + '</p>'
      + (shown.length ? '<div class="cg-grid">' + shown.map((c, i) => '<button type="button" class="cg-card" data-cg="' + i + '" aria-label="' + esc(c.name) + '의 3D 도시 크게 보기"><span class="cg-pic">그리는 중</span><span class="cg-name">' + esc(c.name) + '</span></button>').join('') + '</div>'
        : '<p class="cg-empty">아직 만든 도시가 없습니다. ' + esc(o.when || '') + '</p>')
      + (none.length && shown.length ? '<p class="cg-none"><b>아직 만들지 않은 학생</b> ' + none.map(c => esc(c.name)).join(', ') + '</p>' : '') + '</div>';
    box.querySelectorAll('[data-cg]').forEach(b => { b.onclick = () => open(+b.dataset.cg); });
    shown.forEach(c => { if (shots.has(c.key)) paint(box, c); });
    shoot(box);
  }

  // ---------- 크게 보기 ----------
  function dropLive() {
    const v = live; live = null;
    if (!v) return;
    v.canvas.remove();
    let n = 3; const end = () => { if (n--) requestAnimationFrame(end); else try { v.dispose(); } catch {} }; end();
  }
  function open(i) {
    if (!dlg) {
      dlg = document.createElement('dialog'); dlg.className = 'cg-dlg'; dlg.setAttribute('aria-labelledby', 'cg-title');
      dlg.innerHTML = '<div class="cg-head"><h2 id="cg-title"></h2><span id="cg-no"></span><button type="button" data-go="-1">← 이전</button><button type="button" data-go="1">다음 →</button><button type="button" data-shut>닫기</button></div>'
        + '<div class="cg-body"><div class="cg-view"><div id="cg-3d"></div><p>끌어서 돌리고, 휠이나 두 손가락으로 크게 볼 수 있습니다.</p></div><div class="cg-info" id="cg-info" tabindex="0"></div></div>';
      document.body.append(dlg);
      dlg.addEventListener('close', dropLive);
      dlg.addEventListener('click', e => {
        const go = e.target.closest('[data-go]');
        if (go) turn(+go.dataset.go);
        else if (e.target.closest('[data-shut]')) dlg.close();
        else if (e.target.closest('[data-cg-stu]')) { const c = shown[at]; dlg.close(); if (c) opts.onStudent?.(c.id); }
      });
      dlg.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') turn(-1); if (e.key === 'ArrowRight') turn(1); });
    }
    at = i; dlg.showModal(); fill();
  }
  function turn(d) { if (shown.length > 1) { at = (at + d + shown.length) % shown.length; fill(); } }
  async function fill() {
    const c = shown[at], el = dlg.querySelector('#cg-3d');
    if (!c) return;
    dlg.querySelector('#cg-title').textContent = c.name;
    dlg.querySelector('#cg-no').textContent = (at + 1) + ' / ' + shown.length;
    dlg.querySelectorAll('[data-go]').forEach(b => { b.disabled = shown.length < 2; });
    const info = dlg.querySelector('#cg-info');
    info.innerHTML = (c.info || []).filter(([, t]) => String(t || '').trim()).map(([h, t]) => '<h3>' + esc(h) + '</h3><p>' + esc(t) + '</p>').join('')
      + (opts.onStudent ? '<button type="button" data-cg-stu>이 학생 기록 보기</button>' : '');
    info.scrollTop = 0;
    try {
      await load();
      if (!dlg.open || shown[at] !== c) return;
      if (live) { live.set(c.layout); live.view({ yaw: .62, pitch: .66, radius: 116 }); }
      else { el.replaceChildren(); live = window.City3D.mount(el, c.layout); live.view({ radius: 116 }); live.canvas.setAttribute('role', 'img'); }
      live.canvas.setAttribute('aria-label', c.name + '의 3D 도시');
    } catch { dropLive(); el.textContent = '이 기기에서는 3D 도시를 열 수 없습니다.'; }
  }

  const css = document.createElement('style');
  css.textContent = `.cg{padding:16px;text-align:left}.cg p{margin:0}.cg-count b{font-variant-numeric:tabular-nums}
.cg-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;margin:14px 0}
.cg-card{display:block;padding:0;overflow:hidden;border:1px solid #c3d5cd;border-radius:12px;background:#fff;color:inherit;font:inherit;text-align:left;cursor:pointer;white-space:normal}
.cg-card:hover{border-color:#166758;filter:none}.cg-pic{display:grid;place-items:center;aspect-ratio:8/5;background:#cfe6e2;color:#34494b;font-size:14px;font-weight:400;text-align:center}
.cg-pic img{display:block;width:100%;height:100%;object-fit:cover}.cg-name{display:block;padding:10px 12px;font-size:15px;font-weight:700}
.cg-none{font-size:14px}.cg-empty{padding:34px 10px;text-align:center}
.cg-dlg{box-sizing:border-box;width:min(1320px,96vw);max-width:none;height:min(860px,94dvh);max-height:none;padding:0;border:0;border-radius:14px;color:#172b2c;background:#fff;overflow:hidden}
.cg-dlg[open]{display:flex;flex-direction:column}.cg-dlg::backdrop{background:#0d2a2bb0}
.cg-head{display:flex;align-items:center;gap:8px;padding:12px 18px;border-bottom:1px solid #d9e2e2}.cg-head h2{flex:1;min-width:0;margin:0;font-size:21px}.cg-head span{color:#5d6d70;white-space:nowrap;margin-right:6px}
.cg-body{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 340px}.cg-view{display:flex;flex-direction:column;min-height:0}
#cg-3d{flex:1;min-height:0;background:#cfe6e2}.cg-view p{margin:0;padding:8px 18px;font-size:14px;color:#5d6d70}
.cg-info{overflow:auto;padding:16px 20px;border-left:1px solid #d9e2e2}.cg-info h3{margin:0 0 3px;font-size:14px;color:#166758}.cg-info p{margin:0 0 16px;font-size:16px;line-height:1.6;color:#172b2c;white-space:pre-wrap;overflow-wrap:anywhere}
@media(max-width:780px){.cg{padding:12px}.cg-grid{grid-template-columns:1fr 1fr;gap:10px}.cg-head{flex-wrap:wrap;padding:10px 12px}.cg-head h2{flex-basis:100%;font-size:18px}.cg-body{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) minmax(0,1fr)}.cg-info{border-left:0;border-top:1px solid #d9e2e2}}`;
  document.head.append(css);
  window.CityGallery = { draw };
})();

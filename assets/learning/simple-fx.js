// 활동 화면(netzero-simple)의 소리와 움직임(2026-12-28). fx.js 다음에 불러온다. 답과 기록에는 손대지 않는다.
(() => {
  'use strict';
  const Fx = window.NZFx, app = document.getElementById('app');
  if (!Fx || !app) return;
  // 처음 열릴 때 한 번만: 카드가 차례로 나타나고, 그래프가 그려지고, 숫자가 올라간다. 무엇이든 누르면 바로 멈춘다
  if (!Fx.calm()) {
    app.querySelectorAll('.chart svg path[fill="none"],.chart svg polyline').forEach(p => { if (!p.getAttribute('stroke-dasharray')) { p.setAttribute('pathLength', '1'); p.classList.add('nz-line'); } });
    app.classList.add('nz-fresh');
    app.querySelectorAll('.stat .v').forEach(el => { const n = [...el.childNodes].find(x => x.nodeType === 3 && x.data.trim()); if (n && /^\s*[\d,.]+\s*$/.test(n.data)) Fx.count(el); });
    const stop = () => { app.classList.remove('nz-fresh'); app.querySelectorAll('.nz-line').forEach(p => { p.removeAttribute('pathLength'); p.classList.remove('nz-line'); }); };
    setTimeout(stop, 2800);
    for (const t of ['click', 'input']) document.addEventListener(t, stop, {once: true, capture: true});
  }
  let warned = false;
  const flash0 = window.flash;
  if (typeof flash0 === 'function') window.flash = function () { warned = true; Fx.play('no'); return flash0.apply(this, arguments); };
  document.addEventListener('click', () => { warned = false; }, true);
  document.addEventListener('click', e => {
    const seg = e.target.closest('[data-seg] button'), b = e.target.closest('[data-act]');
    if (seg) return Fx.play('pick', [...seg.parentElement.children].indexOf(seg));
    if (!b || warned) return;
    const a = b.dataset.act;
    if (/^(l\dsave\d|l1cer|l2card|l3plan|l4final)$/.test(a)) { Fx.play('save'); Fx.burst(e.clientX || innerWidth / 2, e.clientY || innerHeight / 2, /cer|card|plan|final/.test(a) ? 110 : 60); }
    else if (a === 'critic') Fx.play('stamp');
    else if (a === 'prefill') Fx.play('letter');
    else if (/^(setv|tech|pol|l1pick)$/.test(a)) Fx.play(/tech|pol/.test(a) && b.getAttribute('aria-pressed') === 'true' ? 'off' : 'pick', [...b.parentElement.children].indexOf(b));
  });
})();

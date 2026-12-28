// 고등학교 탐구 화면의 효과음과 움직임(2026-12-28). 중학교 middle/fx.js 와 같은 소리를 쓴다. 지도·탐구 화면과 그 안의 활동 화면(netzero-simple)이 함께 읽는다.
// 효과음은 소리 파일 없이 브라우저가 바로 만들어 낸다.
// 위쪽 스피커 단추로 끄고 켜며, 이 기기에 기억한다. 기기에서 '동작 줄이기'를 켰으면 움직임을 보여 주지 않는다.
(() => {
  'use strict';
  const KEY = 'nz-sound';
  let on = true, ac = null, out = null, noise = null, last = 0;
  try { on = localStorage.getItem(KEY) !== '0'; } catch {}
  addEventListener('storage', e => { if (e.key === KEY) on = e.newValue !== '0'; });
  const clipOpen = () => { try { return !!(document.querySelector('#nz-clip[open]') || parent.document.querySelector('#nz-clip[open]')); } catch { return false; } };
  const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

  // 브라우저는 화면을 한 번 누른 뒤에만 소리를 허락한다
  function wake() {
    if (!on) return false;
    if (!ac) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return false;
      try { ac = new A(); } catch { return false; }
      const c = ac.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 5;
      out = ac.createGain(); out.gain.value = .85; out.connect(c); c.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    return true;
  }
  for (const t of ['pointerdown', 'keydown']) addEventListener(t, wake, {capture: true, passive: true});

  function tone(f, at = 0, len = .2, vol = .2, type = 'sine', to = f) {
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + len + .02);
  }
  function hiss(at, len, vol, from, to, q = 1.2) {
    const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + len * .4); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + len + .02);
  }
  const bell = (f, at, vol = .16, len = .7) => { tone(f, at, len, vol); tone(f * 2, at, len * .6, vol * .35); tone(f * 3, at, len * .3, vol * .12); };
  const bump = (at, vol = .5) => { tone(170, at, .22, vol, 'sine', 48); hiss(at, .06, vol * .5, 900, 300); };
  const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319];
  const S = {
    tap: () => { tone(420, 0, .09, .24, 'triangle', 720); },
    pick: n => { bell(SCALE[(n || 0) % 8], 0, .22, .35); tone(SCALE[(n || 0) % 8] * 1.5, .06, .25, .1); },
    off: () => tone(620, 0, .13, .18, 'triangle', 330),
    tick: n => tone(500 + (n || 0) * 7, 0, .045, .13, 'square'),
    key: () => { hiss(0, .03, .12, 2600 + Math.random() * 900, 1800, 2); tone(230 + Math.random() * 50, 0, .035, .07); },
    open: () => { hiss(0, .42, .3, 300, 3200); bell(784, .2, .13); bell(1175, .3, .11); },
    go: () => hiss(0, .32, .24, 500, 2600),
    no: () => { tone(220, 0, .16, .22, 'triangle', 190); tone(180, .15, .24, .22, 'triangle', 140); },
    stamp: () => { bump(0, .65); bell(1047, .1, .12); },
    save: () => { [523, 659, 784, 1047].forEach((f, i) => bell(f, i * .085, .2)); bump(.34, .5); [1319, 1568, 2093].forEach((f, i) => bell(f, .42 + i * .06, .09, .9)); },
    win: () => { [523, 523, 523, 698].forEach((f, i) => bell(f, [0, .13, .26, .4][i], .22, i > 2 ? .9 : .3)); [880, 1047, 1397].forEach((f, i) => bell(f, .55 + i * .08, .17, 1.1)); bump(.4, .6); for (let i = 0; i < 9; i++) bell(1400 + Math.random() * 1500, .75 + i * .07, .05, .4); },
    build: () => { for (let i = 0; i < 7; i++) { bump(i * .13, .34); tone(240 + i * 70, i * .13, .12, .12, 'square', 300 + i * 90); } bell(1047, .98, .17); bell(1568, 1.08, .13); },
    ding: () => { bell(1047, 0, .2); bell(1568, .1, .15); },
    letter: () => { hiss(0, .25, .2, 2500, 5200); hiss(.26, .3, .2, 3500, 1500); bell(988, .5, .13); bell(1319, .62, .13); }
  };
  function play(name, n) {
    if (!on || !ac || ac.state !== 'running' || clipOpen()) return;
    try { S[name]?.(n); last = performance.now(); } catch {}
  }

  // 꽃가루와 잎사귀
  let cv = null, bits = [], raf = 0;
  function burst(x = innerWidth / 2, y = innerHeight / 2, n = 90) {
    if (calm()) return;
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'nz-burst'; cv.setAttribute('aria-hidden', 'true'); document.body.append(cv); }
    cv.width = innerWidth; cv.height = innerHeight; cv.hidden = false;
    for (let i = 0; i < n; i++) { const r = Math.random() * 6.28, v = 4 + Math.random() * 11; bits.push({x, y, vx: Math.cos(r) * v, vy: Math.sin(r) * v - 7, r: Math.random() * 6, w: (Math.random() - .5) * .4, s: 5 + Math.random() * 8, c: ['#cbef99', '#087462', '#f2b632', '#e2683c', '#58b7e0'][i % 5], leaf: i % 3 === 0, life: 1}); }
    if (!raf) raf = requestAnimationFrame(fall);
  }
  function fall() {
    const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
    bits = bits.filter(b => (b.life -= .011) > 0 && b.y < cv.height + 30);
    for (const b of bits) {
      b.vy += .32; b.vx *= .985; b.x += b.vx; b.y += b.vy; b.r += b.w;
      g.save(); g.globalAlpha = Math.min(1, b.life * 2); g.translate(b.x, b.y); g.rotate(b.r); g.fillStyle = b.c;
      if (b.leaf) { g.beginPath(); g.ellipse(0, 0, b.s, b.s * .45, 0, 0, 6.3); g.fill(); } else g.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2);
      g.restore();
    }
    raf = bits.length ? requestAnimationFrame(fall) : 0;
    if (!raf) cv.hidden = true;
  }
  // 숫자가 0에서 올라가며 나타난다. 글자는 마지막에 원래 값으로 끝난다
  function count(el) {
    const node = [...el.childNodes].find(x => x.nodeType === 3 && /\d/.test(x.data)); if (!node || calm()) return;
    const end = node.data, v = parseFloat(end.replace(/,/g, '')), dec = (end.split('.')[1] || '').trim().length, t0 = performance.now();
    const step = t => {
      const p = Math.min(1, (t - t0) / 900); if (!node.isConnected) return;
      node.data = p < 1 ? (v * (1 - (1 - p) ** 3)).toLocaleString('ko-KR', {minimumFractionDigits: dec, maximumFractionDigits: dec}) + ' ' : end;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  // 새 화면이 열릴 때: 처음 한 번만 그래프가 그려지고 막대가 자란다
  let fresh = 0;
  function enter(root) {
    clearTimeout(fresh); root.classList.remove('fresh'); void root.offsetWidth; root.classList.add('fresh');
    root.querySelectorAll('[data-count]').forEach(count);
    fresh = setTimeout(() => root.classList.remove('fresh'), 2600);
  }
  // 누른 자리에서 물결이 퍼진다
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest('.inquiry-page .actions button,.inquiry-page .nz-lead button,#nz-clip button,.embed .btn,.embed .choices button,.embed .pol button'); if (!b || b.disabled || calm()) return;
    const r = b.getBoundingClientRect(), i = document.createElement('i'); i.className = 'nz-ripple';
    i.style.cssText = 'left:' + (e.clientX - r.left) + 'px;top:' + (e.clientY - r.top) + 'px'; b.append(i); setTimeout(() => i.remove(), 600);
  }, {passive: true});
  // 특별한 소리가 없는 단추는 짧은 소리를 낸다
  document.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { const t = performance.now(); setTimeout(() => { if (last < t) play('tap'); }, 0); } });
  let keyAt = 0;
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.type === 'range') { if (performance.now() - keyAt > 45) { keyAt = performance.now(); play('tick', (el.value - el.min) / (el.max - el.min) * 100); } }
    else if (el.type === 'radio' || el.type === 'checkbox') play(el.checked ? 'pick' : 'off');
    else if (el.tagName === 'SELECT') play('pick', el.selectedIndex);
    else if ((el.tagName === 'TEXTAREA' || el.type === 'text') && performance.now() - keyAt > 60) { keyAt = performance.now(); play('key'); }
  });
  // 넷제로 도시 풍경 띠: 풍차가 돌고 버스가 지나간다
  const mill = (x, y, s, d) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-2 0h4l3 92h-10z" fill="#e9f2ee"/><g class="mill" style="animation-duration:' + d + 's"><path d="M0 0-4-46q7-5 6 0zM0 0l40 22q-1 8-7 4zM0 0l-40 26q-5-6 1-9z" fill="#fff"/></g><circle r="4" fill="#0b7259"/></g>';
  const block = (x, w, h, c) => { let s = '<path d="M' + x + ' ' + (150 - h) + 'h' + w + 'v' + h + 'h-' + w + 'z" fill="' + c + '"/><path d="M' + (x + 3) + ' ' + (147 - h) + 'h' + (w - 6) + 'v-6h-' + (w - 6) + 'z" fill="#2d5f9f"/>'; for (let i = 0; i < Math.floor(w / 18); i++) for (let j = 0; j < Math.floor(h / 22); j++) s += '<rect class="win" style="animation-delay:-' + ((i * 7 + j * 5 + x) % 9) + 's" x="' + (x + 6 + i * 17) + '" y="' + (160 - h + j * 21) + '" width="9" height="11" rx="2"/>'; return s; };
  const tree = (x, s) => '<g class="tree" transform="translate(' + x + ' 150) scale(' + s + ')"><path d="M-2 0v-14h4V0z" fill="#8a6440"/><circle cy="-24" r="14" fill="#5ea766"/><circle cx="-8" cy="-17" r="9" fill="#74ba74"/></g>';
  const skyline = () => '<div class="nz-skyline" aria-hidden="true"><svg viewBox="0 0 1200 180" preserveAspectRatio="xMidYMax slice"><circle class="sun" cx="1040" cy="42" r="22" fill="#f8cc5a"/><g class="cloud" fill="#fff"><path d="M90 48q4-19 23-15 11-16 28-3 21-2 20 18z"/><path d="M620 34q4-15 19-12 9-13 22-3 17-2 16 15z"/></g>'
    + '<path d="M0 150Q180 92 400 130T820 112t380 28v40H0z" fill="#c2e2b6"/>' + mill(150, 48, 1, 5) + mill(214, 66, .8, 4) + mill(930, 44, 1, 6)
    + block(330, 58, 74, '#7fb9a5') + block(398, 42, 100, '#5a9f8c') + block(450, 66, 56, '#a5cfb9') + block(640, 50, 90, '#6eac9b') + block(700, 72, 62, '#8cc3ad') + block(782, 40, 82, '#5a9f8c')
    + tree(290, 1) + tree(545, 1.1) + tree(580, .8) + tree(610, 1) + tree(850, 1.1) + tree(1010, 1) + tree(1080, .8) + tree(60, 1)
    + '<path d="M0 150h1200v30H0z" fill="#4e6b68"/><path d="M0 165h1200" stroke="#f5e6a5" stroke-width="2.5" stroke-dasharray="26 20"/>'
    + '<g class="bus"><rect y="131" width="74" height="30" rx="6" fill="#e9f5e5"/><path d="M0 149h74v5H0z" fill="#0b7259"/><path d="M6 136h14v10H6zM24 136h14v10H24zM42 136h14v10H42zM60 136h12v10H60z" fill="#5bb0cf"/><circle cx="17" cy="162" r="6" fill="#243b3a"/><circle cx="57" cy="162" r="6" fill="#243b3a"/></g>'
    + '<g class="bike"><circle cx="0" cy="170" r="6" fill="none" stroke="#fff" stroke-width="2"/><circle cx="18" cy="170" r="6" fill="none" stroke="#fff" stroke-width="2"/><path d="M0 170l7-10h8l3 10M7 160l4 10 4-10" fill="none" stroke="#cbef99" stroke-width="2"/><circle cx="10" cy="146" r="4" fill="#f3c9a0"/><path d="M9 150l-2 10 6-4z" fill="#e2683c"/></g></svg></div>';

  const icon = () => '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/>' + (on ? '<path d="M16.5 8.5q3 3.500 0 7M19 5.500q6 6.500 0 13"/>' : '<path d="m17 9.500 5 5M22 9.500l-5 5"/>') + '</svg>';
  const label = () => on ? '소리 끄기' : '소리 켜기';
  window.NZFx = {
    play, burst, enter, count, skyline, calm, wake, icon, label, on: () => on,
    toggle() { on = !on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch {} if (on) { wake(); setTimeout(() => play('ding'), 60); } }
  };
})();

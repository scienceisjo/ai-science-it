/* 4차시 3D 결과: 배치표(JSON)를 three.js 도시 모형으로 그린다(2026-12-21, 미리보기 판)
   배치표는 Claude가 학생의 3D 프롬프트를 읽고 정한다. 이 파일은 아래에 정해 둔 부품만 그린다.
   도시는 3×3 구역(북서~남동)과 구역 사이 길 4개(가로_북, 가로_남, 세로_서, 세로_동)로 되어 있다. 화면 위쪽(-z)이 북쪽이다.
   쓰는 법: const v = City3D.mount(상자 요소, 배치표); v.set(새 배치표); v.dispose(); */
(function () {
  'use strict';
  const T = window.THREE;
  if (!T) return;

  const LOTS = ['북서', '북', '북동', '서', '가운데', '동', '남서', '남', '남동'];
  const ROADS = ['가로_북', '가로_남', '세로_서', '세로_동'];
  const USES = ['주거', '업무', '학교', '공원', '숲', '태양광발전', '풍력발전', '에너지저장', '재활용센터', '충전소', '공장', '빈터'];
  const ROOFS = ['평지붕', '태양광', '옥상녹화'];
  const DIRS = { '남': 0, '동': Math.PI / 2, '북': Math.PI, '서': -Math.PI / 2 };
  const LANES = ['차도', '버스', '자전거', '보행'];
  const VEHICLES = ['자동차', '전기차', '버스', '전기버스'];
  const PITCH = 23, LOT = 16, RW = 7, EDGE = 35, BASE = 44, TOP = .3;
  const SEGS = [[-EDGE, -15], [-8, 8], [15, EDGE]];

  // 배치표 다듬기: 모르는 값은 버리고 범위를 넘는 수는 자른다. Claude가 낸 JSON 을 그대로 믿지 않는다
  function clean(src) {
    const L = src && typeof src === 'object' ? src : {}, lots = L.lots && typeof L.lots === 'object' ? L.lots : {}, roads = L.roads && typeof L.roads === 'object' ? L.roads : {};
    const int = (v, a, b, d) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
    const out = { lots: {}, roads: {}, grid: L.grid === true };
    LOTS.forEach(k => {
      const v = lots[k] && typeof lots[k] === 'object' ? lots[k] : {}, use = USES.includes(v.use) ? v.use : '빈터';
      out.lots[k] = {
        use, count: int(v.count, 1, 6, 2), floors: int(v.floors, 1, 10, use === '업무' ? 5 : 2),
        roof: ROOFS.includes(v.roof) ? v.roof : '평지붕', solar_facing: Object.prototype.hasOwnProperty.call(DIRS, v.solar_facing) ? v.solar_facing : '남',
        insulation: v.insulation === true, shade: v.shade === true, pond: v.pond === true,
        trees: int(v.trees, 0, 16, use === '숲' ? 14 : use === '공원' ? 7 : 0), chargers: int(v.chargers, 0, 6, use === '충전소' ? 4 : 0)
      };
    });
    ROADS.forEach(k => {
      const v = roads[k] && typeof roads[k] === 'object' ? roads[k] : {};
      let lanes = [...new Set((Array.isArray(v.lanes) ? v.lanes : []).filter(x => LANES.includes(x)))];
      if (lanes.includes('보행')) lanes = ['보행']; else if (!lanes.length) lanes = ['차도'];
      const vehicles = lanes[0] === '보행' ? [] : (Array.isArray(v.vehicles) ? v.vehicles : []).filter(x => x && VEHICLES.includes(x.kind)).slice(0, 4).map(x => ({ kind: x.kind, n: int(x.n, 1, 4, 1) }));
      out.roads[k] = { lanes, vehicles };
    });
    return out;
  }

  // 작은 도구
  const mats = new Map(), geos = new Map(), texs = new Map();
  let made = [];   // 건물마다 새로 만든 벽면 재질(다시 그릴 때 버린다)
  function mat(color, o = {}) {
    const key = color + '|' + (o.flat ? 1 : 0) + '|' + (o.opacity || 1) + '|' + (o.emissive || '');
    if (!mats.has(key)) mats.set(key, new T.MeshStandardMaterial({ color: new T.Color(color).convertSRGBToLinear(), roughness: o.rough || .85, metalness: o.metal || 0, flatShading: !!o.flat, transparent: !!o.opacity, opacity: o.opacity || 1, emissive: o.emissive ? new T.Color(o.emissive).convertSRGBToLinear() : new T.Color(0) }));
    return mats.get(key);
  }
  function boxGeo(w, h, d) { const k = w + 'x' + h + 'x' + d; if (!geos.has(k)) geos.set(k, new T.BoxGeometry(w, h, d)); return geos.get(k); }
  function box(g, w, h, d, x, y, z, color, o = {}) {
    const m = new T.Mesh(boxGeo(w, h, d), o.material || mat(color, o)); m.position.set(x, y, z);
    m.castShadow = o.cast !== false; m.receiveShadow = true; g.add(m); return m;
  }
  function cyl(g, r, h, x, y, z, color, o = {}) {
    const k = 'c' + r + 'x' + h + 'x' + (o.seg || 10); if (!geos.has(k)) geos.set(k, new T.CylinderGeometry(o.top != null ? o.top : r, r, h, o.seg || 10));
    const m = new T.Mesh(geos.get(k), mat(color, o)); m.position.set(x, y, z); m.castShadow = o.cast !== false; m.receiveShadow = true; g.add(m); return m;
  }
  function ball(g, r, x, y, z, color, o = {}) {
    const k = 'i' + r + (o.detail || 0); if (!geos.has(k)) geos.set(k, new T.IcosahedronGeometry(r, o.detail || 0));
    const m = new T.Mesh(geos.get(k), mat(color, { flat: true, ...o })); m.position.set(x, y, z); m.castShadow = o.cast !== false; m.receiveShadow = true; g.add(m); return m;
  }
  function group(parent, x = 0, z = 0, rot = 0) { const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rot; parent.add(g); return g; }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // 벽면 무늬(창). 단열 건물은 창틀이 두껍다
  function facade(kind, cols, floors, wall, insulated) {
    const key = [kind, cols, floors, wall, insulated ? 1 : 0].join('|'); if (texs.has(key)) return texs.get(key);
    const cw = 64, ch = 64, c = document.createElement('canvas'); c.width = cols * cw; c.height = floors * ch;
    const x = c.getContext('2d'); x.fillStyle = wall; x.fillRect(0, 0, c.width, c.height);
    for (let f = 0; f < floors; f++) for (let i = 0; i < cols; i++) {
      const px = i * cw, py = f * ch;
      if (kind === 'glass') { x.fillStyle = '#6f93a6'; x.fillRect(px + 3, py + 8, cw - 6, ch - 18); x.fillStyle = '#a9c6d2'; x.fillRect(px + 6, py + 11, 10, ch - 24); continue; }
      if (insulated) { x.fillStyle = '#fbfaf5'; x.fillRect(px + 12, py + 12, cw - 24, ch - 22); }
      const inset = insulated ? 18 : 15; x.fillStyle = '#5d859a'; x.fillRect(px + inset, py + inset, cw - inset * 2, ch - inset * 2 + 4);
      x.fillStyle = '#9fc0cf'; x.fillRect(px + inset + 3, py + inset + 3, 7, ch - inset * 2 - 2);
    }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; texs.set(key, t); return t;
  }
  function building(g, w, h, d, x, z, wall, o = {}) {
    const floors = Math.max(1, Math.round(h / (o.floorH || 3))), kind = o.kind || 'wall';
    const side = new T.MeshStandardMaterial({ map: facade(kind, Math.max(1, Math.round(d / 1.7)), floors, wall, o.insulated), roughness: .85 });
    const front = new T.MeshStandardMaterial({ map: facade(kind, Math.max(2, Math.round(w / 1.7)), floors, wall, o.insulated), roughness: .85 });
    const roof = mat(o.roofColor || '#cfcac0');
    made.push(side, front);
    const m = new T.Mesh(boxGeo(w, h, d), [side, side, roof, roof, front, front]); m.position.set(x, TOP + h / 2, z); m.castShadow = m.receiveShadow = true; g.add(m);
    if (o.insulated) box(g, w + .16, .35, d + .16, x, TOP + .18, z, '#f3efe6');
    if (o.shade) for (let f = 0; f < floors; f++) box(g, w * .92, .08, .6, x, TOP + (f + 1) * (h / floors) - .35, z + d / 2 + .3, '#7d8f8a');
    return TOP + h;
  }
  // 기울인 태양광 판 묶음. 판의 앞면이 dir 쪽(남·동·북·서)을 향한다
  function panelRows(g, x, y, z, w, d, dir, tilt = .45) {
    const p = group(g, x, z, DIRS[dir]); p.position.y = y;
    const rows = Math.max(1, Math.floor(d / 2.1)), per = Math.max(1, Math.floor(w / 1.9));
    for (let r = 0; r < rows; r++) for (let i = 0; i < per; i++) {
      const px = (i - (per - 1) / 2) * 1.9, pz = (r - (rows - 1) / 2) * 2.1;
      const m = box(p, 1.7, .07, 1.25, px, .55, pz, '#27496a', { rough: .35, metal: .2 }); m.rotation.x = tilt;
      box(p, .08, .36, .08, px, .18, pz + .45, '#9aa3a3', { cast: false }); box(p, .08, .86, .08, px, .43, pz - .45, '#9aa3a3', { cast: false });
    }
    return p;
  }
  function tree(g, x, z, s, color) { cyl(g, .16 * s, 1.3 * s, x, TOP + .65 * s, z, '#8a6a50', { seg: 6 }); ball(g, .95 * s, x, TOP + 1.3 * s + .6 * s, z, color || '#6a9f6e', { detail: 0 }); }
  function bench(g, x, z, rot = 0) { const b = group(g, x, z, rot); box(b, 1.6, .12, .45, 0, TOP + .5, 0, '#a77a55'); box(b, 1.6, .4, .08, 0, TOP + .75, -.2, '#a77a55'); box(b, .1, .45, .4, -.65, TOP + .22, 0, '#5c5f5a'); box(b, .1, .45, .4, .65, TOP + .22, 0, '#5c5f5a'); }

  // 집(1~2층, 박공지붕). 지붕 태양광은 남쪽 경사면에 놓고 집 전체를 dir 쪽으로 돌린다
  let roofGeo = null;
  function house(g, x, z, lot, n) {
    const rot = lot.roof === '태양광' ? DIRS[lot.solar_facing] : 0, h = group(g, x, z, rot), floors = Math.min(2, lot.floors), wh = 2.6 * floors;
    building(h, 4, wh, 3.6, 0, 0, ['#f3ede2', '#efe2d3', '#e9eadf'][n % 3], { floorH: 2.6, insulated: lot.insulation, shade: lot.shade });
    if (!roofGeo) { const s = new T.Shape(); s.moveTo(-2.1, 0); s.lineTo(2.1, 0); s.lineTo(0, 1.55); s.closePath(); roofGeo = new T.ExtrudeGeometry(s, { depth: 4.5, bevelEnabled: false }); roofGeo.translate(0, 0, -2.25); roofGeo.rotateY(Math.PI / 2); }
    const r = new T.Mesh(roofGeo, mat(['#b8705a', '#6f8f86', '#8c6f63'][n % 3])); r.position.set(0, TOP + wh, 0); r.castShadow = r.receiveShadow = true; h.add(r);
    if (lot.roof === '태양광') { const a = Math.atan2(1.55, 2.1), p = box(h, 3.3, .08, 1.7, 0, TOP + wh + .78 + .09, 1.05, '#27496a', { rough: .35, metal: .2 }); p.rotation.x = a; }
    if (lot.roof === '옥상녹화') { const a = Math.atan2(1.55, 2.1); for (const sgn of [1, -1]) { const p = box(h, 4.2, .12, 2.4, 0, TOP + wh + .8, sgn * 1.02, '#79a86a'); p.rotation.x = sgn * a; } }
    box(h, .8, 1.5, .1, 0, TOP + .75, 1.85, '#9a6b4c');
  }
  // 아파트·업무·학교(평지붕)
  function flatRoof(g, lot, x, top, z, w, d) {
    box(g, w, .25, d, x, top + .12, z, '#bdb8ad');
    if (lot.roof === '태양광') panelRows(g, x, top + .25, z, w - .6, d - .6, lot.solar_facing);
    if (lot.roof === '옥상녹화') { box(g, w - .4, .2, d - .4, x, top + .32, z, '#79a86a'); const r = rng(Math.round(x * 7 + z * 13)); for (let i = 0; i < 4; i++) ball(g, .45, x + (r() - .5) * (w - 1.5), top + .7, z + (r() - .5) * (d - 1.5), '#5f9461'); }
  }
  function slots(n, span = 12.5) {
    const cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), out = [];
    for (let i = 0; i < n; i++) { const c = i % cols, r = Math.floor(i / cols); out.push([(c - (cols - 1) / 2) * span / cols, (r - (rows - 1) / 2) * span / rows]); }
    return out;
  }

  function car(g, x, z, rot, ev) {
    const c = group(g, x, z, rot); c.position.y = .1;
    box(c, 2.3, .65, 1.15, 0, .5, 0, ev ? '#e8eeee' : ['#d98c5f', '#8fa3b8', '#c9b46a'][Math.abs(Math.round(x + z)) % 3]);
    box(c, 1.25, .55, 1.05, -.15, 1.05, 0, '#4f6772');
    for (const sx of [-.7, .7]) for (const sz of [-.55, .55]) { const w = cyl(c, .26, .2, sx, .26, sz, '#2f3a3c', { seg: 10, cast: false }); w.rotation.x = Math.PI / 2; }
    for (const sx of [-1.17, 1.17]) box(c, .04, .16, .5, sx, .42, 0, ev ? '#3f86c9' : '#f4f1e6', { cast: false });
    if (ev) box(c, 2.32, .14, 1.17, 0, .3, 0, '#3f86c9', { cast: false });   // 전기차: 차 아래쪽 파란 띠(전기차 번호판 색)
    return c;
  }
  function bus(g, x, z, rot, ev) {
    const b = group(g, x, z, rot); b.position.y = .1;
    box(b, 5, 1.55, 1.6, 0, 1.05, 0, ev ? '#3f9d8a' : '#e08a3c'); box(b, 4.6, .5, 1.62, .1, 1.35, 0, '#3e5560', { cast: false });
    for (const sx of [-1.6, 1.6]) for (const sz of [-.75, .75]) { const w = cyl(b, .34, .22, sx, .34, sz, '#2f3a3c', { seg: 10, cast: false }); w.rotation.x = Math.PI / 2; }
    if (ev) box(b, 2.8, .32, 1.2, 0, 1.99, 0, '#f1f3ef');
    else { const p = cyl(b, .09, .5, -2.55, .45, .5, '#3b3b3b', { seg: 6 }); p.rotation.z = Math.PI / 2; ball(b, .32, -3.05, .7, .5, '#9b9b98', { opacity: .7, cast: false }); ball(b, .45, -3.6, 1, .5, '#b5b5b2', { opacity: .55, cast: false }); }
    return b;
  }

  // 길
  function road(g, name, info) {
    const horiz = name.startsWith('가로'), at = name.endsWith('북') || name.endsWith('서') ? -11.5 : 11.5;
    const put = (a, b, w, y, h, color, off = 0) => { const len = b - a, mid = (a + b) / 2; return horiz ? box(g, len, h, w, mid, y, at + off, color, { cast: false }) : box(g, w, h, len, at + off, y, mid, color, { cast: false }); };
    if (horiz) put(-EDGE, EDGE, RW, .05, .1, '#5f686b'); else SEGS.forEach(([a, b]) => put(a, b, RW, .05, .1, '#5f686b'));
    const lanes = info.lanes, walk = lanes[0] === '보행', bike = lanes.includes('자전거'), busL = lanes.includes('버스');
    SEGS.forEach(([a, b]) => {
      if (walk) {
        put(a, b, RW, .11, .02, '#e5d9c6');
        for (let t = a + 3; t < b - 1; t += 7) {
          const g2 = group(g, horiz ? t : at, horiz ? at : t); box(g2, 1, .5, 1, 0, .35, 0, '#b9ab95'); ball(g2, .6, 0, .95, 0, '#6a9f6e');
          bench(g, horiz ? t + 2.2 : at - 1.8, horiz ? at - 1.8 : t + 2.2, horiz ? 0 : Math.PI / 2);
        }
        return;
      }
      for (let t = a + 1; t < b - 1; t += 3.2) put(t, Math.min(t + 1.6, b - .5), .16, .11, .02, '#f2eee2');
      for (const s of [-1, 1]) {
        if (bike) put(a, b, 1, .11, .02, '#5aa874', s * (RW / 2 - .5));
        if (busL) put(a, b, 1.5, .115, .02, '#c45a4c', s * (RW / 2 - (bike ? 1 : 0) - .75));
      }
    });
    if (walk) return;
    const items = []; info.vehicles.forEach(v => { for (let i = 0; i < v.n; i++) items.push(v.kind); });
    const spots = [-27, 2, 25, -4, 29, -22, 6, 20]; let i = 0;
    items.forEach(kind => {
      const big = kind === '버스' || kind === '전기버스', side = i % 2 ? -1 : 1, t = spots[i % spots.length]; i++;
      const off = big && busL ? side * (RW / 2 - (bike ? 1 : 0) - .75) : side * (bike && busL ? .9 : 1.25);
      const rot = horiz ? (side > 0 ? 0 : Math.PI) : (side > 0 ? -Math.PI / 2 : Math.PI / 2);
      const x = horiz ? t : at + off, z = horiz ? at + off : t;
      if (big) bus(g, x, z, rot, kind === '전기버스'); else car(g, x, z, rot, kind === '전기차');
    });
  }

  // 구역
  function lotPad(g, x, z, use) {
    const color = { '주거': '#dad3c3', '업무': '#d2d3cc', '학교': '#dad3c3', '공원': '#94c087', '숲': '#86b47b', '태양광발전': '#aecb99', '풍력발전': '#aecb99', '에너지저장': '#ccced0', '재활용센터': '#ccced0', '충전소': '#c6cbcc', '공장': '#c2c0b8', '빈터': '#b9d2a8' }[use];
    box(g, LOT, TOP, LOT, x, TOP / 2, z, color, { cast: false });
  }
  function lot(g, name, L, spinners) {
    const i = LOTS.indexOf(name), x = (i % 3 - 1) * PITCH, z = (Math.floor(i / 3) - 1) * PITCH, r = rng(i * 97 + 11);
    lotPad(g, x, z, L.use);
    const U = L.use;
    if (U === '주거' && L.floors <= 2) slots(L.count).forEach(([dx, dz], n) => house(g, x + dx, z + dz, L, n));
    else if (U === '주거' || U === '업무') {
      const n = U === '주거' ? L.count : Math.min(L.count, 4), w = U === '업무' ? 5.2 : 5, d = U === '업무' ? 5.2 : 4.2;
      slots(n).forEach(([dx, dz], k) => { const top = building(g, Math.min(w, 13 / Math.ceil(Math.sqrt(n)) - 1), 3 * L.floors, Math.min(d, 13 / Math.ceil(n / Math.ceil(Math.sqrt(n))) - 1.2), x + dx, z + dz, U === '업무' ? '#c9d3d6' : ['#f1ebe0', '#e8dccd', '#e6e8de'][k % 3], { kind: U === '업무' ? 'glass' : 'wall', insulated: L.insulation, shade: L.shade }); flatRoof(g, L, x + dx, top, z + dz, Math.min(w, 13 / Math.ceil(Math.sqrt(n)) - 1), Math.min(d, 13 / Math.ceil(n / Math.ceil(Math.sqrt(n))) - 1.2)); });
    } else if (U === '학교') {
      const fl = Math.min(4, Math.max(2, L.floors)), top = building(g, 12, 3 * fl, 4.6, x, z - 3.2, '#efe6d2', { insulated: L.insulation, shade: L.shade, roofColor: '#cfc7b7' });
      flatRoof(g, L, x, top, z - 3.2, 12, 4.6); box(g, 12, .04, 6, x, TOP + .02, z + 3.8, '#d8b98f', { cast: false });
      for (const s of [-1, 1]) box(g, .15, 1.2, 1.6, x + s * 5.6, TOP + .6, z + 3.8, '#f4f4f0');
    } else if (U === '공원' || U === '숲') {
      if (U === '공원') { box(g, 14, .03, 1.4, x, TOP + .02, z, '#e3d6bd', { cast: false }); box(g, 1.4, .03, 14, x, TOP + .02, z, '#e3d6bd', { cast: false }); }
      if (L.pond) {
        const k = 'pond'; if (!geos.has(k)) geos.set(k, new T.CircleGeometry(3.3, 24));
        const p = new T.Mesh(geos.get(k), mat('#7fb3c6', { rough: .3 })); p.rotation.x = -Math.PI / 2; p.position.set(x + 3, TOP + .04, z - 3); p.receiveShadow = true; g.add(p);
        for (let k2 = 0; k2 < 9; k2++) { const a = k2 / 9 * Math.PI * 2; cyl(g, .05, .9, x + 3 + Math.cos(a) * 3.5, TOP + .45, z - 3 + Math.sin(a) * 3.5, '#6e9a55', { seg: 4 }); }
      }
      for (let k2 = 0; k2 < L.trees; k2++) {
        let tx, tz, tries = 0; do { tx = (r() - .5) * 13.5; tz = (r() - .5) * 13.5; tries++; } while (tries < 20 && ((L.pond && Math.hypot(tx - 3, tz + 3) < 4.3) || (U === '공원' && (Math.abs(tx) < 1.2 || Math.abs(tz) < 1.2))));
        tree(g, x + tx, z + tz, .8 + r() * .5, ['#6a9f6e', '#5b9468', '#7cab72', '#4f8a5e'][k2 % 4]);
      }
      if (U === '공원') { bench(g, x - 3, z + 1.6); bench(g, x + 4.5, z + 1.6); }
    } else if (U === '태양광발전') panelRows(g, x, TOP, z, 13, 13, L.solar_facing, .55);
    else if (U === '풍력발전') {
      const n = Math.min(3, Math.max(1, L.count)); slots(n).forEach(([dx, dz]) => {
        const tx = x + dx, tz = z + dz; cyl(g, .32, 13, tx, TOP + 6.5, tz, '#f3f4f1', { top: .18, seg: 10 }); box(g, 1.4, .8, .8, tx, TOP + 13.2, tz, '#f3f4f1');
        const hub = new T.Group(); hub.position.set(tx, TOP + 13.2, tz + .55); g.add(hub); hub.userData.speed = .8 + r() * .4; spinners.push(hub);
        ball(hub, .32, 0, 0, 0, '#e6e8e4'); for (let b = 0; b < 3; b++) { const blade = box(hub, .35, 5.2, .1, 0, 2.6, 0, '#f6f7f4'); const arm = new T.Group(); arm.rotation.z = b * Math.PI * 2 / 3; hub.add(arm); arm.add(blade); }
      });
    } else if (U === '에너지저장') {
      for (let k2 = 0; k2 < 3; k2++) { box(g, 4, 2.2, 2, x - 4.5 + k2 * 4.5, TOP + 1.1, z - 2, '#eef1ee'); box(g, 4.02, .3, 2.02, x - 4.5 + k2 * 4.5, TOP + 1.5, z - 2, '#4f9a6b'); }
      box(g, 2.4, 2.6, 2, x, TOP + 1.3, z + 3.5, '#a3aaa6'); for (let k2 = 0; k2 < 6; k2++) cyl(g, .06, 1.6, x - 3 + k2 * 1.2, TOP + .8, z + 5.8, '#8d9591', { seg: 4 });
    } else if (U === '재활용센터') {
      const top = building(g, 8, 4, 5, x - 1.5, z - 3, '#a9c0b5', { roofColor: '#5f8278' });
      ['#4f7fb8', '#e2c04f', '#5aa16a', '#c76d5a'].forEach((c, k2) => { box(g, 1.3, 1.5, 1.1, x - 4.5 + k2 * 2, TOP + .75, z + 2.6, c); box(g, 1.4, .12, 1.2, x - 4.5 + k2 * 2, TOP + 1.55, z + 2.6, '#3f4a48'); });
      for (let k2 = 0; k2 < 4; k2++) box(g, 1.1, .8, 1.1, x + 4.6 + (k2 % 2) * 1.2, TOP + .4 + Math.floor(k2 / 2) * .82, z + 2.2, '#c2a47a');
      void top;
    } else if (U === '충전소') {
      const n = Math.max(1, L.chargers); box(g, 13, .3, 5.5, x, TOP + 4, z - 1, '#eef1ee'); for (const sx of [-6, 6]) for (const sz of [-3.4, 1.4]) cyl(g, .15, 4, x + sx, TOP + 2, z + sz, '#9aa3a3', { seg: 6 });
      for (let k2 = 0; k2 < n; k2++) { const cx = n === 1 ? x : x - 5.4 + k2 * 10.8 / (n - 1); box(g, .5, 1.6, .4, cx, TOP + .8, z - 3, '#f7f8f5'); box(g, .3, .3, .05, cx, TOP + 1.25, z - 2.78, '#45c070', { emissive: '#2c8a4c' }); car(g, cx, z - .6 + .1, -Math.PI / 2, true).position.y = TOP; }
    } else if (U === '공장') {
      building(g, 9, 5, 6, x - 1, z, '#a7a6a0', { roofColor: '#7e7d78' });
      for (const sx of [3, 5]) { cyl(g, .55, 10, x + sx, TOP + 5, z - 1.5, '#8d8a84', { seg: 10 }); ball(g, .9, x + sx + .3, TOP + 10.8, z - 1.5, '#a3a39f', { opacity: .75, cast: false }); ball(g, 1.3, x + sx + 1, TOP + 12, z - 1.8, '#b9b9b5', { opacity: .55, cast: false }); }
    }
  }
  function powerGrid(g) {
    const tops = [];
    for (let t = -32; t <= 32; t += 8) tops.push([t, 11.5 + RW / 2 + .5]);
    for (let t = 32; t >= -32; t -= 8) tops.push([-11.5 - RW / 2 - .5, t]);
    const pts = [[], []];
    tops.forEach(([x, z]) => { cyl(g, .13, 6.5, x, TOP + 3.25, z, '#8a7f72', { seg: 6 }); box(g, 1.6, .12, .12, x, TOP + 6.1, z, '#6f665c'); pts[0].push(new T.Vector3(x - .7, TOP + 6.15, z)); pts[1].push(new T.Vector3(x + .7, TOP + 6.15, z)); });
    pts.forEach(p => g.add(new T.Line(new T.BufferGeometry().setFromPoints(p), new T.LineBasicMaterial({ color: '#3d3a36' }))));
  }
  function compass(g) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    x.fillStyle = 'rgba(255,255,255,.88)'; x.beginPath(); x.arc(128, 128, 118, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#c4473a'; x.beginPath(); x.moveTo(128, 30); x.lineTo(162, 128); x.lineTo(94, 128); x.closePath(); x.fill();
    x.fillStyle = '#7d8a87'; x.beginPath(); x.moveTo(128, 226); x.lineTo(162, 128); x.lineTo(94, 128); x.closePath(); x.fill();
    x.fillStyle = '#2c3b38'; x.font = 'bold 54px sans-serif'; x.textAlign = 'center'; x.fillText('북', 128, 26 + 0); x.font = 'bold 40px sans-serif'; x.fillText('남', 128, 250);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding;
    const m = new T.Mesh(new T.PlaneGeometry(9, 9), new T.MeshBasicMaterial({ map: t, transparent: true })); m.rotation.x = -Math.PI / 2; m.position.set(-37.5, .04, 37.5); g.add(m);
  }

  function build(layout) {
    const L = clean(layout), g = new T.Group(), spinners = [];
    box(g, BASE * 2, 1.2, BASE * 2, 0, -.6, 0, '#b1cda1', { cast: false });
    ROADS.forEach(k => road(g, k, L.roads[k]));
    for (const ix of [-11.5, 11.5]) for (const iz of [-11.5, 11.5]) box(g, RW, .1, RW, ix, .05, iz, '#5f686b', { cast: false });
    LOTS.forEach(k => lot(g, k, L.lots[k], spinners));
    if (L.grid) powerGrid(g);
    compass(g);
    return { g, spinners, layout: L };
  }

  function mount(el, layout) {
    const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); renderer.outputEncoding = T.sRGBEncoding;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    const cv = renderer.domElement; cv.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab'; el.appendChild(cv);
    const scene = new T.Scene(); scene.background = new T.Color('#cfe6e2');
    const camera = new T.PerspectiveCamera(36, 1, 1, 500);
    scene.add(new T.HemisphereLight('#fffaf0', '#6f8a78', .6));
    const sun = new T.DirectionalLight('#fff4dc', .78); sun.position.set(-22, 60, 48); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 1, far: 180 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; scene.add(sun);
    const fill = new T.DirectionalLight('#dceff5', .22); fill.position.set(30, 25, -30); scene.add(fill);
    const view = { yaw: .62, pitch: .66, radius: 112 }, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    let built = null, raf = 0, queued = false;
    function frame(t) {
      const w = el.clientWidth || 1, h = el.clientHeight || 1; if (cv.width !== Math.round(w * renderer.getPixelRatio())) renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      const hr = Math.cos(view.pitch) * view.radius; camera.position.set(Math.sin(view.yaw) * hr, Math.sin(view.pitch) * view.radius, Math.cos(view.yaw) * hr); camera.lookAt(0, 0, 0);
      if (built) built.spinners.forEach(s => { s.rotation.z = (t || 0) * .0012 * s.userData.speed; });
      renderer.render(scene, camera);
    }
    function loop(t) { raf = requestAnimationFrame(loop); frame(t); }
    function request() { if (raf || queued) return; queued = true; requestAnimationFrame(t => { queued = false; frame(t); }); }
    function set(next) {
      if (built) { scene.remove(built.g); built.made.forEach(m => m.dispose()); }
      made = []; built = build(next); built.made = made; scene.add(built.g);
      cancelAnimationFrame(raf); raf = 0; if (built.spinners.length) loop(0); else request();
      return built.layout;
    }
    const pts = new Map();
    cv.addEventListener('pointerdown', e => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { cv.setPointerCapture(e.pointerId); } catch (_) { } cv.style.cursor = 'grabbing'; });
    cv.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p) return;
      if (pts.size === 1) { view.yaw -= (e.clientX - p.x) * .008; view.pitch = clamp(view.pitch + (e.clientY - p.y) * .005, .3, 1.35); }
      else if (pts.size === 2) { const other = [...pts.entries()].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(p.x - other.x, p.y - other.y), d1 = Math.hypot(e.clientX - other.x, e.clientY - other.y); if (d0 > 0 && d1 > 0) view.radius = clamp(view.radius * d0 / d1, 45, 150); }
      p.x = e.clientX; p.y = e.clientY; request();
    });
    ['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, e => { pts.delete(e.pointerId); if (!pts.size) cv.style.cursor = 'grab'; }));
    cv.addEventListener('wheel', e => { e.preventDefault(); view.radius = clamp(view.radius * (e.deltaY > 0 ? 1.08 : .93), 45, 150); request(); }, { passive: false });
    const ro = window.ResizeObserver ? new ResizeObserver(request) : null; if (ro) ro.observe(el);
    set(layout);
    return {
      set, canvas: cv,
      view(o) { Object.assign(view, o || {}); request(); },
      dispose() { cancelAnimationFrame(raf); raf = 0; if (ro) ro.disconnect(); if (built) built.made.forEach(m => m.dispose()); renderer.dispose(); try { renderer.forceContextLoss(); } catch (_) { } cv.remove(); }   // 단계를 오가도 WebGL 화면이 쌓이지 않게
    };
  }

  window.City3D = { mount, clean, LOTS, ROADS, USES, ROOFS, LANES, VEHICLES, DIRS: Object.keys(DIRS) };
})();

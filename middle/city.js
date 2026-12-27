// 중학교 도시 제안서의 3D 도시 초안(2026-12-27). 그리기는 고교 4차시와 같은 assets/learning/city3d.js 가 한다.
// 먼저 학생이 고른 장소와 방법으로 초안을 바로 만든다(인터넷이나 AI 없이도 된다).
// 수업에 참여했고 선생님이 AI 대화를 열어 두었으면, 이어서 제안서 글을 서버 함수 asi-ai 의 city3d 로 보내 글까지 담은 초안으로 바꾼다.
// 결과는 답안의 문자열 칸에 둔다: city 배치표(JSON), cityFrom 만들 때의 제안서, cityBy 'choice' 또는 'ai'.
(() => {
  'use strict';
  const api = window.ASI, C = window.MiddleClass;
  const WHY = {
    chat_closed: '선생님이 AI 대화를 닫아서', too_many: '한 시간에 할 수 있는 횟수를 모두 써서', chat_busy: 'AI가 내 다른 질문에 답하는 중이라',
    refusal: 'AI가 이 제안서로는 도시를 만들지 않아서', rate_limited: 'AI에게 요청이 몰려서', network: '인터넷 연결이 끊겨서', timeout: '시간이 너무 오래 걸려서'
  };
  const FILES = ['../vendor/three.min.js', '../assets/learning/city3d.js?v=20261222'];
  let loading = null, viewer = null;

  function load() {
    if (window.City3D) return Promise.resolve();
    return loading ||= FILES.reduce((p, src) => p.then(() => new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(Error(src)); }; document.head.append(s);
    })), Promise.resolve()).then(() => { if (!window.City3D) throw Error('City3D'); }).catch(e => { loading = null; throw e; });
  }

  // 고른 장소와 방법 → 배치표. 나머지는 늘 같은 기본 도시로 채운다
  const PLACES = {'학교': ['가운데'], '주택과 아파트': ['북서', '서', '남서'], '상가와 사무실': ['북', '동']};
  function fromChoices({place, first, second}) {
    const lot = (use, o) => ({use, count: 3, floors: 2, roof: '평지붕', solar_facing: '남', insulation: false, shade: false, pond: false, trees: 0, chargers: 0, ...o});
    const lots = {
      북서: lot('주거', {count: 4, floors: 5}), 북: lot('업무', {count: 2, floors: 6}), 북동: lot('공장'),
      서: lot('주거', {count: 4}), 가운데: lot('학교', {floors: 3}), 동: lot('업무', {floors: 4}),
      남서: lot('주거'), 남: lot('공원', {trees: 7}), 남동: lot('빈터')
    };
    const road = n => ({lanes: ['차도'], vehicles: [{kind: '자동차', n}]});
    const roads = {가로_북: road(3), 가로_남: road(3), 세로_서: road(2), 세로_동: road(2)};
    // 도로를 골랐는데 건물에 하는 방법이면 길가의 업무 구역에 나타낸다
    const at = (PLACES[place] || PLACES['상가와 사무실']).map(k => lots[k]);
    [first, second].forEach((policy, i) => {
      if (policy === '태양광 발전 늘리기') { at.forEach(x => { x.roof = '태양광'; }); if (!i) lots.남동 = lot('태양광발전'); }
      if (policy === '건물 단열 개선하기') at.forEach(x => { x.insulation = true; });
      if (policy === '대중교통 이용 늘리기') (i ? ['가로_남'] : ['가로_북', '가로_남']).forEach(k => {
        roads[k].lanes.push('버스'); roads[k].vehicles = [{kind: '버스', n: 2}, {kind: '자동차', n: 1}];
      });
      if (policy === '자전거길과 걷는 길 늘리기') (i ? ['세로_서'] : ['세로_서', '세로_동']).forEach(k => {
        roads[k].lanes.push('자전거'); roads[k].vehicles = [{kind: '자동차', n: 1}];
      });
      if (policy === '자전거길과 걷는 길 늘리기' && !i) roads.세로_동 = {lanes: ['보행'], vehicles: []};
    });
    return {lots, roads, grid: false};
  }

  // 캔버스는 바로 떼고, 예약된 그리기가 끝난 뒤(세 프레임 뒤)에 그래픽 자원을 돌려준다. 바로 돌려주면 남은 그리기가 오류를 낸다
  function drop() {
    const v = viewer; viewer = null;
    if (!v) return;
    v.canvas.remove();
    let n = 3; const end = () => { if (n--) requestAnimationFrame(end); else try { v.dispose(); } catch {} }; end();
  }
  // 상자에 배치표를 그린다. 그리지 못하면 글로 알린다
  async function show(box, text) {
    drop();
    if (!box) return;
    if (!text) { box.innerHTML = '<p>아직 만든 도시가 없어요.</p>'; return; }
    box.innerHTML = '<p>3D 도시를 여는 중이에요.</p>';
    try {
      await load();
      if (!box.isConnected) return;
      drop(); box.replaceChildren();
      const v = viewer = window.City3D.mount(box, JSON.parse(text));
      v.canvas.setAttribute('role', 'img'); v.canvas.setAttribute('aria-label', '제안서로 만든 3D 도시 초안');
    } catch { drop(); box.innerHTML = '<p>이 기기에서는 3D 도시를 열 수 없어요. 제안서는 그대로 제출할 수 있어요.</p>'; }
  }

  const canAI = () => C.joined() && !!C.token() && !!window.MiddleChat?.isOpen();
  // AI 에게 받은 배치표. 만들지 못하면 까닭을 담아 던진다
  async function fromAI(text) {
    try {
      await load();
      const r = await api.ai({token: C.token(), action: 'city3d', text});
      const s = JSON.stringify(window.City3D.clean(r?.layout));
      if (!r?.layout || s.length > 5000) throw Error('layout');
      return s;
    } catch (e) { throw Error((WHY[e?.raw] || WHY[e?.code] || 'AI가 초안을 만들지 못해서') + ' 고른 장소와 방법으로 만든 초안을 보여 줘요.'); }
  }
  window.MiddleCity = {fromChoices, fromAI, canAI, show, drop};
})();

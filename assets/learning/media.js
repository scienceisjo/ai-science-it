// 고등학교 탐구 화면의 단계 영상, 에코 안내 띠, 소리 단추(2026-12-28).
// 영상은 할 일만 알려 주고 답은 말하지 않는다. 비교집단에도 똑같이 보여 준다. 학생 기록(S)에는 아무것도 쓰지 않는다.
// 영상 창을 끄고 시험하려면 localStorage 의 nz-video-off 를 1 로 둔다.
(() => {
  'use strict';
  const Fx = window.NZFx, NZ = window.NZSimple;
  if (!Fx) return;
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

  // 소리 단추
  const tools = document.querySelector('body>header .tools');
  if (tools) {
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'nz-sound'; b.className = 'icon';
    const paint = () => { b.innerHTML = Fx.icon(); b.title = Fx.label(); b.setAttribute('aria-label', Fx.label()); };
    b.onclick = () => { Fx.toggle(); paint(); }; paint(); tools.append(b);
  }
  // 창이 열릴 때
  for (const id of ['modal', 'story-dialog']) {
    const d = document.getElementById(id);
    if (d) new MutationObserver(() => { if (d.open) Fx.play('open'); }).observe(d, {attributes: true, attributeFilter: ['open']});
  }
  // 앞 화면에서 마친 활동을 다음 화면에서 축하한다
  let cheer = null;
  try { cheer = sessionStorage.getItem('nz-cheer'); sessionStorage.removeItem('nz-cheer'); } catch {}
  if (cheer) setTimeout(() => { Fx.wake(); Fx.burst(innerWidth / 2, innerHeight * .4, cheer === 'win' ? 160 : 70); setTimeout(() => Fx.play(cheer), 80); }, 900);

  if (typeof INQUIRY_PAGE === 'undefined' || !INQUIRY_PAGE || COUNCIL_PAGE || !NZ || !NZ.active) return;

  const TIME = /*TIME*/[['0:32', '0:28', '0:15', '0:18', '0:20'], ['0:30', '0:19', '0:15', '0:16', '0:17'], ['0:25', '0:20', '0:17', '0:16', '0:13'], ['0:20', '0:19', '0:19', '0:17', '0:18']]/*END*/;
  const LEAD = [
    ['새 도시의 초안에 「재생에너지 비율이 높아졌으니 탄소 문제도 해결될 것이다」라고 적혀 있어요. 먼저 두 해의 CO₂ 배출량을 비교해 첫 번째 근거를 찾아 주세요.',
      '이번에는 두 번째 근거를 찾아요. 화석연료와 저탄소 에너지의 비율을 읽고, 같은 기간의 배출량과 비교해 주세요.',
      '근거가 두 개 모였어요. 1단계에서 고른 처음 설명을 다시 읽고, 유지할지 수정할지 정해 주세요.',
      'AI도 배출량을 설명하는 글을 썼어요. 두 주장을 하나씩 읽고, 내가 찾은 근거로 확인할 수 있는지 판단해 주세요.',
      '지금까지 찾은 근거로 초안에 답할 차례예요. 주장과 근거를 고르고, 둘을 이어 주는 까닭을 한 문장으로 써 주세요.'],
    ['다른 도시의 정책을 우리 도시에 그대로 쓰자는 제안이 왔어요. 두 도시의 총배출량을 보고 첫 판단을 남겨 주세요. 뒤에서 바꿔도 괜찮아요.',
      '이번에는 배출이 어디에서 나오는지 살펴봐요. 두 도시의 부문별 막대를 비교하고, 알게 된 점을 근거로 저장해 주세요.',
      '총배출량과 부문별 자료를 모두 보았어요. 1단계에서 남긴 첫 판단이 그대로인지, 달라졌는지 골라 주세요.',
      'AI도 두 도시를 비교해 결론을 내렸어요. 수치, 기간, 범위, 부문을 확인하고 AI의 판단을 받아들일지 정해 주세요.',
      '조사한 내용을 도시 사례 카드로 정리해요. 우리 도시에 가져올 전략을 고르고, 까닭을 한 문장으로 써 주세요.'],
    ['태양광 지붕을 얹은 건물에 「이제 제로 건물이다」라는 메모가 붙어 있어요. 패널 용량을 바꾸며 하루 동안 만든 전기와 쓴 전기를 비교해 주세요.',
      '건물 한 채에서 도시 전체로 넓혀 봐요. 건물 전기를 바꾼 뒤에도 남은 배출을 찾고, 먼저 줄일 부문을 골라 주세요.',
      'AI가 우리 도시에 쓸 기술 두 가지를 추천했어요. 내가 가진 자료로 판단할 수 있는지 살펴보고, 받아들일지 정해 주세요.',
      '지금까지 찾은 근거로 도시 계획을 세워요. 먼저 해결할 문제를 정하고, 필요한 기술을 골라 까닭을 써 주세요.',
      '1차시부터 저장한 근거와 산출물이 모두 모여 있어요. 빠진 것이 있는지 확인해 주세요. 다음 시간에 이 기록으로 3D 도시를 만들어요.'],
    ['이제 여러분이 도시를 설계해요. 1~3차시에 저장한 근거를 읽고, 설계에 쓸 근거를 골라 주세요.',
      '정책을 세 개까지 고르고, 부문별 배출량이 어떻게 달라지는지 비교해 주세요. 정책마다 내가 저장한 근거를 연결해요.',
      '고른 정책을 3D 도시로 옮길 글을 써요. 무엇을 어디에 놓을지 칸마다 구체적으로 적고, 계획과 맞는지 점검해 주세요.',
      '3단계에서 쓴 프롬프트로 3D 도시를 만들어요. 계획과 다르게 나온 곳을 찾고, 고칠 방법을 써 주세요.',
      '네 번의 의뢰를 마친 최종 산출물이에요. 내 도시를 소개할 때 말할 근거와 아직 남은 문제를 확인해 주세요.']
  ];
  const src = (l, s) => 'assets/video/lesson-' + (l + 1) + '-' + (s + 1);
  const name = (l, s) => (s + 1) + '. ' + NZ.steps[l][s].name;

  // 에코 안내 띠: 활동 본문 바로 위
  const content0 = getContent;
  getContent = function (l, s) {
    const body = content0.apply(this, arguments);
    if (!LEAD[l] || !LEAD[l][s]) return body;
    return '<div class="nz-lead"><video class="nz-eco" src="assets/video/eco.mp4" poster="assets/video/eco.jpg" muted loop playsinline ' + (Fx.calm() ? '' : 'autoplay') + ' aria-hidden="true" tabindex="-1"></video><p><b>에코</b>' + esc(LEAD[l][s]) + '</p>'
      + '<button type="button" id="nz-clip-open" aria-label="' + esc(NZ.steps[l][s].name) + ' 영상 보기 ' + TIME[l][s] + '"><img src="' + src(l, s) + '.jpg" alt=""><span>▶ 영상 ' + TIME[l][s] + '</span></button></div>' + body;
  };

  const box = document.createElement('dialog');
  box.id = 'nz-clip'; box.setAttribute('aria-labelledby', 'nz-clip-title'); document.body.append(box);
  function openClip(l, s) {
    box.innerHTML = '<div class="nz-clip-head"><h2 id="nz-clip-title">' + (l + 1) + '차시 · ' + esc(name(l, s)) + '</h2><button type="button" data-clip-close>닫기 ✕</button></div>'
      + '<div class="nz-clip-film"><video src="' + src(l, s) + '.mp4" poster="' + src(l, s) + '.jpg" controls playsinline></video><button type="button" class="nz-clip-play" hidden>▶ 영상 보기</button></div>'
      + '<div class="nz-clip-foot"><small>영상은 활동 화면에서 다시 볼 수 있어요.</small><button type="button" class="primary" data-clip-close>건너뛰고 활동 시작 →</button></div>';
    if (!box.open) box.showModal();
    const v = box.querySelector('video'), go = box.querySelector('.nz-clip-foot button');
    v.onended = () => { go.textContent = '활동 시작 →'; go.classList.add('ready'); go.focus(); };
    // 자동 재생을 막는 기기(아이패드 등)에서는 큰 재생 단추를 보여 준다
    const big = box.querySelector('.nz-clip-play');
    big.onclick = () => v.play().catch(() => {}); v.onplay = () => { big.hidden = true; };
    v.play().catch(() => { if (box.open && v.isConnected) big.hidden = false; });
  }
  box.addEventListener('close', () => { box.innerHTML = ''; Fx.play('go'); });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-clip-close]')) box.close();
    else if (e.target.closest('#nz-clip-open')) openClip(S.lesson, S.steps[S.lesson]);
  });

  // 새 활동이 열리면 한 번 나타나는 움직임을 보여 주고, 처음이면 영상을 튼다
  let shown = '';
  function arrive() {
    const l = S.lesson, s = S.steps[l], key = l + '-' + s;
    if (key === shown || !document.querySelector('.nz-lead')) return;
    shown = key; Fx.enter(document.querySelector('.workspace'));
    if (PRESENTATION || get('nz-video-off') === '1') return;
    const id = 'nz-clip-' + S.id + '-' + key;
    if (get(id) || (s > 0 && NZ.gate(S.simple, l, s - 1))) return;
    const wait = () => {
      if (shown !== key) return;
      if (document.querySelector('dialog[open],#research-gate')) return void setTimeout(wait, 500);
      put(id, '1'); openClip(l, s);
    };
    setTimeout(wait, 350);
  }
  const render0 = render;
  render = function () { const r = render0.apply(this, arguments); arrive(); return r; };
  document.getElementById('scroll')?.insertAdjacentHTML('beforeend', Fx.skyline());

  // 기록하고 다음으로 갈 때
  let before = null;
  document.addEventListener('click', e => { if (e.target.closest('#next,#class-to-map')) before = {l: S.lesson, s: S.steps[S.lesson], d: S.done[S.lesson]}; }, true);
  document.addEventListener('click', e => {
    if (!e.target.closest('#next,#class-to-map') || !before) return;
    const {l, s, d} = before, won = s === 4 && S.done[l] && !document.querySelector('dialog[open]'), ok = won || S.steps[l] > s || S.lesson !== l;
    before = null;
    if (!ok) return Fx.play('no');
    // 다음 화면이 새로 열리면 거기서 축하한다. 이 화면에 그대로 있을 때만 여기서 소리를 낸다
    try { sessionStorage.setItem('nz-cheer', won ? 'win' : 'save'); } catch {}
    setTimeout(() => { try { sessionStorage.removeItem('nz-cheer'); } catch {} Fx.play(won && !d ? 'win' : 'save'); }, 2500);
  });
  // 3D 도시가 다 만들어졌을 때
  document.addEventListener('click', e => {
    if (!e.target.closest('#c3-make')) return;
    const old = S.city3d, t0 = Date.now(), look = setInterval(() => {
      if (S.city3d !== old && S.city3d) { clearInterval(look); Fx.play('build'); Fx.burst(innerWidth / 2, innerHeight / 2, 140); }
      else if (Date.now() - t0 > 240000) clearInterval(look);
    }, 400);
  });
})();

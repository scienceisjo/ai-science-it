/* 선생님 수업 화면 · 화석 수사대 설정
   질문 목록은 탐구 16개 화면의 입력 칸 이름(state.records['차시-단계'][칸 이름])을 2026-11-10 화면에서 뽑은 것.
   탐구 화면의 칸 이름을 바꾸면 여기도 맞춘다. 탐구 이름(steps)은 index.html 의 CHAPTERS[차시].steps 와 같아야 한다(2026-12-08 이름 변경). 루브릭은 아래 rubric(P1~P8). */
(function () {
  'use strict';
  const lessons = ['다섯 번의 침묵', '시간이 뒤섞인 방', '표본실의 거짓말', '지구의 기억을 연결하라'];
  const steps = [
    ['그래프에서 줄어든 구간 찾기', '원인 가설 고르기', '증거로 가설 확인하기', '다섯 대멸종의 원인 정리하기'],
    ['화석과 복원 그림 구분하기', '지질 시대 순서와 길이 맞추기', '시간 단서와 환경 단서 나누기', '산호 화석 설명 고쳐 쓰기'],
    ['관찰과 추론 구분하기', '화석 네 가지 관찰하고 그리기', '화석과 복원 모형 비교하기', '복원 모형 보고서 고쳐 쓰기'],
    ['지금까지의 기록 모으기', '환경 변화와 생물 변화 연결하기', '친구와 서로 검토하기', '내 보고서 개요 짜기']
  ];
  const fields = {
    '1-0': ['대상', '감소 구간', '감소 구간과 원인', '자료실 · 그래프 기록실'],   // 11-20 자료실 카드(선택)
    '1-1': ['집중 사건', '잠정 가설', '가설 선택 이유'],
    '1-2': ['심사 사건', '자료의 관찰 사실', '자료의 해석', '판단', '판단 이유', '자료실 · 페름기 말', '자료실 · 백악기 말'],
    '1-3': ['1차 대멸종', '2차 대멸종', '3차 대멸종', '4차 대멸종', '5차 대멸종'],   // 11-13 서술 3칸 → 대멸종별 원인 가설 고르기
    '2-0': ['자료 0', '자료 1', '자료 2', '분류 이유'],
    '2-1': ['순서 0', '순서 1', '순서 2', '순서 3', '길이 0', '길이 1', '길이 2', '길이 3', '비율 해석'],
    '2-2': ['자료 A', '자료 B', '분류 근거'],
    '2-3': ['수정 문장', '추가 자료'],
    '3-0': ['관찰 문장', '추론 문장', '구분 근거'],
    '3-1': ['삼엽충 관찰', '암모나이트 관찰', '양치식물 관찰', '조개 관찰', '상세 표본', '환경 추론', '관찰 한계'],
    '3-2': ['대응 구조', '추론 요소', '미확인 요소'],
    '3-3': ['수정 보고서', '검증 계획', '복원의 가치'],
    '4-0': ['집중 경계', '공통 연결', '선캄브리아시대 기록', '고생대 기록', '중생대 기록', '신생대 기록'],
    '4-1': ['시작 시대', '다음 시대', '환경 변화', '생물 변화', '인과 근거', '설명 상태', '설명의 한계'],
    '4-2': ['동료의 지지', '동료 질문', '설명 수정'],
    '4-3': ['탐구 제목', '시대 선정', '환경 특징', '화석 근거', '변천 설명', '결론', '마지막 문장']
  };
  const era = { '1차 대멸종': '오르도비스기 말', '2차 대멸종': '데본기 말', '3차 대멸종': '페름기 말', '4차 대멸종': '트라이아스기 말', '5차 대멸종': '백악기 말' };
  const questions = Object.entries(fields).flatMap(([k, names]) => {
    const [l, s] = k.split('-').map(Number);
    return names.map(name => ({ key: k + '|' + name, lesson: l, step: s, stepName: steps[l - 1][s], label: era[name] ? name + '(' + era[name] + ') 원인 가설' : name, path: ['records', k, name] }));
  });
  const labels = Object.fromEntries(questions.map(q => [q.key, q.stepName + ' · ' + q.label]));
  const place = (id, lesson) => {
    if (!id) return '아직 신호 없음';
    const m = /^step-(\d)$/.exec(id);
    if (m) { const n = +m[1] - 1, name = lesson && steps[lesson - 1] && steps[lesson - 1][n]; return (name || (+m[1]) + '단계') + ' 앞'; }
    return ({ start: '처음 자리', guide: 'ECHO 옆', portal: '시간 관문', inquiry: '탐구 화면', map: '지도 위' })[id] || id;
  };
  // 루브릭 P1~P8(모은 선생님 초안) — fossil-rubric.js
  const rubric = window.ASI_FOSSIL_RUBRIC || [];

  window.ASI_PROGRAMS = window.ASI_PROGRAMS || {};
  window.ASI_PROGRAMS.fossil = {
    id: 'fossil', name: '화석 수사대', studentPath: './', total: 50,
    lessons, steps, questions, labels, rubric, place, stepCount: 4,
    // 갤러리 워크에서 친구에게 보여 줄 카드(사건마다 한 장, 칸은 4개까지)
    gallery: [{ lesson: 1, title: '증거 확인 카드', fields: [{ label: '확인한 사건', path: ['records', '1-2', '심사 사건'] }, { label: '판단', path: ['records', '1-2', '판단'] }, { label: '판단 이유', path: ['records', '1-2', '판단 이유'] }] }],
    // 화석은 학습하기 쪽 대신 사건 이야기 장면을 띄운다(학생 앱이 CHAPTERS[차시].intro 를 그림)
    learnName: '사건 이야기',
    textbook: null,
    places: [
      { id: 'guide', label: 'ECHO' }, { id: 'portal', label: '시간 관문' }, { id: 'start', label: '처음 자리' },
      { id: 'step-1', step: 0 }, { id: 'step-2', step: 1 }, { id: 'step-3', step: 2 }, { id: 'step-4', step: 3 }
    ],
    stepSuffix: ' 장소',
    otherDemo: { label: 'NET ZERO ECO-CITY 예시 수업', href: '../dashboard.html?demo=1' },
    // 연구 지표(학생별 기록·반 전체 지표). 횟수·시간은 점수에 넣지 않는다(루브릭 운영 유의사항)
    recordRoot: ['records'],
    answerOf: (root, key) => { const m = /^(\d-\d)\|(.+)$/.exec(key); return m && root && root[m[1]] ? root[m[1]][m[2]] : undefined; },
    choiceKeys: ['1-0|대상', '1-1|집중 사건', '1-1|잠정 가설', '1-2|판단', '1-3|1차 대멸종', '1-3|2차 대멸종', '1-3|3차 대멸종', '1-3|4차 대멸종', '1-3|5차 대멸종', '2-2|자료 A', '2-2|자료 B', '4-1|설명 상태'],
    transitionKey: null,
    columns: [
      { id: 'time', label: '학습 시간', unit: '분', get: r => Math.round(Object.values((r && r.active) || {}).reduce((a, b) => a + (Number(b) || 0), 0) / 60), title: '화면이 보이고 조작이 있던 시간(선생님이 멈춘 시간 빼고)' },
      { id: 'filled', label: '쓴 칸', get: r => r.filled, title: '글을 쓰거나 고른 탐구 칸 수' },
      { id: 'chars', label: '답안 글자 수', get: r => r.chars, title: '선택해서 완성한 문장과 직접 쓴 답을 함께 세며, 공백은 제외합니다.' },
      { id: 'sketches', label: '스케치', get: r => r.sketches, title: '표본 스케치를 남긴 수' }
    ],
    slideURL: (lesson, page) => 'teacher.html?lesson=' + lesson + '&s=1&k=last&p=' + (page + 1),
    // 체험 화면(?demo=1)의 가짜 학생 기록
    demoRecord(i, lesson, step) {
      const pick = arr => arr[i % arr.length];
      const records = {
        '1-0': { '대상': pick(['과(family)의 수', '종의 수', '과(family)의 수']), '감소 구간': pick(['페름기 말에 400여 과에서 200과 정도로 줄었다.', '세 번째 화살표 부근에서 크게 줄었다.', '']), '감소 구간과 원인': pick(['감소 구간은 총 5구간으로, 감소한 원인은 화산 활동으로 추정된다.', '감소 구간은 총 5구간이고 원인은 아직 모르겠다.', '']) },
        '1-1': { '집중 사건': '페름기 말', '가설 선택 이유': pick(['시베리아 트랩 자료가 같은 시기라서.', '해수 온도 자료가 함께 바뀌어서.', '']) }
      };
      records['1-1']['잠정 가설'] = pick(['화산 활동', '해수 온도 변화', '산소 부족', '화산 활동']);
      records['1-2'] = { '판단': pick(['지지한다', '보류한다', '지지한다', '수정한다']) };
      const done = {}, active = {};
      for (let s = 0; s <= step && s < 4; s++) { if (s < step || i % 2) done['1-' + s] = true; active['1-' + s] = 200 + ((i * 41 + s * 59) % 380); }
      return { schema: 1, chapter: lesson, accepted: { 1: true }, done, records, demo: true,
        research: { v: 1, active, steps: Object.keys(done), filled: 3 + i % 6, chars: 80 + (i * 53) % 360, sketches: i % 3, windows: 0 } };
    },
    ownText(v) { return v == null ? '' : typeof v === 'string' ? v.trim() : typeof v === 'object' ? JSON.stringify(v) : String(v); },
    evidenceCount() { return 0; }
  };
})();

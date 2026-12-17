// 3차시 전력 수지 모형. 시간 탐색은 학생의 제출 기록을 바꾸지 않는다.
window.SolarViz = (() => {
  'use strict';
  let hour=12;
  const periods=[0,8,12,16,20];
  const two=n=>String(n).padStart(2,'0');
  const range=h=>two(h)+'시~'+two(h+1)+'시';
  const number=v=>Number(v.toFixed(2)).toLocaleString('ko-KR',{maximumFractionDigits:2});
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');

  function link(x1,x2,amount,color){
    const d='M'+x1+' 109H'+x2, dir=Math.sign(x2-x1);
    if(amount<.005)return '<path d="'+d+'" stroke="#6c8894" stroke-width="3" stroke-dasharray="5 6"/>';
    const w=5+Math.min(9,amount*.2);
    return `<path d="${d}" fill="none" stroke="white" stroke-width="${w+5}" stroke-linecap="round"/>
      <path d="${d}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>
      <path class="sv-link" d="${d}" stroke="white" stroke-width="2.5" stroke-dasharray="7 21" stroke-linecap="round"/>
      <path transform="translate(${x2} 109) scale(${dir} 1)" d="M-9 -13 L12 0 -9 13 Z" fill="${color}" stroke="white" stroke-width="2.4" stroke-linejoin="round"/>`;
  }

  function illustration(h,gen,net,power){
    const daylight=h>6&&h<18,dusk=h===6||h===18||h===7||h===17;
    const night=!daylight&&!dusk;
    const [top,bottom,hills,ground,wall,side,windows]=night?
      ['#182f55','#6985a1','#405e76','#275456','#aac6c9','#708c96','#ffd87b']:
      dusk?['#f4ac75','#fff1c5','#96a98e','#84ab88','#ffefd5','#b4c0ae','#ffcf7c']:
      ['#94d8ed','#e6f8f4','#96cbbd','#83c5a2','#f9fffb','#bdd9d9','#4f869c'];
    const sunX=51+Math.max(0,Math.min(12,h-6))*16;
    const sunY=53-23*Math.sin((h-6)*Math.PI/12);
    const skyBody=night?`<path fill="#fff3c6" d="M96 16a22 22 0 1 0 23 30A22 22 0 0 1 96 16"/>
        ${repeat(20,i=>`<circle cx="${17+i*137%710}" cy="${9+i*53%60}" r="${i%3===0?1.8:1.1}" fill="#fffbdb"/>`)}`:
      `<g transform="translate(${sunX} ${sunY})">
        <circle r="29" fill="#fff6b1" opacity=".38"/><circle r="17" fill="#ffcc3d" stroke="#fff7c3" stroke-width="3"/>
        ${repeat(10,i=>`<path transform="rotate(${i*36})" d="M0 22v5" stroke="#fffde2" stroke-width="3" stroke-linecap="round"/>`)}
      </g>
      <path fill="white" opacity=".8" d="M469 54q1-13 15-14q12-26 36-8q18-6 23 11q12 0 14 11Z M258 32q4-15 17-10q10-19 25-2q12-1 14 12Z"/>`;
    return `<svg class="sv-sky" viewBox="0 0 750 177" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="sv-bg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>
        <pattern id="sv-pv" patternUnits="userSpaceOnUse" width="20" height="13"><rect width="20" height="13" fill="#24517c" stroke="#a0cddc" stroke-width="1.4"/><path d="M8 0L3 13" stroke="#51789b" stroke-width="2"/></pattern>
      </defs>
      <rect width="750" height="177" fill="url(#sv-bg)"/>${skyBody}
      <path d="M0 101Q89 36 197 103Q260 62 367 123Q478 53 595 111Q695 46 750 89V177H0Z" fill="${hills}"/>
      <path d="M0 133Q135 113 266 136T566 133T750 129V177H0Z" fill="${ground}"/>
      <g fill="#164556" opacity=".21"><ellipse cx="128" cy="157" rx="92" ry="9"/><ellipse cx="374" cy="155" rx="102" ry="11"/><ellipse cx="627" cy="157" rx="71" ry="8"/></g>
      ${[21,265,476,541,709,730].map((x,i)=>`<g transform="translate(${x},${142+i%2*11}) scale(${i%2?.88:.7})"><rect x="-3" y="-25" width="6" height="27" rx="2" fill="#695544"/><ellipse cy="-35" rx="18" ry="25" fill="${night?'#245056':'#38886c'}"/><ellipse cx="-6" cy="-41" rx="10" ry="16" fill="${night?'#30665e':'#61a87a'}"/></g>`).join('')}
      <g stroke="#305367" stroke-linejoin="round">
        <path d="M65 151V95L93 78H190V151Z" fill="${wall}" stroke-width="2"/>
        <path d="M167 151V95L187 75L202 95V151Z" fill="${side}" stroke-width="2"/>
        <path d="M52 100L79 68H186L161 100Z" fill="#3c6969" stroke-width="4"/>
        ${power?`<path d="M51 93L78 61H187L162 93Z" fill="url(#sv-pv)" stroke-width="2"/>
        <path d="M78 61H187M106 61L81 93M146 61L121 93M64 77H174" fill="none" stroke="#effbff" stroke-width="1.5"/>`:''}
        <rect x="83" y="113" width="61" height="26" fill="${windows}" stroke-width="3"/>
        <path d="M103 113V139M123 113V139" stroke-width="2"/>
        <path d="M169 99L186 67L208 99" fill="none" stroke-width="5"/>
        <path d="M316 151V56H410L434 69V151Z" fill="${side}" stroke-width="2"/>
        <path d="M317 151V57H409V151Z" fill="${wall}" stroke-width="2"/>
        <path d="M305 55H416L440 66V73H413V63H305Z" fill="#275964" stroke-width="2"/>
        <rect x="367" y="41" width="35" height="13" rx="2" fill="${side}" stroke-width="2"/>
        ${repeat(12,i=>`<rect x="${327+19*(i%4)}" y="${72+19*Math.floor(i/4)}" width="13" height="12" rx="1.6" stroke-width="1.5" fill="${night&&i%4===1?'#436584':windows}"/>`)}
        <path d="M346 151V131H379V151M363 131V151" fill="#428394" stroke-width="3"/>
        <path d="M341 130H384" stroke="#218677" stroke-width="5"/>
      </g>
      <g fill="none" stroke="${night?'#c4d6e0':'#39576b'}" stroke-width="3.6" stroke-linejoin="round">
        <path d="M590 153L626 23L662 153M598 126H654L607 87H644L598 126L662 153M590 153L654 126M608 87L634 53H617L644 87"/>
        <path d="M575 87H677L638 69H614ZM588 53H664L631 38H621Z"/>
        <path d="M577 87V97M676 87V97M590 53V63M663 53V63"/>
        <path d="M663 63Q703 83 750 52M676 97Q711 116 750 85" stroke-width="2"/>
      </g>
      ${link(207,297,gen,'#08705b')}
      ${net<0?link(572,453,-net,'#1c508b'):link(446,566,net,'#08705b')}
    </svg>`;
  }
  function snapshot(E,power,h){
    const load=E.cons[h], solar=Math.max(0,E.gen[h]), net=solar-load;
    const balanced=Math.abs(net)<.005;
    const title=balanced?'전력망과 교환 없음':net<0?'전력망에서 받음':'전력망으로 보냄';
    const item=(label,v,cls='')=>`<span class="${cls}">${label}<b>${number(v)} <small>kWh</small></b></span>`;
    return illustration(h,solar,net,power)+`<div class="sv-measures">
      ${item('태양광 발전',solar)}
      ${item('건물 소비',load)}
      ${item(title,Math.abs(net),net<0?'sv-grid':'sv-sold')}
    </div>`;
  }

  function render(E,power){
    // 매번 새로 그려지는 건물 그래프에서 바로 계산한 값을 쓴다.
    const sample=JSON.stringify([E.cons,E.gen,power]);
    const balance=(E.bal>0?'+':'')+number(E.bal);
    return `<section class="sv-model" aria-label="시간별 전력 흐름" data-sv='${sample}'>
      <div class="sv-tools">
        <label>시간 탐색 <output>${range(hour)}</output></label>
        <input type="range" aria-label="살펴볼 시간대" aria-valuetext="${range(hour)}" data-sv-time min="0" max="23" step="1" value="${hour}">
        <div class="sv-presets">${periods.map(h=>`<button type="button" data-sv-hour="${h}" aria-pressed="${hour===h}">${two(h)}시</button>`).join('')}</div>
      </div>
      <div class="sv-scene" aria-live="polite" aria-atomic="true">${snapshot(E,power,hour)}</div>
      <div class="sv-caption"><strong>하루 수지 ${balance} kWh</strong>
        <span>발전 ${number(E.tg)} kWh − 소비 ${number(E.tc)} kWh · 전력망에서 받은 양 ${number(E.night)} kWh</span>
      </div>
      <div class="sv-assume">실측 소비량과 ${power} kW 태양광 모형을 비교해요. 남는 전기는 저장하지 않고 전력망으로 보낸다고 가정해요.</div>
    </section>`;
  }

  function seek(control,time){
    const panel=control.closest('.sv-model');
    const [cons,gen,power]=JSON.parse(panel.dataset.sv);
    hour=Number(time);
    const slider=panel.querySelector('[data-sv-time]');
    slider.value=hour;
    slider.setAttribute('aria-valuetext',range(hour));
    panel.querySelector('output').textContent=range(hour);
    panel.querySelectorAll('[data-sv-hour]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.svHour===hour));
    panel.querySelector('.sv-scene').innerHTML=snapshot({cons,gen},power,hour);
  }
  document.addEventListener('input',e=>{if(e.target.matches('[data-sv-time]'))seek(e.target,e.target.value)});
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-sv-hour]');
    if(b)seek(b,b.dataset.svHour);
  });
  return {render};
})();

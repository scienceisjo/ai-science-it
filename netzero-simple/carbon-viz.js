// 탐색은 내 화면에서만 이뤄진다. 답안은 기존 비교 연도와 직접 선택한 문장으로만 저장한다.
const CarbonViz = (() => {
  const number = n => n.toLocaleString('ko-KR', {minimumFractionDigits:1, maximumFractionDigits:1});
  const direction = window.matchMedia('(prefers-reduced-motion:reduce)');
  let mixView = 'share';
  function trace(points, X, Y, bottom) {
    const coords = points.map(([x,y]) => X(x).toFixed(2)+','+Y(y).toFixed(2));
    return `<g class="trace-point" data-coords="${coords.join(' ')}" aria-hidden="true" transform="translate(${coords.at(-1)})">
        <line stroke="#17654e" stroke-dasharray="3 3" y2="0" data-bottom="${bottom}"/>
        <circle r="10" fill="#038d68" fill-opacity=".20"/>
        <circle r="5.3" fill="#087052" stroke="#fff" stroke-width="2"/>
      </g>`;
  }

  function explore(html, region, points) {
    const [first] = points[0], [last, value] = points.at(-1);
    return `<carbon-history class="chart" data-region="${region}">
      <div class="trace-header">
        <span class="trace-heading">${CN[region]} 연간 CO₂ 배출량</span>
        <div class="trace-read"><b>${last}년</b><strong>${number(value)}</strong> 백만 tCO₂</div>
      </div>
      ${html}
      <div class="trace-controls">
        <button class="trace-play" type="button">▶ 재생</button>
        <input type="range" step="1" min="${first}" max="${last}" value="${last}" aria-label="배출량을 살펴볼 연도"/>
        <span class="trace-actions">
          <button type="button" data-pin="1">①로 선택</button>
          <button type="button" data-pin="2">②로 선택</button>
        </span>
      </div>
      <p class="trace-tip">그래프나 막대에서 연도를 짚어 보세요. ①과 ②를 누르면 비교할 해가 바뀌어요.</p>
    </carbon-history>`;
  }

  class HistoryPlot extends HTMLElement {
    connectedCallback() {
      this.events = new AbortController();
      const when = (el,type,fn) => el.addEventListener(type,fn,{signal:this.events.signal});
      this.play = this.querySelector('.trace-play');
      this.slider = this.querySelector('input');
      this.points = D[this.dataset.region].co2;
      this.views = Array.from(this.querySelectorAll('.trace-point'), point => {
        const coords = point.dataset.coords.split(' ').map(v=>v.split(',').map(Number));
        const svg = point.ownerSVGElement;
        function follow(e) {
          const pt = new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
          return Math.round((pt.x-coords[0][0]) / (coords.at(-1)[0]-coords[0][0]) * (coords.length-1));
        }
        when(svg,'pointerdown',e=>{
          if (!e.isPrimary || e.button !== 0) return;
          this.stop();
          svg.setPointerCapture(e.pointerId);
          this.seek(follow(e));
        });
        when(svg,'pointermove',e=>{
          if (svg.hasPointerCapture(e.pointerId)) this.seek(follow(e));
        });
        return {point,coords};
      });
      when(this.slider,'input',()=>{this.stop();this.seek(+this.slider.value - +this.slider.min)});
      when(this.play,'click',()=>{
        if (this.timer) return this.stop();
        if(this.index===this.points.length-1)this.seek(0);
        this.play.textContent='Ⅱ 정지';
        this.timer=setInterval(()=>{
          this.seek(this.index+1);
          if(this.index===this.points.length-1)this.stop();
        },175);
      });
      when(document,'visibilitychange',()=>{if(document.hidden)this.stop()});
      when(direction,'change',()=>this.stop());
      when(this,'click',e=>{
        const pin=e.target.closest('[data-pin]')?.dataset.pin;
        if(!pin)return;
        this.stop();
        const select=this.closest('.step').querySelector('select[data-sel="l1.y'+pin+'"]');
        select.value = this.slider.value;
        select.dispatchEvent(new Event('change',{bubbles:true}));
        const next=document.querySelector('carbon-history');
        if(next){next.seek(this.index);next.slider.focus({preventScroll:true})}
      });
      this.seek(this.points.length-1);
    }
    disconnectedCallback(){this.stop();this.events?.abort()}
    stop(){clearInterval(this.timer);this.timer=0;if(this.play)this.play.textContent='▶ 재생'}
    seek(i) {
      this.index=Math.max(0,Math.min(i,this.points.length-1));
      const [y,v]=this.points[this.index], value=number(v);
      this.slider.value=y;
      this.slider.setAttribute('aria-valuetext',y+'년 '+value+' 백만 tCO₂');
      this.querySelector('.trace-read b').textContent=y+'년';
      this.querySelector('.trace-read strong').textContent=value;
      this.querySelectorAll('[data-pin]').forEach(b=>{
        b.disabled = +S.l1.y1===y || +S.l1.y2===y;
        b.setAttribute('aria-label',y+'년을 비교 연도 '+b.dataset.pin+'로 선택');
      });
      for(const {point,coords} of this.views) {
        const [x,yPos]=coords[this.index],line=point.querySelector('line');
        point.setAttribute('transform','translate('+x+' '+yPos+')');
        line.setAttribute('y2',line.dataset.bottom-yPos);
      }
    }
  }
  customElements.define('carbon-history', HistoryPlot);

  function compare(html, region, year) {
    // 세계 2021년은 원본 소수 한 자리 자료의 합이 100.1%다. 막대는 행 합계 기준,
    // 비교 수치와 저장하는 답에는 원본 값을 그대로 둔다.
    const names = {world:'세계',korea:'한국'};
    const rows = [region,region==='world'?'korea':'world'].flatMap(k=>[1990,year].map(y=>({
      label:names[k]+' '+y, values:mix(k,y).slice(1).reverse()
    })));
    const facts=rows.map(r=>r.label+'년 저탄소 '+number(r.values[0])+'%, 화석연료 '+number(r.values[1])+'%').join('. ');
    const data = {kicker:'',title:'세계와 대한민국의 1차에너지 구성',note:'',segments:['저탄소','화석연료'],focus:'저탄소',rows,sort:false,
      tokens:{'--bg':'#ffffff','--ink':'#113c35','--muted':'#b5c5c9','--accent':'#087654'}};
    const src = './viz/stacked-bar-100/index.html?embed=1&bare=1&static=1#data='+encodeURIComponent(JSON.stringify(data));
    return `<div class="chart mix-chart">
      <div class="mix-head"><span>전체 1차에너지 중 비율 (%)</span>
        <div role="group" aria-label="그래프 선택" class="seg">
          <button type="button" data-mix="share" aria-pressed="${mixView==='share'}">세계와 한국 비교</button>
          <button type="button" data-mix="history" aria-pressed="${mixView==='history'}">${names[region]} 연도별 변화</button>
        </div>
      </div>
      <div data-plot="share" ${mixView==='share'?'':'hidden'}>
        <iframe sandbox="allow-scripts" tabindex="-1" aria-hidden="true" title="세계와 한국의 에너지 구성 비교" src="${src}"></iframe>
        <div class="mix-compact" aria-hidden="true">
          <div class="mix-key"><b>저탄소 에너지</b><span>화석연료</span></div>
          ${rows.map(({label,values:[low,fossil]})=>`
            <div class="mix-line"><b>${label}</b><strong>${number(low)}%</strong><span>${number(fossil)}%</span></div>
            <div class="mix-track"><i style="width:${100*low/(low+fossil)}%"></i></div>`).join('')}
        </div>
        <span class="mix-description">${facts}</span>
        <p class="trace-tip">한 줄이 그해의 전체 에너지예요. <span class="mix-round">막대 속 수치는 정수로 반올림했어요.</span><span class="mix-exact">아래에서 ${CN[region]}의 두 해를 비교해 보세요.</span>${rows.some(r=>Math.abs(r.values[0]+r.values[1]-100)>.001)?' 2021년 세계 자료는 반올림 때문에 합이 100.1%여서 막대 길이를 합계에 맞췄어요.':''}</p>
      </div>
      <div data-plot="history" ${mixView==='history'?'':'hidden'}>${html}</div>
    </div>`;
  }
  document.addEventListener('click',e=>{
    const target=e.target.closest('button[data-mix]');
    if(!target)return;
    mixView=target.dataset.mix;
    const box=target.closest('.mix-chart');
    box.querySelectorAll('[data-plot]').forEach(t=>t.hidden=t.dataset.plot!==mixView);
    box.querySelectorAll('[data-mix]').forEach(t=>t.setAttribute('aria-pressed',t===target));
  });
  return {trace,explore,compare};
})();

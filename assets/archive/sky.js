// NET ZERO ECO-CITY · 지구 탄소 기록관 야외 풍경 (Three.js r128)
(() => {
  'use strict';
  const worlds = new WeakMap();
  const noop = {update() {}};
  const TAU = Math.PI * 2;

  // The red and green channels describe cloud cover and shading. Blue stores
  // fixed stars, so two lookups suffice even while clouds pass in front of them.
  function makeSkyTexture(T) {
    const canvas = document.createElement('canvas');
    const width = canvas.width = 2048;
    const height = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    let seed = 19135;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 34; i++) {
      const x = random() * width;
      const y = 21 + Math.pow(random(), 1.65) * 282;
      const size = (11 + random() * 27) * (y < 45 ? .62 : 1);
      const puffs = [];
      for (let j = 0; j < 9; j++) {
        const f = (j - 4) / 4;
        const r = size * (.38 + random() * .36 + .46 * (1 - Math.abs(f)));
        puffs.push([size * 2.25 * f, r * (.4 + random() * .39), r]);
      }
      const shade = ctx.createLinearGradient(0, y - 5, 0, y + size * 1.55);
      shade.addColorStop(0, '#bd2f00');
      shade.addColorStop(.47, '#efbf00');
      shade.addColorStop(1, '#ffff00');
      ctx.fillStyle = shade;
      for (const center of [x, x - width, x + width]) {
        if (center < -150 || center > width + 150) continue;
        ctx.beginPath();
        ctx.ellipse(center, y, size * 2.62, size * .29, 0, 0, TAU);
        for (const [dx, dy, r] of puffs) {
          ctx.moveTo(center + dx + r, y + dy);
          ctx.ellipse(center + dx, y + dy, r, r * .78, 0, 0, TAU);
        }
        ctx.fill();
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 1260; i++) {
      const x = random() * width;
      const y = 8 + random() * 482;
      const radius = .46 + Math.pow(random(), 3) * 1.1;
      ctx.fillStyle = 'rgba(0,0,255,' + (.57 + random() * .43) + ')';
      ctx.beginPath(); ctx.arc(x, y, radius, 0, TAU); ctx.fill();
      if (radius > 1.41) {
        ctx.fillStyle = '#0000ff50';
        ctx.fillRect(x - 3, y - .5, 6, 1);
        ctx.fillRect(x - .5, y - 3, 1, 6);
      }
    }
    const atlas = new T.CanvasTexture(canvas);
    atlas.wrapS = T.RepeatWrapping;
    return atlas;
  }

  function makeSky(T, uniforms) {
    const atlas = makeSkyTexture(T);
    const material = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, toneMapped: false,
      uniforms: {...uniforms, skyAtlas: {value: atlas}},
      vertexShader: `
        varying vec3 direction;
        void main() {
          direction = position;
          vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
          gl_Position = clip.xyww;
        }`,
      fragmentShader: `
        varying vec3 direction;
        uniform sampler2D skyAtlas;
        uniform vec3 skyHorizon, lightAxis;
        uniform float dark, dusk, cloudPhase, breeze;
        void main() {
          vec3 ray = normalize(direction);
          float h = max(ray.y, 0.0);
          float height = smoothstep(-.045, .67, h);
          vec3 zenith = mix(vec3(.22,.62,.95), vec3(.34,.38,.68), dusk);
          zenith = mix(zenith, vec3(.035,.066,.18), dark);
          vec3 sky = mix(skyHorizon, zenith, pow(height,.38));
          float azimuth = atan(ray.x, -ray.z) * .15915494 + .5;
          float v = 1.0 - h;
          vec2 cloud = texture2D(skyAtlas, vec2(azimuth-cloudPhase, v)).rg;
          float stars = texture2D(skyAtlas, vec2(azimuth,v)).b;
          float sparkle = .82 + .18*sin(breeze*1.54 + ray.x*178.0 + ray.z*234.0);
          sky += stars * smoothstep(.26,.92,dark) * smoothstep(.02,.14,h)
                 * sparkle * vec3(.94,.98,1.0);
          float separation = length(ray - lightAxis);
          vec3 disk = mix(vec3(1.0,.99,.79), vec3(1.0,.71,.42), dusk);
          disk = mix(disk, vec3(.95,.98,1.0), dark);
          float radius = mix(.045,.036,dark);
          float glow = exp(-separation * 9.0) * mix(.64,.35,dark);
          sky += glow * disk;
          float circle = 1.0-smoothstep(radius-.0016,radius+.0016,separation);
          vec3 moonMark = normalize(lightAxis + vec3(.01,.009,.005));
          disk -= vec3(.10,.07,.045) * dark *
                  (1.0-smoothstep(.008,.011,length(ray-moonMark)));
          sky = mix(sky,disk,circle);
          vec3 shade = mix(vec3(.82,.91,.98),vec3(.99,.63,.50),dusk);
          vec3 cloudColor = mix(shade,vec3(1.0,.995,.975),cloud.g);
          cloudColor = mix(cloudColor,vec3(.14,.22,.36)+cloud.g*.10,dark);
          float opacity = cloud.r * (.93-.50*dark) * smoothstep(.012,.082,h);
          gl_FragColor = vec4(mix(sky,cloudColor,opacity),1.);
        }`
    });
    material.addEventListener('dispose', () => atlas.dispose());
    const sky = new T.Mesh(new T.BoxGeometry(2, 2, 2), material);
    sky.name = '기록관 하늘';
    sky.frustumCulled = false;
    sky.renderOrder = 999;
    return sky;
  }

  // Retain the original standard material, instancing, bump map, lights, shadows
  // and fog. The water and the photovoltaic glass need no extra draw calls.
  function addReflection(material, uniforms, surface) {
    if (!material || !material.isMeshStandardMaterial) return;
    const prepare = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + ':archive-reflection:' + surface;
    material.onBeforeCompile = function(shader, renderer) {
      prepare.call(this, shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = 'varying vec3 archivePoint;\n' + shader.vertexShader.replace(
        '#include <worldpos_vertex>', `
          #include <worldpos_vertex>
          vec4 archiveVertex = vec4(transformed,1.0);
          #ifdef USE_INSTANCING
            archiveVertex = instanceMatrix * archiveVertex;
          #endif
          archivePoint = (modelMatrix * archiveVertex).xyz;`);
      const reflection = surface === 'river' ? `
          vec2 p = archivePoint.xz;
          vec3 eye = normalize(cameraPosition-archivePoint);
          float ridge = sin(p.y*24.0 + p.x*1.8 + waterPhase*1.6)
                      + .60*sin(p.y*48.0 - p.x*3.2 - waterPhase*1.95)
                      + .42*sin(p.y*17.0 + p.x*6.9 + waterPhase*1.37);
          float strip = smoothstep(1.05,1.95,ridge);
          float alignment = max(0.,dot(vec3(-eye.x,eye.y,-eye.z),lightAxis));
          float shimmer = pow(alignment, 8.0)*(.21+strip*1.85) + strip*.23;
          vec3 sparkle = mix(vec3(1.,.92,.64), vec3(1.,.49,.19), dusk);
          sparkle = mix(sparkle,vec3(.43,.68,1.),dark);
          gl_FragColor.rgb += sparkle * shimmer * (.82-.34*dark);
        ` : `
          vec3 eye = normalize(cameraPosition-archivePoint);
          vec3 front = inverseTransformDirection(normal,viewMatrix);
          float spec = max(0.0,dot(eye, reflect(-lightAxis,front)));
          float incidence = max(0.0,dot(front,lightAxis));
          float light = directSun * incidence;
          gl_FragColor.rgb += light * (vec3(.016,.046,.079)
                                + vec3(.69,.88,1.)*pow(spec,34.));
        `;
      shader.fragmentShader = `
        varying vec3 archivePoint;
        uniform vec3 lightAxis;
        uniform float directSun, dark, dusk, waterPhase;
      ` + shader.fragmentShader.replace('#include <tonemapping_fragment>',
        reflection + '\n#include <tonemapping_fragment>');
    };
    material.needsUpdate = true;
  }

  // Three low-poly gulls share geometry and a single draw call. Wing tips fold
  // relative to each wing root; the flock follows the meander above the river.
  function makeGulls(T, uniforms) {
    const vertices = [], colors = [], wings = [];
    function vertex(x,y,z,span,phase,shade) {
      vertices.push(x,y,z);
      colors.push(shade,shade*1.015,shade*1.02);
      wings.push(span,phase);
    }
    for (const [x,y,z,phase] of [[0,0,0,0],[-1.25,.26,.92,2.2],[-1.69,-.16,-1.12,4.4]]) {
      for (const sign of [-1,1]) {
        const tip = (dx,dy,dz,shade) => vertex(x+dx,y+dy,z+sign*dz,dz,phase,shade);
        tip(.35,0,0,.96); tip(-.34,.04,0,.79); tip(.01,.082,.076,.86);
        tip(.35,0,0,.95); tip(-.34,.04,0,.82); tip(.01,-.06,.076,.88);
        tip(.14,.01,0,.96); tip(-.12,.01,0,.81); tip(.05,.11,.31,.95);
        tip(-.12,.01,0,.85); tip(-.14,.09,.31,.77); tip(.05,.11,.31,.94);
        tip(.05,.11,.31,.93); tip(-.14,.09,.31,.77); tip(-.14,.035,.57,.63);
        tip(-.14,.035,.57,.35); tip(-.20,.052,.48,.28); tip(-.25,-.035,.71,.14);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('shade',new T.Float32BufferAttribute(colors,3));
    geometry.setAttribute('wing',new T.Float32BufferAttribute(wings,2));
    const material = new T.ShaderMaterial({
      side: T.DoubleSide, toneMapped: false, uniforms,
      vertexShader: `
        attribute vec2 wing;
        attribute vec3 shade;
        uniform float breeze;
        varying vec3 tint;
        void main() {
          vec3 p = position;
          float beat = breeze*6.9 + wing.y;
          float fold = (.46+.34*sin(breeze*1.35+wing.y)) * sin(beat-.9*wing.x);
          p.y += wing.x*fold + .05*sin(beat*.5);
          tint = shade;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
        }`,
      fragmentShader: `
        varying vec3 tint;
        uniform float dusk;
        void main() { gl_FragColor=vec4(tint*vec3(1.,1.-.17*dusk,1.-.32*dusk),1.); }`
    });
    const flock = new T.Mesh(geometry,material);
    flock.name = '물길을 따라 나는 갈매기';
    return flock;
  }

  // 가로등 빛 번짐과 창문은 각각 한 번에 그린다. 창틀은 유리보다 앞에 남겨 둔다.
  function eveningLights(T, city, uniforms) {
    const windows=[], bulbs=[];
    city.updateMatrixWorld(true);
    const inverse=new T.Matrix4().copy(city.matrixWorld).invert();
    const local=new T.Matrix4();
    const center=new T.Vector3();
    city.traverse(object=>{
      const pane=object.userData.archivePane;
      if(pane && (windows.length<4 || Math.sin(object.position.x*5+object.position.y*3)>-.35)){
        local.multiplyMatrices(inverse,object.matrixWorld);
        const plane=new T.Matrix4().makeScale(pane.w-.04,pane.h-.04,1);
        plane.setPosition(0,0,.199);
        windows.push(plane.premultiply(local));
      }
      if(object.userData.nightGlow){
        center.setFromMatrixPosition(object.matrixWorld).applyMatrix4(inverse);
        bulbs.push(center.clone());
      }
    });
    const panes=new T.InstancedMesh(new T.PlaneGeometry(1,1),
      new T.MeshBasicMaterial({color:0xffcf79,transparent:true,depthWrite:false,toneMapped:false}),windows.length);
    windows.forEach((matrix,i)=>panes.setMatrixAt(i,matrix));
    const haze=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
      uniforms:{dark:uniforms.dark},transparent:true,depthWrite:false,
      blending:T.AdditiveBlending,toneMapped:false,
      vertexShader:`
        varying vec2 coord;
        void main(){
          vec4 center=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
          center.xy+=position.xy*2.45;
          center.z+=.23;
          coord=uv*2.-1.;
          gl_Position=projectionMatrix*center;
        }`,
      fragmentShader:`
        uniform float dark;
        varying vec2 coord;
        void main(){
          float r2=dot(coord,coord);
          float a=(.52*exp(-6.*r2)+.21*exp(-47.*r2))*dark;
          gl_FragColor=vec4(1.,.72,.29,a);
        }`
    }),bulbs.length);
    bulbs.forEach((v,i)=>haze.setMatrixAt(i,new T.Matrix4().setPosition(v)));
    for(const mesh of [panes,haze]){
      mesh.raycast=()=>{};
      mesh.frustumCulled=false;
      mesh.userData.cameraPass=true;
      city.add(mesh);
    }
    return night=>{
      haze.visible=panes.visible=night>.015;
      panes.material.opacity=night*.88;
    };
  }

  window.createArchiveSky = function(THREE, city) {
    if (!city?.userData.archiveVillage) return noop;
    if (worlds.has(city)) return worlds.get(city);
    const T = THREE;
    const uniforms = {
      skyHorizon:{value:new T.Color('#c8e2df')},
      lightAxis:{value:new T.Vector3(-.5,.7,.5).normalize()},
      cloudPhase:{value:0}, waterPhase:{value:0}, breeze:{value:0},
      directSun:{value:1}, dark:{value:0}, dusk:{value:0}
    };
    const rotors = [];
    const waterTexture = city.userData.riverFlow?.texture;
    city.traverse(object => {
      if (object.userData.windRotor) rotors.push(object);
      if (!object.isMesh) return;
      if (waterTexture && object.material?.bumpMap === waterTexture) {
        addReflection(object.material, uniforms, 'river');
      } else if (object.isInstancedMesh) {
        const row = object.parent;
        const farm = row?.userData.pvRow && object === row.children[1];
        const carport = row?.parent?.userData.streetDetail === 'solar-carport';
        if (farm || carport) addReflection(object.material, uniforms, 'solar');
      }
    });
    const lights=eveningLights(T,city,uniforms);
    const sky = makeSky(T,uniforms);
    const gulls = makeGulls(T,uniforms);
    for (const mesh of [sky,gulls]) {
      mesh.userData.cameraPass = true;
      mesh.raycast = () => {};
      city.add(mesh);
    }
    let flight = -.47;
    function update({dt=0,hour=9,night=0,sunlight=1,wind=.5,reducedMotion=false,water=true}) {
      if (!city.visible) return;
      const step = reducedMotion ? 0 : T.MathUtils.clamp(dt,0,.125);
      const speed = T.MathUtils.clamp(wind,0,1);
      const phase = (hour-6) * Math.PI / 12;
      const dark = T.MathUtils.clamp(night,0,1);
      uniforms.dark.value = dark;
      lights(dark);
      uniforms.directSun.value = sunlight * (1-dark);
      uniforms.dusk.value = 1-T.MathUtils.smoothstep(Math.abs(Math.sin(phase)),.02,.5);
      if (city.parent?.background?.isColor) uniforms.skyHorizon.value.copy(city.parent.background);
      uniforms.lightAxis.value.set(-Math.cos(phase),.14+.91*Math.abs(Math.sin(phase)),.57).normalize();
      uniforms.breeze.value += step;
      uniforms.cloudPhase.value = (uniforms.cloudPhase.value+step*(.0008+speed*.0038))%1;
      if (water) uniforms.waterPhase.value += step;
      const gust = .94 + .06*Math.sin(uniforms.breeze.value*.93+phase*2);
      for (const rotor of rotors) rotor.rotation.z = (rotor.rotation.z+step*speed*1.46*gust)%TAU;
      gulls.visible = dark < .48;
      if (gulls.visible) {
        flight += step*(.117+.034*speed);
        const x = 25*Math.sin(flight);
        const z = 3.4+1.8*Math.sin((x+6)/8.5)+2.25*Math.cos(flight);
        const dx = 25*Math.cos(flight);
        const dz = 1.8/8.5*Math.cos((x+6)/8.5)*dx-2.25*Math.sin(flight);
        gulls.position.set(x,5.6+.73*Math.sin(flight*2.4),z);
        gulls.rotation.y = -Math.atan2(dz,dx);
      }
    }
    const handle = {update};
    worlds.set(city,handle);
    return handle;
  };
})();

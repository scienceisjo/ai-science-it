(function () {
  'use strict';

  window.createInquiryTree = function createInquiryTree(THREE, parent, options = {}) {
    const T = THREE;
    const root = new T.Group();
    root.name = 'Inquiry tree';
    parent.add(root);
    const { PI, sin, cos, min, max, sqrt } = Math;
    const tau = 2 * PI;
    const soil = 0.315;
    const up = new T.Vector3(0, 1, 0);
    let seed = 17191;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const clamp = x => min(1, max(0, x));
    const ease = x => x * x * (3 - 2 * x);
    const aim = (x, y, z) => new T.Quaternion().setFromUnitVectors(
      up, new T.Vector3(x, y, z).normalize()
    );
    const gold = 0xedb854, porcelain = 0xfff3d7, jade = 0x287f69;
    const mint = 0x7ece85, deep = 0x185946;
    const petals = [0xfff4ca, 0xffbb4a, 0xff9574, 0xfff5e5];
    const stone = new T.CylinderGeometry(1, 1, 1, 40);
    const disc = new T.CylinderGeometry(1, 1, 1, 20);
    const sphere = new T.SphereGeometry(1, 9, 6);
    const bud = new T.SphereGeometry(1, 6, 4);
    const crown = new T.SphereGeometry(1, 12, 8);
    const twig = new T.CylinderGeometry(0.66, 1, 1, 8);
    const blade = new T.SphereGeometry(1, 7, 4);
    // A broad base, a pointed tip and a shallow crease along the leaf.
    const leaves = blade.attributes.position;
    for (let i = 0; i < leaves.count; i++) {
      const y = leaves.getY(i);
      const x = leaves.getX(i) * (1 - 0.36 * y);
      leaves.setXYZ(i, x, y, leaves.getZ(i) * 0.18 + y*y*0.25 - 0.16*Math.abs(x));
    }
    blade.computeVertexNormals();

    // All five-petalled flowers share this gently cupped surface.
    const flower = new T.BufferGeometry();
    const flowerXYZ = [0, 0.18, 0], flowerIndex = [];
    for (let i = 0; i < 20; i++) {
      const a = tau * i / 20;
      const r = 0.76 + 0.24 * cos(5 * a);
      flowerXYZ.push(r*sin(a), 0.10+0.21*r, r*cos(a));
      flowerIndex.push(0, 1+i, 1+(i+1)%20);
    }
    flower.setAttribute('position', new T.Float32BufferAttribute(flowerXYZ, 3));
    flower.setIndex(flowerIndex);
    flower.computeVertexNormals();

    const vertex = new T.Vector3(), normal = new T.Vector3();
    const palette = new Map();
    function tint(hex) {
      if (!palette.has(hex)) palette.set(hex, new T.Color(hex).convertSRGBToLinear());
      return palette.get(hex);
    }
    // The renderer sees one fixed garden, one plant and one set of lamps.
    // Only the plant's positions and the lamp colours change during growth.
    function batch(animated = false) {
      const frames = Array.from({length: animated ? 6 : 1}, () => []);
      const indices = [], colors = [], normals = [], glowUV = [];
      function put(shape, color, x, y, z, sx, sy, sz, rotation, transforms) {
        const offset = colors.length / 3;
        const {position, normal: norm} = shape.attributes;
        const rgb = tint(color);
        const warm = shape === flower && (color === petals[0] || color === petals[3]);
        for (let i = 0; i < position.count; i++) {
          vertex.set(position.getX(i)*sx, position.getY(i)*sy, position.getZ(i)*sz);
          normal.set(norm.getX(i)/sx, norm.getY(i)/sy, norm.getZ(i)/sz).normalize();
          if (rotation) {
            vertex.applyQuaternion(rotation);
            normal.applyQuaternion(rotation);
          }
          normals.push(normal.x, normal.y, normal.z);
          // A subtle bounce from the ground keeps the lower foliage dark.
          const shade = 0.86 + 0.14 * normal.y;
          colors.push(rgb.r*shade, rgb.g*shade, rgb.b*shade);
          glowUV.push(warm ? 0.75 : 0.25, 0.5);
          if (!animated) frames[0].push(x+vertex.x, y+vertex.y, z+vertex.z);
          else for (let s = 0; s < 6; s++) {
            const pose = transforms[s];
            frames[s].push(pose.x+pose.k*vertex.x, pose.y+pose.k*vertex.y, pose.z+pose.k*vertex.z);
          }
        }
        for (const i of shape.index.array) indices.push(offset+i);
      }
      function finish(material, name) {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(frames[0], 3));
        g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
        if (material.emissiveMap) g.setAttribute('uv', new T.Float32BufferAttribute(glowUV, 2));
        g.setIndex(indices);
        const model = new T.Mesh(g, material);
        model.name = name;
        model.receiveShadow = !material.isMeshBasicMaterial;
        root.add(model);
        return model;
      }
      return {put, finish, frames, colors};
    }

    const bed = batch(), lights = batch();
    const lampRanges = [];
    const layers = [
      [1.30, 0.085, 0.17, deep], [1.362, 0.110, 0.085, jade],
      [1.384, 0.159, 0.024, gold], [1.40, 0.188, 0.047, porcelain],
      [1.356, 0.214, 0.012, 0x88bfa8], [1.314, 0.222, 0.014, 0x4d9960],
      [0.728, 0.241, 0.045, jade], [0.700, 0.272, 0.019, gold],
      [0.665, 0.287, 0.037, 0x945e3b], [0.604, 0.309, 0.012, 0x704831]
    ];
    for (const [r, y, h, color] of layers) bed.put(stone, color, 0, y, 0, r, h, r);
    for (let i = 0; i < 5; i++) {
      const a = (i-2)*0.493, x = sin(a)*1.083, z = cos(a)*1.083;
      for (const [r,y,h,color] of [[0.218,0.250,0.048,deep],[0.209,0.283,0.034,gold],
        [0.182,0.303,0.016,porcelain],[0.161,0.319,0.019,jade]]) {
        bed.put(disc,color,x,y,z,r,h,r);
      }
      const start = lights.colors.length;
      lights.put(sphere,0xffffff,x,0.326,z,0.147,0.054,0.147);
      lights.put(disc,0xffffff,x,0.267,z,0.221,0.023,0.221);
      lampRanges.push([start,lights.colors.length]);
      for (const side of [-1,1]) {
        bed.put(blade,deep,x+0.035*side,0.388,z,0.032,0.073,0.034,aim(side,0.17,-1));
      }
    }
    for (let i=0; i<43; i++) {
      const a = 1.23 + i*3.82/42, r = 0.795+0.419*random();
      const x=sin(a)*r, z=cos(a)*r;
      const w=0.092+random()*0.073;
      bed.put(bud,[0x3e9859,0x66b951,0x97cb60,0x308866][i%4],
        x,0.238,z,w,0.065+w*0.51,w);
      if(i%3!==1) {
        const y=0.373+0.064*random(), radius=0.063+random()*0.032;
        const direction=aim(0.4*sin(4*a),1,0.50+0.35*cos(3*a));
        bed.put(twig,deep,x,(0.268+y)/2,z,0.009,y-0.268+0.034,0.009);
        bed.put(flower,petals[i%4],x,y,z,radius,radius,radius,direction);
        bed.put(bud,0xffba38,x,y+radius*0.26,z+radius*0.16,
          radius*0.30,radius*0.31,radius*0.30);
      }
    }
    for (let i=0; i<24; i++) {
      const a=tau*i/24, r=0.515+random()*0.067;
      bed.put(bud,i%3===0?0xb4d676:0x69953d,sin(a)*r,0.315,cos(a)*r,
        0.081,0.038+0.04*random(),0.073);
    }
    // Select only the ivory petals with the two texels of an emissive mask.
    // Both meshes remain single draws and the app can dispose the texture.
    const warmMask=new T.DataTexture(new Uint8Array([0,0,0,255,255,255,255,255]),2,1,T.RGBAFormat);
    warmMask.needsUpdate=true;
    const gardenMaterial=new T.MeshLambertMaterial({
      vertexColors:true,emissive:new T.Color(0xffb85a).convertSRGBToLinear(),
      emissiveMap:warmMask,emissiveIntensity:0
    });
    bed.finish(gardenMaterial, 'Mint garden');
    const lamps=lights.finish(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}), 'Five milestones');
    const lampColors=lamps.geometry.attributes.color;
    const dormant=tint(0x7ba99a), lit=tint(0xffdb58);
    const plant=batch(true);
    const growth = [0,0.197,0.352,0.533,0.773,1];
    const early = [0,0.64,0.85,0.75,0.24,0];
    const foliage = [0,0,0,0.275,0.690,1];
    const blossom = [0,0,0,0,0,1];
    // Every piece has six poses, with separate growth for its location and
    // its radius. All poses share the same indices, normals and colours.
    function piece(shape,color,x,y,z,sx,sy,sz,rotation,scales=growth,anchor,offset=growth) {
      const center=anchor || [x,y,z];
      const poses=scales.map((k,s)=>({
        x:center[0]*offset[s]+(x-center[0])*k,
        y:center[1]*offset[s]+(y-center[1])*k,
        z:center[2]*offset[s]+(z-center[2])*k, k
      }));
      plant.put(shape,color,x,y,z,sx,sy,sz,rotation,poses);
    }
    const seedScale=[1,0.65,0.35,0.10,0,0];
    piece(sphere,0xcb8240,0,0.134,0,0.207,0.264,0.18,aim(0.3,1,0),seedScale,[0,0,0]);
    piece(sphere,gold,0.046,0.303,0.012,0.167,0.101,0.153,aim(0.29,1,0),seedScale,[0,0,0]);
    piece(bud,0xffed98,-0.036,0.175,0.151,0.065,0.116,0.029,aim(0.39,1,0),seedScale,[0,0,0]);
    function branch(a,b,r,k=growth) {
      const delta=new T.Vector3(...b).sub(new T.Vector3(...a));
      piece(twig,0x94552d,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,
        r,delta.length()+0.036,r,aim(delta.x,delta.y,delta.z),k,a);
    }
    const bends=[[0,0,0],[0.083,0.65,0.018],[-0.043,1.23,-0.029],[0.084,1.98,0],[0,2.79,-0.023]];
    // One tapered, continuous trunk. Child attachment points are sampled
    // from this same centreline, even between two recorded growth stages.
    const line=new T.CatmullRomCurve3(bends.map(p=>new T.Vector3(...p)));
    const trunk=new T.BufferGeometry();
    const trunkXYZ=[],trunkIndex=[];
    const rings=20, facets=12;
    for(let row=0;row<=rings;row++) {
      const u=row/rings;
      const center=line.getPoint(u);
      const r=0.212-0.161*u**0.69;
      for(let j=0;j<facets;j++) {
        const a=tau*j/facets;
        trunkXYZ.push(center.x+r*sin(a),center.y,center.z+r*cos(a));
        if(row===rings) continue;
        const here=row*facets+j, next=row*facets+(j+1)%facets;
        trunkIndex.push(here,next,here+facets,next,next+facets,here+facets);
      }
    }
    trunk.setAttribute('position',new T.Float32BufferAttribute(trunkXYZ,3));
    trunk.setIndex(trunkIndex);
    trunk.computeVertexNormals();
    piece(trunk,0xa06337,0,0,0,1,1,1,null);
    piece(bud,0xa06337,...bends[4],0.052,0.05,0.052,null);
    trunk.dispose();
    for (let i=0;i<6;i++){
      const a=tau*i/6;
      branch([0,0.27,0],[0.36*sin(a),-0.024,0.36*cos(a)],0.103);
    }
    const branching=[0,0,0,0.533,0.773,1];
    for(let i=0;i<6;i++){
      const angle=1.19+i*2.40;
      const len=0.455-0.023*i, a=sin(angle), b=cos(angle);
      const origin=line.getPoint(0.985-i*0.118);
      const direction=aim(a,0.57,b);
      const base=new T.Vector3(0,-len,len*0.55*0.25).applyQuaternion(direction);
      const center=origin.clone().sub(base);
      const k=i<2?early:[0,0,0.79,0.84,0.26,0];
      piece(blade,[0x95db4e,0x33b66f,0x7cce51,0x35ac6a][i%4],
        center.x,center.y,center.z,len*0.57,len,len*0.55,direction,k,origin.toArray());
    }
    const crownParts=[
      [0,2.784,-0.07,0.677,0.596,0.63,0x76ca5c],
      [-0.582,2.515,-0.14,0.570,0.530,0.591,0x50b967],
      [0.585,2.493,-0.033,0.574,0.518,0.57,0x5abc56],
      [-0.012,2.348,-0.64,0.619,0.571,0.58,0x48b67b],
      [0.616,2.21,-0.53,0.477,0.513,0.515,0x3ea371],
      [-0.749,2.073,0.056,0.505,0.48,0.573,0x359e61],
      [0.733,2.014,0.152,0.518,0.491,0.588,0x4cab6b],
      [-0.304,2.38,0.509,0.624,0.568,0.562,0x65bf63],
      [0.342,2.377,0.502,0.517,0.511,0.553,0x42b77a],
      [-0.029,1.997,0.642,0.520,0.407,0.531,0x339e61],
      [-0.49,2.046,-0.53,0.501,0.422,0.514,0x358f59]
    ];
    for (let i=0; i<crownParts.length;i++) {
      const [x,y,z,rx,ry,rz,color]=crownParts[i];
      const source=line.getPoint(i===0?0.97:y>2.33?0.67:0.455);
      if(i!==0) branch(source.toArray(),[x,y,z],0.084,branching);
      // Branch tips grow out of the trunk. Petals and leaves follow the
      // surface of their own crown, not its eventual full-size position.
      function atTip(shape,hue,sx,sy,sz,dir,k,dx=0,dy=0,dz=0,stem=0) {
        const poses=growth.map((g,s)=>{
          const spread=foliage[s]+stem*k[s];
          return {
            x:source.x*g+(x-source.x)*branching[s]+dx*spread,
            y:source.y*g+(y-source.y)*branching[s]+dy*spread,
            z:source.z*g+(z-source.z)*branching[s]+dz*spread,
            k:k[s]
          };
        });
        plant.put(shape,hue,x,y,z,sx,sy,sz,dir,poses);
      }
      atTip(crown,color,rx,ry,rz,null,foliage);
      const axis=Math.atan2(x,z);
      for(let j=0; j<5; j++){
        const a=axis+(j-2)*0.528;
        const dy=0.14+0.54*sin(j*2.5+i);
        const ring=sqrt(1-dy*dy);
        const dx=sin(a)*ring, dz=cos(a)*ring;
        const px=dx*rx*0.965, py=dy*ry*0.965, pz=dz*rz*0.965;
        const dir=aim(dx,dy,dz);
        const scale=0.096+random()*0.058;
        if((i+j)%3===1){
          atTip(blade,mint,0.075,0.158,0.094,aim(dx,0.83,dz),foliage,px,py,pz);
        }else{
          atTip(flower,petals[(i+j)%4],scale,scale,scale,dir,blossom,px,py,pz);
          atTip(bud,gold,scale*0.31,scale*0.31,scale*0.31,null,blossom,px,py,pz,0.064);
        }
      }
    }
    const foliageMesh=plant.finish(gardenMaterial, 'Growing tree');
    foliageMesh.position.y=soil;
    foliageMesh.castShadow=options.castShadow===true;
    foliageMesh.geometry.boundingSphere=new T.Sphere(new T.Vector3(0,1.69,0),2.10);
    const poses=plant.frames.map(values=>new Float32Array(values));
    const pos=foliageMesh.geometry.attributes.position;
    pos.setUsage(T.DynamicDrawUsage);
    const previous=new Float32Array(pos.array.length);
    for(const geometry of [stone,disc,sphere,bud,crown,twig,blade,flower]) geometry.dispose();

    // A single additive point cloud, with no real lights or per-frame canvas.
    const pixels=new Uint8Array(32*32*4);
    for(let i=0;i<1024;i++) {
      const d=((i%32-15.5)**2+(Math.floor(i/32)-15.5)**2)/256;
      pixels.set([255,248,166,Math.round(255*clamp(Math.exp(-5*d)*0.43+Math.exp(-63*d)))],i*4);
    }
    const glow=new T.DataTexture(pixels,32,32,T.RGBAFormat);
    glow.magFilter=glow.minFilter=T.LinearFilter;
    glow.needsUpdate=true;
    const count=17;
    const sparks=new T.BufferGeometry();
    const points=new T.BufferAttribute(new Float32Array(3*count),3).setUsage(T.DynamicDrawUsage);
    sparks.setAttribute('position',points);
    sparks.boundingSphere=new T.Sphere(new T.Vector3(0,1.66,0),2.32);
    const lanterns=new T.Points(sparks,new T.PointsMaterial({
      map:glow,color:0xffe68c,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      size:0.19,opacity:0,toneMapped:false
    }));
    lanterns.name='Fireflies';
    lanterns.visible=false;
    root.add(lanterns);
    let target=-1, startTime=0, phase=1, startLevel=0, level=0;
    function update(stage,elapsed=0,dt=0,night=0,reducedMotion=false) {
      gardenMaterial.emissiveIntensity=0.72*clamp(night);
      const next=max(0,min(5,Math.trunc(stage)||0));
      const changed=target!==next;
      if(changed){
        startLevel=level;
        startTime=elapsed;
        phase=target<0 || next<target || reducedMotion ? 1 : 0;
        if(phase===0) previous.set(pos.array);
        target=next;
      }
      if(changed || phase<1){
        if(phase<1 && !changed) phase=reducedMotion?1:clamp(max(elapsed-startTime,phase+max(0,dt)));
        const mix=ease(phase);
        level=startLevel+(target-startLevel)*mix;
        if(phase===1) pos.array.set(poses[target]);
        else for(let i=0;i<pos.count*3;i++) pos.array[i]=previous[i]+(poses[target][i]-previous[i])*mix;
        pos.needsUpdate=true;
        for(let i=0;i<5;i++){
          const [start,end]=lampRanges[i];
          const w=clamp(level-i);
          const r=dormant.r+(lit.r-dormant.r)*w;
          const g=dormant.g+(lit.g-dormant.g)*w;
          const b=dormant.b+(lit.b-dormant.b)*w;
          for(let j=start;j<end;j+=3) lampColors.setXYZ(j/3,r,g,b);
        }
        lampColors.needsUpdate=true;
      }
      foliageMesh.rotation.z=reducedMotion||!level ? 0 : 0.010*sin(elapsed*1.28)+0.004*sin(elapsed*2.14);
      lanterns.visible=night>0.025 && !reducedMotion;
      if(!lanterns.visible) return;
      lanterns.material.opacity=clamp(night)*0.93;
      for(let i=0;i<count;i++){
        const a=i*2.39996+elapsed*(0.21+0.055*(i%4));
        const r=1.05+0.22*sin(elapsed*0.87+i*0.81);
        const y=0.57+(i%7)*(.112+level*.054)+0.173*sin(1.2*elapsed+i*2.17);
        points.setXYZ(i,sin(a)*r,y,cos(a)*r);
      }
      points.needsUpdate=true;
    }
    return {root,update};
  };
})();

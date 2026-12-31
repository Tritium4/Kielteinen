// First person hands: the rigged WebXR generic hand, refined, posed with
// simple forward kinematics and dressed in a shirt cuff and jacket sleeve.
import * as THREE from 'three';
import { fabricTexture } from './textures.js';

export const S = 10; // 1 world unit = 10 cm

const FINGERS = ['index', 'middle', 'ring', 'pinky'];
const JOINTS = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];

// --- geometry refinement: one Phong tessellation pass, weights averaged ---
function refine(geo) {
  const P = geo.attributes.position, N = geo.attributes.normal;
  const J = geo.attributes.skinIndex, W = geo.attributes.skinWeight, I = geo.index;
  const U = geo.attributes.uv;
  const pos = [], nor = [], uvs = [], jo = [], we = [], idx = [];
  for (let i = 0; i < P.count; i++) {
    pos.push(P.getX(i), P.getY(i), P.getZ(i));
    nor.push(N.getX(i), N.getY(i), N.getZ(i));
    uvs.push(U.getX(i), U.getY(i));
    for (let k = 0; k < 4; k++) { jo.push(J.getComponent(i, k)); we.push(W.getComponent(i, k)); }
  }
  const cache = new Map();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), na = new THREE.Vector3(), nb = new THREE.Vector3();
  const mid = (i, j) => {
    const key = i < j ? i * 65536 + j : j * 65536 + i;
    if (cache.has(key)) return cache.get(key);
    a.fromArray(pos, i * 3); b.fromArray(pos, j * 3); na.fromArray(nor, i * 3); nb.fromArray(nor, j * 3);
    const m = a.clone().add(b).multiplyScalar(0.5);
    const pa = m.clone().addScaledVector(na, a.clone().sub(m).dot(na));
    const pb = m.clone().addScaledVector(nb, b.clone().sub(m).dot(nb));
    m.lerp(pa.add(pb).multiplyScalar(0.5), 0.62);
    const n = na.clone().add(nb).normalize();
    const w = new Map();
    for (const v of [i, j]) for (let k = 0; k < 4; k++) {
      const ww = we[v * 4 + k]; if (ww > 0) w.set(jo[v * 4 + k], (w.get(jo[v * 4 + k]) || 0) + ww * 0.5);
    }
    const top = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4);
    const sum = top.reduce((s, t) => s + t[1], 0) || 1;
    const id = pos.length / 3;
    pos.push(m.x, m.y, m.z); nor.push(n.x, n.y, n.z);
    uvs.push((uvs[i * 2] + uvs[j * 2]) / 2, (uvs[i * 2 + 1] + uvs[j * 2 + 1]) / 2);
    for (let k = 0; k < 4; k++) { jo.push(top[k] ? top[k][0] : 0); we.push(top[k] ? top[k][1] / sum : 0); }
    cache.set(key, id);
    return id;
  };
  for (let t = 0; t < I.count; t += 3) {
    const x = I.getX(t), y = I.getX(t + 1), z = I.getX(t + 2);
    const xy = mid(x, y), yz = mid(y, z), zx = mid(z, x);
    idx.push(x, xy, zx, xy, y, yz, zx, yz, z, xy, yz, zx);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(jo, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(we, 4));
  g.setIndex(idx);
  return g;
}

const NOISE = /* glsl */`
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.5+vn(p*2.03)*.27+vn(p*4.1)*.15+vn(p*8.2)*.08;}
`;

// The skin (mottling, knuckles, creases, nails) is computed once per hand from
// anatomical landmarks and baked to textures in UV space.
function bakeSkin(renderer, geo, lm, size) {
  const mk = (out) => new THREE.ShaderMaterial({
    side: THREE.DoubleSide, depthTest: false, depthWrite: false,
    uniforms: {
      uK: { value: lm.K }, uA: { value: lm.A }, uD: { value: lm.D },
      uT: { value: lm.T }, uTA: { value: lm.TA }, uTD: { value: lm.TD }, uOff: { value: new THREE.Vector2() },
    },
    vertexShader: `uniform vec2 uOff;varying vec3 vRest;varying vec3 vRestN;
void main(){vRest=position;vRestN=normal;gl_Position=vec4(uv*2.-1.+uOff,0.,1.);}`,
    fragmentShader: `varying vec3 vRest;varying vec3 vRestN;
uniform vec3 uK[14];uniform vec3 uA[14];uniform vec3 uD[14];
uniform vec3 uT[5];uniform vec3 uTA[5];uniform vec3 uTD[5];
${NOISE}
void main(){
 vec3 p=vRest*1000.;vec3 N=normalize(vRestN);
 float nail=0.,edge=0.;
 float mott=fbm(p*.09), fine=fbm(p*.6);
 vec3 skin=mix(vec3(.80,.585,.50),vec3(.885,.70,.61),smoothstep(.25,.75,mott));
 skin*=mix(.95,1.04,fine);
 float red=0., crease=0.;
 for(int i=0;i<14;i++){
  vec3 d=vRest-uK[i]; float al=dot(d,uA[i])*1000.; float up=dot(N,uD[i]);
  float near=exp(-dot(d,d)*7000.);
  float dors=smoothstep(.15,.8,up), palm=smoothstep(.2,.8,-up);
  red+=near*dors*.8;
  float wob=(vn(p*.35)-.5)*1.8;
  bool mcp=(i==2||i==5||i==8||i==11);
  float f=abs(fract((al+wob)/1.9)-.5)*2.;
  float ln=smoothstep(.55,.0,f)*exp(-al*al*.07);
  if(!mcp) crease+=ln*near*dors*.8*step(length(d)*1000.,14.);
  crease+=exp(-pow(al+wob*.5,2.)*2.)*palm*near;
 }
 for(int i=0;i<5;i++){
  vec3 d=vRest-uT[i];
  red+=exp(-dot(d,d)*9000.)*.55;
  float al=dot(d,uTA[i])*1000.; vec3 sd=cross(uTA[i],uTD[i]); float si=dot(d,sd)*1000.;
  float w=i==0?6.2:(i==4?3.9:4.9), l=i==0?7.4:6.2;
  float up=dot(N,uTD[i]);
  vec2 q=vec2(si/w,(al+2.4)/l);
  float e=pow(pow(abs(q.x),2.6)+pow(abs(q.y),2.6),1./2.6);
  if(up>.05&&length(d)*1000.<17.){
   float on=smoothstep(1.02,.92,e);
   nail=max(nail,on); edge=max(edge,smoothstep(.17,0.,abs(e-1.03)));
   vec3 nc=mix(vec3(.90,.665,.60),vec3(.95,.90,.83),smoothstep(.68,.76,q.y));
   nc=mix(nc,vec3(.94,.79,.73),smoothstep(-.60,-.80,q.y-q.x*q.x*.3));
   skin=mix(skin,nc,on);
  }
 }
 edge*=1.-nail;
 skin=mix(skin,vec3(.80,.43,.36),clamp(red,0.,1.)*.40*(1.-nail*.8));
 crease=clamp(crease,0.,1.)*(1.-nail);
 skin*=1.-crease*vec3(.12,.18,.19); skin*=1.-edge*vec3(.16,.26,.28);
 float vein=smoothstep(.06,0.,abs(fbm(p*.045+7.)-.5))*(1.-nail);
 skin=mix(skin,skin*vec3(.93,.975,1.02),vein*.6);
 float pores=vn(p*1.7)*.5+vn(p*3.1)*.5;
 float h=.45+(fine-.5)*.22*(1.-nail)+(pores-.5)*.10*(1.-nail)-crease*.20-edge*.25+nail*.10+vein*.07;
 float ro=mix(.50+(fbm(p*.9)-.5)*.22,.26,nail);
 gl_FragColor=${out ? 'vec4(h,ro,0.,1.)' : 'vec4(skin,1.)'};
}`,
  });
  const bake = (mat, clear, srgb) => {
    const rt = new THREE.WebGLRenderTarget(size, size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4, depthBuffer: false });
    const scene = new THREE.Scene(); const cam = new THREE.Camera();
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; scene.add(m);
    const old = renderer.getClearColor(new THREE.Color()), oa = renderer.getClearAlpha(), ac = renderer.autoClear;
    const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
    renderer.setRenderTarget(rt); renderer.setClearColor(clear, 1); renderer.clear(); renderer.autoClear = false;
    // bleed the islands outwards first so mipmaps have no seams
    for (const px of [10, 6, 3, 1.5, 0]) for (let k = 0; k < (px ? 8 : 1); k++) {
      mat.uniforms.uOff.value.set(Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)).multiplyScalar(px * 2 / size);
      renderer.render(scene, cam);
    }
    renderer.setRenderTarget(null); renderer.setClearColor(old, oa); renderer.autoClear = ac; renderer.toneMapping = tm;
    mat.dispose();
    return rt.texture;
  };
  return { color: bake(mk(false), 0xd0a090), detail: bake(mk(true), 0x738000) };
}

function skinMaterial(tex) {
  const m = new THREE.MeshPhysicalMaterial({
    map: tex.color, bumpMap: tex.detail, bumpScale: 5, roughnessMap: tex.detail, roughness: 1,
    sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color(0.7, 0.24, 0.16), specularIntensity: 0.6,
  });
  // The baked colours are sRGB encoded values in a linear target: decode here,
  // and let a little red light wrap past the terminator like real skin.
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <map_fragment>', 'vec4 sk=texture2D(map,vMapUv);diffuseColor.rgb*=pow(sk.rgb,vec3(2.2));')
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(
        'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
        `float wrapNL=dot(geometryNormal,directLight.direction);
	vec3 wrapped=max(vec3(0.),(vec3(wrapNL)+vec3(.38,.13,.08))/(1.+vec3(.38,.13,.08)));
	reflectedLight.directDiffuse += wrapped*directLight.color * BRDF_Lambert( material.diffuseColor );`));
  };
  return m;
}

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4();

export class Hand {
  constructor(gltf, left, opts = {}) {
    this.left = left;
    this.group = new THREE.Group();
    let src; gltf.scene.traverse((o) => { if (o.isSkinnedMesh) src = o; });
    const byName = {};
    src.skeleton.bones.forEach((b) => { byName[b.name] = b; });
    this.byName = byName;
    // parent chain & rest offsets
    this.chain = [];
    const wrist = byName['wrist'];
    const rest = {};
    for (const n in byName) rest[n] = new THREE.Matrix4().compose(byName[n].position, byName[n].quaternion, new THREE.Vector3(1, 1, 1));
    const link = (n, p, finger, k) => this.chain.push({
      name: n, parent: p, finger, k, bone: byName[n],
      local: rest[p].clone().invert().multiply(rest[n]), world: new THREE.Matrix4(),
    });
    for (const f of FINGERS) JOINTS.forEach((j, k) => link(`${f}-finger-${j}`, k ? `${f}-finger-${JOINTS[k - 1]}` : 'wrist', f, k));
    ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'].forEach((n, k, a) => link(n, k ? a[k - 1] : 'wrist', 'thumb', k));
    this.node = { wrist: { world: new THREE.Matrix4() } };
    this.chain.forEach((c) => { this.node[c.name] = c; });

    // landmarks for the skin shader, in rest space
    const K = [], A = [], D = [], T = [], TA = [], TD = [];
    const axis = (n, v) => v.clone().transformDirection(rest[n]);
    const at = (n) => new THREE.Vector3().setFromMatrixPosition(rest[n]);
    for (const n of ['thumb-phalanx-proximal', 'thumb-phalanx-distal',
      ...FINGERS.flatMap((f) => [`${f}-finger-phalanx-proximal`, `${f}-finger-phalanx-intermediate`, `${f}-finger-phalanx-distal`])]) {
      K.push(at(n)); A.push(axis(n, new THREE.Vector3(0, 0, -1))); D.push(axis(n, new THREE.Vector3(0, 1, 0)));
    }
    for (const n of ['thumb-tip', ...FINGERS.map((f) => `${f}-finger-tip`)]) {
      T.push(at(n)); TA.push(axis(n, new THREE.Vector3(0, 0, -1))); TD.push(axis(n, new THREE.Vector3(0, 1, 0)));
    }
    const geo = refine(src.geometry);
    const mesh = new THREE.SkinnedMesh(geo, skinMaterial(bakeSkin(opts.renderer, geo, { K, A, D, T, TA, TD }, opts.texSize || 1024)));
    mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
    const holder = new THREE.Group(); holder.scale.setScalar(S);
    const bones = src.skeleton.bones;
    bones.forEach((b) => { b.matrixAutoUpdate = false; holder.add(b); });
    mesh.bind(new THREE.Skeleton(bones, src.skeleton.boneInverses), new THREE.Matrix4());
    mesh.bindMode = 'detached'; mesh.bindMatrixInverse.identity();
    this.mesh = mesh;
    this.group.add(holder);
    // Skinned vertices come out in world space, so the mesh lives at the root.
    this.root = new THREE.Group();
    this.root.add(this.group, mesh);
    wrist.matrix.identity();
    this.pose = null;
    this.buildSleeve(opts);
  }

  // pose: { index:[meta,prox,inter,dist,spread], ..., thumb:[[x,y,z],[x..],[x..]] } in degrees
  setPose(p) {
    const d = Math.PI / 180;
    const flip = this.left ? -1 : 1;
    for (const c of this.chain) {
      _m.copy(c.local);
      if (c.finger === 'thumb') {
        const r = p.thumb[c.k];
        if (r) { _e.set(r[0] * d, r[1] * d * flip, r[2] * d * flip); _m.multiply(_m2.makeRotationFromEuler(_e)); }
      } else {
        const r = p[c.finger];
        if (c.k < 4) {
          _e.set(-r[c.k] * d, c.k === 1 ? -(r[4] || 0) * d * flip : 0, 0);
          _m.multiply(_m2.makeRotationFromEuler(_e));
        }
      }
      c.world.multiplyMatrices(this.node[c.parent].world, _m);
      c.bone.matrix.copy(c.world);
      c.bone.matrixWorldNeedsUpdate = true;
    }
  }

  jointPos(name, out = new THREE.Vector3()) {
    out.setFromMatrixPosition(this.node[name].world).multiplyScalar(S);
    return this.group.localToWorld(out);
  }

  buildSleeve({ watch }) {
    const arm = this.arm = new THREE.Group(); // origin at wrist, +Z towards the elbow
    this.root.add(arm);
    const tube = (len, r0, r1, flat, wr, seg = 48, rows = 40, seed = 0, open = 0.03) => {
      const g = new THREE.CylinderGeometry(1, 1, 1, seg, rows, true);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = 0.5 - p.getY(i); const a = Math.atan2(p.getZ(i), p.getX(i));
        let r = r0 + (r1 - r0) * t;
        const fold = Math.sin(t * len * 5.2 + Math.sin(a * 2 + seed) * 1.7 + seed) * Math.sin(t * len * 2.1 + a + seed * 2)
          + 0.5 * Math.sin(t * len * 9 + a * 3 + seed);
        r += fold * wr * Math.min(1, t * len * 1.4);
        if (t < 0.012) r -= open;
        p.setXYZ(i, Math.cos(a) * r, Math.sin(a) * r * flat, t * len);
      }
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 9, uv.getY(i) * len * 2.6);
      const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
      g.computeVertexNormals();
      return g;
    };
    const cloth = fabricTexture();
    const shirt = new THREE.MeshPhysicalMaterial({ color: 0xdfe6ee, roughness: 0.85, sheen: 0.3, side: THREE.DoubleSide, bumpMap: cloth, bumpScale: 0.4 });
    const jacket = new THREE.MeshPhysicalMaterial({
      color: 0x27303f, roughness: 0.92, sheen: 0.7, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x5b6a86),
      side: THREE.DoubleSide, bumpMap: cloth, bumpScale: 1.6, map: cloth,
    });
    const cuff = new THREE.Mesh(tube(1.4, 0.385, 0.40, 0.80, 0.004, 48, 20, 1), shirt);
    cuff.position.z = 0.02;
    const sleeve = new THREE.Mesh(tube(7, 0.47, 0.86, 0.86, 0.028, 64, 90, this.left ? 2.3 : 0.6, 0.04), jacket);
    sleeve.position.z = 0.42;
    for (const m of [cuff, sleeve]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; arm.add(m); }
    // buttons on the outer side
    const bm = new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.35 });
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.03, 20), bm);
      const a = this.left ? 2.5 : 0.64; const r = 0.485 + i * 0.012;
      b.position.set(Math.cos(a) * r, Math.sin(a) * r * 0.9, 0.62 + i * 0.17);
      b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a), Math.sin(a), 0).normalize());
      b.castShadow = true; arm.add(b);
    }
    if (watch) this.buildWatch(arm);
  }

  buildWatch(arm) {
    const w = this.watch = new THREE.Group();
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.05, 10, 48), new THREE.MeshStandardMaterial({ color: 0x3a2217, roughness: 0.6 }));
    strap.scale.set(1.0, 0.80, 2.0);
    const steel = new THREE.MeshStandardMaterial({ color: 0xc9ccd2, metalness: 1, roughness: 0.22 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.08, 40), steel);
    body.position.y = 0.30;
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.fillStyle = '#f3f1ea'; x.fillRect(0, 0, 128, 128); x.translate(64, 64); x.strokeStyle = '#222';
    for (let i = 0; i < 12; i++) { x.rotate(Math.PI / 6); x.lineWidth = i % 3 === 2 ? 5 : 2.5; x.beginPath(); x.moveTo(0, -56); x.lineTo(0, -45); x.stroke(); }
    x.lineWidth = 5; x.beginPath(); x.moveTo(0, 6); x.lineTo(-22, -22); x.stroke(); x.lineWidth = 3; x.beginPath(); x.moveTo(0, 8); x.lineTo(10, -42); x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const dial = new THREE.Mesh(new THREE.CircleGeometry(0.165, 40), new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03 }));
    dial.rotation.x = -Math.PI / 2; dial.position.y = 0.342;
    w.add(strap, body, dial); w.position.z = -0.12;
    w.traverse((o) => { o.castShadow = true; });
    arm.add(w);
  }

  // Aim the forearm at an elbow position given in world space.
  aimArm(elbow, upHint) {
    const w = this.group.getWorldPosition(new THREE.Vector3());
    const z = elbow.clone().sub(w).normalize();
    const x = new THREE.Vector3().crossVectors(upHint, z).normalize();
    const y = new THREE.Vector3().crossVectors(z, x);
    this.arm.position.copy(w);
    this.arm.quaternion.setFromRotationMatrix(_m.makeBasis(x, y, z));
  }
}

export function lerpPose(a, b, t, out = {}) {
  for (const f of FINGERS) out[f] = [0, 1, 2, 3, 4].map((i) => (a[f][i] || 0) + ((b[f][i] || 0) - (a[f][i] || 0)) * t);
  out.thumb = [0, 1, 2].map((k) => [0, 1, 2].map((i) => a.thumb[k][i] + (b.thumb[k][i] - a.thumb[k][i]) * t));
  return out;
}

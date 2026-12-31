// Sheets of paper: bendable, stampable, and the thick stacks they come from.
import * as THREE from 'three';
import { PW, PH } from './forms.js';

export const STAMP_W = 1.16, STAMP_H = 0.471;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const NX = 14, NZ = 22, IMP = 8, SPILL = 8;
export const THICK = 0.0135;

export class Sheet {
  constructor(mask, env) {
    this.geo = new THREE.PlaneGeometry(PW, PH, NX, NZ); this.geo.rotateX(-Math.PI / 2);
    this.base = this.geo.attributes.position.array.slice();
    this.imp = Array.from({ length: IMP }, () => new THREE.Vector4(0, 0, 0, 0));
    this.impX = Array.from({ length: IMP }, () => new THREE.Vector4(0, 0, 0, 0)); // seed, wetness, tiltx, tilty
    this.spills = Array.from({ length: SPILL }, () => new THREE.Vector4(0, 0, 0, 0)); this.spillN = 0; // x, z, radius, seed
    const m = this.mat = new THREE.MeshStandardMaterial({ color: 0xf1f0ec, roughness: 0.82, side: THREE.DoubleSide, envMapIntensity: 0.8 });
    m.map = new THREE.Texture();
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uImp: { value: this.imp }, uImpX: { value: this.impX }, uMask: { value: mask }, uSpill: { value: this.spills } });
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform vec4 uImp[${IMP}];uniform vec4 uImpX[${IMP}];uniform sampler2D uMask;float gInk=0.;float gWet=0.;uniform vec4 uSpill[${SPILL}];`)
        .replace('#include <map_fragment>', `
if(!gl_FrontFacing){diffuseColor.rgb*=vec3(.93,.925,.90);}
else{
 #include <map_fragment>
 vec2 sp=vec2((vMapUv.x-.5)*${PW.toFixed(2)},(.5-vMapUv.y)*${PH.toFixed(2)});
 for(int i=0;i<${SPILL};i++){ // coffee: a blotch with a dark dried rim
  float R=uSpill[i].z;if(R<=0.)continue;
  vec2 d=sp-uSpill[i].xy;if(dot(d,d)>R*R*2.5)continue;
  float an=atan(d.y,d.x),sd=uSpill[i].w;
  float r=length(d)/(R*(1.+.13*sin(an*3.+sd)+.09*sin(an*5.-sd*2.)+.05*sin(an*9.+sd*3.)));
  float in_=smoothstep(1.,.9,r),rim=smoothstep(.62,.93,r)*in_;
  diffuseColor.rgb*=mix(vec3(1.),vec3(.46,.27,.12),in_*.66+rim*.34);gWet=max(gWet,in_*.55);
 }
 for(int i=0;i<${IMP};i++){
  if(uImp[i].w<=0.)continue;
  vec2 d=sp-uImp[i].xy;float c=cos(uImp[i].z),s=sin(uImp[i].z);d=vec2(c*d.x-s*d.y,s*d.x+c*d.y);
  vec2 q=vec2(d.x/${STAMP_W.toFixed(3)}+.5,.5-d.y/${STAMP_H.toFixed(3)});
  if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)continue;
  float a=texture2D(uMask,q).r;
  float un=clamp(1.05+dot(q-.5,uImpX[i].zw),.25,1.);
  a=clamp(a*uImp[i].w*un,0.,1.);
  gInk=max(gInk,a);gWet=max(gWet,a*uImpX[i].y);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.56,.012,.022),min(1.,a*1.12)*.96);
 }
}`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.16,gWet);');
    };
    this.mesh = new THREE.Mesh(this.geo, m); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.mesh.visible = false; this.curl = [0, 0, 0, 0]; this.count = 0;
  }

  assign(tex, form) {
    this.mat.map = tex; this.form = form; this.count = 0; this.valid = false; this.quality = null;
    for (const v of this.imp) v.w = 0;
    for (const v of this.spills) v.z = 0;
    this.curl = [0, 1, 2, 3].map(() => Math.random() * 0.03 + 0.004);
    this.bend(0, 0, 0);
    this.mesh.visible = true;
  }

  print(lx, lz, ang, strength) {
    const i = this.count++ % IMP;
    this.imp[i].set(lx, lz, ang, strength);
    this.impX[i].set(Math.random(), 1, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9);
  }

  spill(lx, lz, r) { this.spills[this.spillN++ % SPILL].set(lx, lz, r, Math.random() * 6.28); }

  dry(dt) { for (const v of this.impX) v.y = Math.max(0, v.y - dt * 0.8); }

  // lift: height of the held edge; gx: grip x in sheet space; wave: billow
  bend(lift, gx, wave, phase = 0) {
    const p = this.geo.attributes.position.array, b = this.base; const c = this.curl;
    for (let i = 0; i < p.length; i += 3) {
      const x = b[i], z = b[i + 2]; const d = clamp01((PH / 2 - z) / PH), u = x / PW + 0.5;
      const e = d * d;
      const curl = (c[0] * (1 - u) + c[1] * u) * e * e * e + (c[2] * (1 - u) + c[3] * u) * Math.pow(1 - d, 6);
      const side = x - gx;
      const y = lift * (1 - 0.74 * Math.pow(d, 1.35)) - lift * 0.10 * side * side
        + wave * Math.sin(d * 5.2 + phase + side * 0.8) * (0.25 + d) + curl;
      p[i] = x; p[i + 1] = Math.max(y, 0.0008); p[i + 2] = z + lift * 0.12 * d * d;
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
  }
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _up = new THREE.Vector3(0, 1, 0);

export class Stack {
  constructor(max, x, z, comp) {
    this.x = x; this.z = z; this.comp = comp; this.items = [];
    const g = new THREE.BoxGeometry(PW, 1, PH);
    const side = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    this.mesh = new THREE.InstancedMesh(g, side, max); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.count = 0;
    this.y = 0; this.group = new THREE.Group(); this.group.add(this.mesh);
  }

  height(n = this.items.length) { return this.comp ? this.comp * (1 - Math.exp(-n * THICK / this.comp)) : n * THICK; }

  static jitter(a) { return { dx: (Math.random() - 0.5) * a, dz: (Math.random() - 0.5) * a, r: (Math.random() - 0.5) * a * 0.7 }; }

  // Every sheet but the visible top one is a thin block of paper.
  rebuild() {
    const n = this.items.length; this.mesh.count = n;
    const col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const it = this.items[i]; const h0 = this.height(i), h1 = this.height(i + 1);
      _p.set(this.x + it.dx, (h0 + h1) / 2 - 0.0015, this.z + it.dz); _q.setFromAxisAngle(_up, it.r); _s.set(1, (h1 - h0) * 0.86, 1);
      this.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
      const k = it.tone ?? (it.tone = 0.86 + Math.random() * 0.12); col.setRGB(k, k * 0.985, k * 0.95); this.mesh.setColorAt(i, col);
    }
    this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

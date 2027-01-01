// Late in the shift the office gets strange: a colleague without clothes
// (censored, of course) strolls past behind the monitor, then a pink elephant.
import * as THREE from 'three';
import { canvas } from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (color, roughness = 0.6, more = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, ...more });
const ball = (m, x, y, z, sx, sy = sx, sz = sx) => { const q = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), m); q.position.set(x, y, z); q.scale.set(sx, sy, sz); return q; };
// A limb hangs down from its joint; returns the pivot and the place for the next joint.
function limb(m, r0, r1, len) {
  const g = new THREE.Group(); const pts = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push(new THREE.Vector2(r1 * Math.sin(a), -len - r1 * Math.cos(a))); } for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push(new THREE.Vector2(r0 * Math.cos(a), r0 * Math.sin(a))); }
  g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 24), m)); const next = new THREE.Group(); next.position.y = -len; g.add(next); g.next = next; return g;
}

export class Streaker { // walks towards +x, feet at y = 0, about 17.5 tall
  constructor() {
    const g = this.group = new THREE.Group(), b = this.body = new THREE.Group(); g.add(b); g.visible = false;
    const skin = mat(0xe3a98a, 0.55, { sheen: 0.4, sheenColor: new THREE.Color(0.7, 0.25, 0.18) }), hair = mat(0x5b4030, 0.9), dark = mat(0x17181c, 0.4);
    // torso: one smooth turned shape with a modest belly
    const prof = new THREE.SplineCurve([[0.02, 8.0], [0.95, 8.25], [1.38, 9.1], [1.36, 10.2], [1.36, 11.3], [1.46, 12.6], [1.42, 13.6], [1.12, 14.5], [0.62, 15.05], [0.02, 15.3]].map(([r, y]) => new THREE.Vector2(r, y)));
    const torso = new THREE.Mesh(new THREE.LatheGeometry(prof.getPoints(48), 40), skin); torso.scale.z = 1.28; b.add(torso, ball(skin, 0.42, 10.7, 0, 1.28, 1.45, 1.35), ball(skin, 0, 14.05, -1.65, 0.68, 0.66, 0.6), ball(skin, 0, 14.05, 1.65, 0.68, 0.66, 0.6));
    const neck = limb(skin, 0.55, 0.62, 1.1); neck.position.set(0.1, 15.3, 0); b.add(neck);
    const h = this.head = new THREE.Group(); h.position.set(0.2, 16.3, 0); b.add(h);
    h.add(ball(skin, 0, 0, 0, 1.02, 1.25, 0.88), ball(skin, 1.0, -0.1, 0, 0.27, 0.23, 0.2), ball(skin, 0.45, -0.72, 0, 0.55, 0.45, 0.5), ball(hair, 0.93, -0.42, 0, 0.18, 0.13, 0.42));
    for (const s of [-1, 1]) { h.add(ball(skin, -0.1, -0.05, s * 0.88, 0.2, 0.3, 0.1), ball(hair, -0.38, 0.0, s * 0.42, 0.68, 0.48, 0.5), ball(mat(0xffffff, 0.2), 0.86, 0.17, s * 0.32, 0.15, 0.15, 0.15), ball(dark, 0.985, 0.17, s * 0.33, 0.07)); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.035, 8, 24), dark); ring.position.set(1.02, 0.17, s * 0.33); ring.rotation.y = Math.PI / 2; h.add(ring); }
    this.legs = [-1, 1].map((s) => { const th = limb(skin, 0.95, 0.62, 4.1); th.position.set(0, 9.0, s * 0.75); const sh = limb(skin, 0.62, 0.38, 3.6); th.next.add(sh); const sock = limb(dark, 0.50, 0.45, 1.5); sock.position.y = -2.1; sh.add(sock); const shoe = ball(dark, 0.55, -4.0, 0, 1.1, 0.42, 0.5); sh.add(shoe); b.add(th); return { th, sh }; });
    this.arms = [-1, 1].map((s) => { const up = limb(skin, 0.52, 0.42, 2.9); up.position.set(0, 14.1, s * 2.0); const fo = limb(skin, 0.42, 0.28, 2.5); up.next.add(fo); fo.add(ball(skin, 0.05, -2.95, 0, 0.36, 0.5, 0.24)); for (let i = 0; i < 4; i++) { const f = limb(skin, 0.1, 0.085, 0.5); f.position.set(-0.24 + i * 0.16, -3.3, 0); fo.add(f); } b.add(up); return { up, fo }; });
    // staff card on a lanyard: some rules still apply
    const lan = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.75, 15.25, 0), V(-0.1, 15.25, 0.85), V(0.95, 14.55, 0.85), V(1.52, 13.5, 0.5), V(1.68, 12.5, 0), V(1.52, 13.5, -0.5), V(0.95, 14.55, -0.85), V(-0.1, 15.25, -0.85)], true), 60, 0.08, 8), mat(0x1d5fa8, 0.6)); b.add(lan);
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.05, 0.8), mat(0xf4f4f0, 0.4)); card.position.set(1.78, 11.95, 0); b.add(card);
    // the television pixels
    const [c, x] = this.px = canvas(9, 8); this.pt = new THREE.CanvasTexture(c); this.pt.magFilter = this.pt.minFilter = THREE.NearestFilter; this.pt.generateMipmaps = false; this.pt.colorSpace = THREE.SRGBColorSpace;
    this.censor = new THREE.Mesh(new THREE.PlaneGeometry(4.7, 4.2), new THREE.MeshBasicMaterial({ map: this.pt, depthTest: true })); this.censor.position.set(0.1, 9.2, 2.75); g.add(this.censor); this.tick = 0; x.fillRect(0, 0, 9, 8); this.pixels(); this.phase = 0;
  }

  pixels() { const x = this.px[1]; for (let j = 0; j < 8; j++) for (let i = 0; i < 9; i++) { const k = 0.62 + Math.random() * 0.34; x.fillStyle = `rgb(${226 * k | 0},${166 * k | 0},${136 * k | 0})`; x.fillRect(i, j, 1, 1); } this.pt.needsUpdate = true; }

  update(dt, wave, step) {
    const was = Math.sin(this.phase); this.phase += dt * 6.4; const p = this.phase, s = Math.sin(p); if (was * s < 0) step();
    this.legs.forEach((l, i) => { const q = p + i * Math.PI; l.th.rotation.z = 0.52 * Math.sin(q); l.sh.rotation.z = -0.15 - 0.75 * Math.max(0, Math.cos(q)); });
    this.body.position.y = -0.25 + 0.22 * Math.abs(Math.cos(p)); this.body.rotation.y = 0.05 * s;
    const [far, near] = this.arms; far.up.rotation.z = 0.55 * Math.sin(p); far.fo.rotation.z = 0.35;
    // the near arm swings, then waves hello
    near.up.rotation.set(-0.35 * wave, 0, -0.55 * s * (1 - wave) + 1.25 * wave); near.fo.rotation.set(-0.15 * wave, 0, 0.35 * (1 - wave) + wave * (1.45 + 0.38 * Math.sin(p * 1.9)));
    this.head.rotation.y = -wave * 1.05; this.head.rotation.z = -0.08 * wave;
    if ((this.tick += dt) > 0.13) { this.tick = 0; this.pixels(); }
  }
}

export class Elephant { // walks towards -x, feet at y = 0, about 17 tall
  constructor() {
    const g = this.group = new THREE.Group(), b = this.body = new THREE.Group(); g.add(b); g.visible = false;
    const pink = mat(0xf27ba9, 0.72, { sheen: 0.6, sheenColor: new THREE.Color(1, 0.55, 0.75) }), deep = mat(0xd95a8d, 0.75), ivory = mat(0xfff3dc, 0.3), dark = mat(0x1c1418, 0.2);
    b.add(ball(pink, 1.2, 10.0, 0, 6.6, 4.8, 4.0), ball(pink, 4.6, 9.9, 0, 3.6, 4.3, 3.6), ball(pink, -3.0, 10.6, 0, 3.8, 4.1, 3.5));
    this.legs = [[-3.2, -1.9], [-3.2, 1.9], [4.9, -1.9], [4.9, 1.9]].map(([x, z]) => { const l = limb(pink, 1.75, 1.35, 6.2); l.position.set(x, 7.5, z); for (let i = -1; i <= 1; i++) l.add(ball(ivory, -1.2, -7.1, i * 0.62, 0.3, 0.34, 0.3)); g.add(l); return l; });
    const h = this.head = new THREE.Group(); h.position.set(-7.0, 12.6, 0); b.add(h); h.add(ball(pink, 0, 0, 0, 2.9, 3.0, 2.5), ball(pink, -0.6, 1.5, 0, 2.0, 1.9, 1.9));
    this.ears = [-1, 1].map((s) => { const e = new THREE.Group(); e.position.set(0.9, 0.9, s * 2.1); e.add(ball(pink, 1.7, -0.5, 0, 2.5, 3.1, 0.28), ball(deep, 1.7, -0.5, s * 0.14, 2.0, 2.5, 0.22)); h.add(e); return e; });
    for (const s of [-1, 1]) { h.add(ball(mat(0xffffff, 0.15), -1.75, 0.85, s * 1.75, 0.5, 0.56, 0.4), ball(dark, -1.98, 0.85, s * 1.98, 0.27, 0.32, 0.25)); const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(-1.9, -1.2, s * 1.2), V(-3.2, -2.9, s * 1.5), V(-4.5, -2.0, s * 1.5)), 16, 0.24, 10), ivory); h.add(t, ball(ivory, -4.5, -2.0, s * 1.5, 0.24)); }
    this.trunk = []; let p = new THREE.Group(); p.position.set(-2.3, -0.5, 0); h.add(p); for (let i = 0; i < 12; i++) { const r = 1.15 - i * 0.062; p.add(ball(pink, 0, 0, 0, r, r * 0.94, r)); if (i % 2) { const k = new THREE.Mesh(new THREE.TorusGeometry(r * 0.985, 0.045, 6, 24), deep); k.rotation.x = Math.PI / 2; p.add(k); } this.trunk.push(p); const n = new THREE.Group(); n.position.y = -0.74; p.add(n); p = n; }
    const tail = this.tail = limb(pink, 0.28, 0.16, 3.4); tail.position.set(8.1, 11.2, 0); tail.add(ball(deep, 0, -3.8, 0, 0.35, 0.65, 0.35)); b.add(tail); this.phase = 0;
  }

  update(dt, call, step) { // call: 0..1 trunk raised
    const was = Math.sin(this.phase * 2); this.phase += dt * 2.9; const p = this.phase; if (was * Math.sin(p * 2) < 0) step();
    this.legs.forEach((l, i) => { l.rotation.z = -0.30 * Math.sin(p * 1 + [0, Math.PI, Math.PI, 0][i]); l.position.y = 7.5 + 0.35 * Math.max(0, Math.cos(p + [0, Math.PI, Math.PI, 0][i])); });
    this.body.position.y = 0.22 * Math.abs(Math.sin(p)); this.body.rotation.z = 0.018 * Math.sin(p * 2); this.body.rotation.x = 0.03 * Math.sin(p);
    this.head.rotation.z = 0.06 * Math.sin(p * 2 + 0.6) - 0.20 * call; this.head.rotation.y = 0.45 * (1 - call);
    this.ears.forEach((e, i) => { e.rotation.y = (i ? -1 : 1) * (0.55 + 0.35 * Math.sin(p * 2.3)); });
    this.trunk.forEach((t, i) => { t.rotation.z = (i ? 0.085 : 0.12) * (1 - call) * (0.4 + Math.sin(p * 1.4 - i * 0.3)) * -1 - call * (i ? 0.20 : 0.75); });
    this.tail.rotation.z = 0.35 + 0.1 * Math.sin(p); this.tail.rotation.x = 0.5 * Math.sin(p * 2.2);
  }
}

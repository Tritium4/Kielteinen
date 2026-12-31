// The office: a sharp desk set in the main scene and a blurred room behind it.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvas, rng, woodTextures, contactTexture } from './textures.js';

const std = (o) => new THREE.MeshStandardMaterial(o);
const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const shadow = (o) => { o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return o; };

let blobBox, blobRound;
export function contact(w, d, round, opacity = 0.6) {
  blobBox ??= contactTexture(0.72, 0.72); blobRound ??= contactTexture(0.45, 0.45, true);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: 0x120a05, map: round ? blobRound : blobBox, transparent: true, opacity, depthWrite: false, toneMapped: true }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.004; m.renderOrder = 1; return m;
}

export class Desk {
  constructor() {
    const g = this.group = new THREE.Group();
    const wood = woodTextures();
    const top = new THREE.Mesh(new RoundedBoxGeometry(22, 0.4, 9.6, 3, 0.08), new THREE.MeshPhysicalMaterial({
      map: wood.map, bumpMap: wood.detail, bumpScale: 1.2, roughnessMap: wood.detail, roughness: 1, clearcoat: 0.18, clearcoatRoughness: 0.42,
    }));
    const uv = top.geometry.attributes.uv, P = top.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getX(i) / 13 + 0.5, P.getZ(i) / 6.5 + 0.5);
    top.position.set(0, -0.2, -0.9); top.receiveShadow = true; g.add(top);
    this.monitor(); this.keyboard(); this.lamp(); this.mug(); this.phone(); this.pens(); this.sign(); this.plant(); this.tray(); this.misc();
    shadow(g);
    this.noShadow.forEach((m) => { m.castShadow = false; });
  }

  noShadow = [];

  add(o, x, z, ry = 0, blob) {
    o.position.x = x; o.position.z = z; o.rotation.y = ry; this.group.add(o);
    if (blob) { const b = contact(...blob); b.position.x = x; b.position.z = z; b.rotation.z = ry; this.group.add(b); this.noShadow.push(b); }
    return o;
  }

  monitor() {
    const o = new THREE.Group(); const shell = std({ color: 0x1b1d21, roughness: 0.5 });
    const alu = std({ color: 0xb4b8be, metalness: 0.95, roughness: 0.34 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(4.9, 2.86, 0.2, 4, 0.06), shell); body.position.y = 2.02;
    const [c, x] = canvas(1024, 576); this.sc = c; this.sx = x; this.st = tex(c);
    this.screenMat = new THREE.MeshBasicMaterial({ map: this.st, toneMapped: true }); this.screenMat.color.setScalar(0.95);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(4.68, 2.63), this.screenMat); scr.position.set(0, 2.03, 0.1025);
    const neck = new THREE.Mesh(new RoundedBoxGeometry(0.6, 1.5, 0.14, 3, 0.05), alu); neck.position.set(0, 0.76, -0.22);
    const foot = new THREE.Mesh(new RoundedBoxGeometry(2.2, 0.07, 1.6, 3, 0.03), alu); foot.position.set(0, 0.035, -0.1);
    const [pc, px] = canvas(256, 256); px.fillStyle = '#ffe36b'; px.fillRect(0, 0, 256, 256); px.fillStyle = '#29303c'; px.font = '700 58px Caveat'; px.rotate(-0.04); px.fillText('Remember:', 16, 74); px.fillText('no = no', 34, 140); px.fillText('yes = no', 34, 200);
    const note = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72, 1, 6), std({ map: tex(pc), roughness: 0.9, side: THREE.DoubleSide })); note.position.set(2.1, 0.62, 0.15); note.rotation.set(-0.12, 0, -0.06);
    this.noShadow.push(scr);
    const head = this.monitorHead = new THREE.Group(); head.position.y = 0.9; for (const m of [body, scr, note]) { m.position.y -= 0.9; head.add(m); } o.add(head, neck, foot);
    this.add(o, 0.25, -4.45, -0.03, [3, 2.4, false, 0.7]);
    this.monitorLight = new THREE.PointLight(0xbcd4ff, 1.6, 7, 1.6); this.monitorLight.position.set(0.35, 2.2, -3.5); this.group.add(this.monitorLight);
    this.drawScreen({ denied: 0, granted: 0, queue: 14302, last: null });
  }

  // The stamp came through: a DENIED print in the middle of a web of cracks.
  smashScreen() {
    const x = this.sx, W = 1024, H = 576, X = 512, Y = 288; const r = rng(Date.now() & 0xffff);
    x.save(); x.fillStyle = 'rgba(8,10,16,.55)'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 16; i++) { x.fillStyle = ['rgba(0,255,190,.35)', 'rgba(255,0,110,.35)', 'rgba(60,90,255,.4)', 'rgba(0,0,0,.8)'][i % 4]; const h = 2 + r() * 16; x.fillRect(i % 3 ? 0 : r() * W * 0.6, r() * H, i % 3 ? W : 140 + r() * 380, h); }
    for (let i = 0; i < 5; i++) { x.fillStyle = `hsl(${r() * 360} 90% 60% / .75)`; x.fillRect(r() * W, 0, 1.5 + r() * 3, H); }
    x.fillStyle = 'rgba(2,3,6,.93)'; x.beginPath(); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, R = (i % 2 ? 105 : 190) + r() * 70; x.lineTo(X + Math.cos(a) * R * 1.35, Y + Math.sin(a) * R * 0.8); } x.fill();
    const rays = Array.from({ length: 19 }, (_, i) => { const a = i / 19 * 6.283 + (r() - 0.5) * 0.22; const p = [[X + Math.cos(a) * 26, Y + Math.sin(a) * 20]]; let b = a; for (let d = 60; d < 760; d += 34 + r() * 60) { b += (r() - 0.5) * 0.13; p.push([X + Math.cos(b) * d, Y + Math.sin(b) * d]); } return p; });
    const line = (p, w, c) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); p.forEach((q) => x.lineTo(...q)); x.stroke(); };
    for (const p of rays) { line(p.map(([a, b]) => [a + 2, b + 2]), 4, 'rgba(0,0,0,.6)'); line(p, 1.6 + r() * 1.8, 'rgba(235,245,255,.92)'); }
    for (const k of [1, 2, 3, 5, 7]) rays.forEach((p, i) => { const q = rays[(i + 1) % rays.length]; if (r() < 0.8 && p[k] && q[k]) { line([p[k], q[k]], 1.2 + r(), 'rgba(225,238,255,.75)'); if (r() < 0.22 && p[k + 1] && q[k + 1]) { x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.7)'; x.beginPath(); for (const v of [p[k], q[k], q[k + 1], p[k + 1]]) x.lineTo(...v); x.fill(); } } });
    x.translate(X, Y); x.rotate(-0.05); x.strokeStyle = x.fillStyle = '#ff4636'; x.lineWidth = 8; x.strokeRect(-150, -61, 300, 122); x.lineWidth = 2.5; x.strokeRect(-139, -50, 278, 100); x.textAlign = 'center'; x.font = '800 98px "Barlow Condensed"'; x.fillText('DENIED', 0, 34, 262);
    x.restore(); this.st.needsUpdate = true;
  }

  drawScreen({ denied, granted, queue, last }) {
    const x = this.sx; const W = 1024, H = 576;
    x.fillStyle = '#e9edf2'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#12355f'; x.fillRect(0, 0, W, 62); x.fillStyle = '#fff'; x.font = '700 30px "Public Sans"'; x.textAlign = 'left'; x.fillText('RefusalDesk 98', 26, 42);
    x.textAlign = 'right'; x.font = '700 32px "Public Sans"'; x.fillText('A. Virtanen', W - 26, 43); x.textAlign = 'left';
    const card = (X, Y, w, h, l, v, col) => { x.fillStyle = '#fff'; x.fillRect(X, Y, w, h); x.fillStyle = col; x.fillRect(X, Y, 8, h); x.fillStyle = '#5a6473'; x.font = '400 25px "Public Sans"'; x.fillText(l, X + 30, Y + 42); x.fillStyle = '#1a2230'; x.font = '800 86px "Barlow Condensed"'; x.fillText(v, X + 28, Y + 126); };
    card(26, 88, 312, 154, 'Denied today', `${denied}`, '#b3261e'); card(356, 88, 312, 154, 'Granted by accident', `${granted}`, '#2f8f4e'); card(686, 88, 312, 154, 'Still in the queue', queue.toLocaleString('fi-FI').replace(/\s/g, ' '), '#12355f');
    x.fillStyle = '#fff'; x.fillRect(26, 262, W - 52, 288);
    x.fillStyle = '#5a6473'; x.font = '400 24px "Public Sans"'; x.fillText('Latest decision', 54, 306);
    if (last) { x.fillStyle = '#1a2230'; x.font = '700 48px "Public Sans"'; x.fillText(last.name, 54, 376); x.font = '400 29px "Public Sans"'; x.fillStyle = '#5a6473'; x.fillText(`${last.kind} permit`, 54, 420); x.fillStyle = last.ok ? '#b3261e' : '#2f8f4e'; x.font = '800 104px "Barlow Condensed"'; x.textAlign = 'right'; x.fillText(last.ok ? 'DENIED' : 'GRANTED?!', W - 62, 412); x.textAlign = 'left'; }
    else { x.fillStyle = '#9aa3b0'; x.font = '400 40px "Public Sans"'; x.fillText('No decisions yet. Stamp something.', 54, 380); }
    x.fillStyle = '#dfe4ea'; x.fillRect(54, 478, W - 108, 26); x.fillStyle = '#b3261e'; x.fillRect(54, 478, (W - 108) * Math.min(1, denied / 60), 26);
    x.fillStyle = '#5a6473'; x.font = '400 21px "Public Sans"'; x.fillText('Daily refusal target: 60', 54, 532);
    this.st.needsUpdate = true;
  }

  keyboard() {
    const o = new THREE.Group(); const base = new THREE.Mesh(new RoundedBoxGeometry(4.4, 0.12, 1.42, 3, 0.05), std({ color: 0x25272c, roughness: 0.55 })); base.position.y = 0.08; o.add(base);
    const rows = ['` 1 2 3 4 5 6 7 8 9 0 + ´ ⌫:2', '⇥:1.5 Q W E R T Y U I O P Å ¨ ↵:1.5', '⇪:1.75 A S D F G H J K L Ö Ä \' ↵:1.25', '⇧:1.3 < Z X C V B N M , . - ⇧:2.7', 'Ctrl:1.4 Fn:1 ⌘:1.2 Alt:1.2 _:6 Gr:1.2 ☰:1 ←:1 →:1'];
    const [c, x] = canvas(1024, 340); x.fillStyle = '#34373d'; x.fillRect(0, 0, 1024, 340); x.fillStyle = '#dfe3e8'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 25px "Barlow Condensed"';
    const geos = []; const U = 4.2 / 15, D = 1.28 / 5;
    rows.forEach((r, j) => { let u = 0; r.split(' ').forEach((k) => { const [t, ws] = k.split(':'); const w = +(ws || 1); const cx = (u + w / 2) * U - 2.1, cz = (j + 0.5) * D - 0.64;
      const g = new RoundedBoxGeometry(w * U - 0.03, 0.09, D - 0.03, 2, 0.022); const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + cx + 2.1) / 4.2, 1 - (p.getZ(i) + cz + 0.64) / 1.28);
      g.translate(cx, 0.175 - j * 0.004, cz); geos.push(g); if (t !== '_') x.fillText(t, (cx + 2.1) / 4.2 * 1024, (cz + 0.64) / 1.28 * 340); u += w; }); });
    o.add(new THREE.Mesh(mergeGeometries(geos), std({ map: tex(c), roughness: 0.62 })));
    this.add(o, -0.05, -2.52, 0.015, [5.0, 1.95, false, 0.7]);
    const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: 0x25272c, roughness: 0.42 })); mouse.scale.set(0.9, 0.95, 1.55);
    this.add(mouse, 2.95, -2.35, -0.15, [1.0, 1.5, true, 0.7]);
  }

  lamp() {
    const o = new THREE.Group(); const m = std({ color: 0x1d4a3c, roughness: 0.32, metalness: 0.25 }); const br = std({ color: 0xb98a3e, metalness: 1, roughness: 0.28 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.78, 0.14, 48), m); base.position.y = 0.07;
    const rod = (a, b, r = 0.045) => { const d = b.clone().sub(a); const q = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 16), br); q.position.copy(a).addScaledVector(d, 0.5); q.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return q; };
    const A = new THREE.Vector3(0, 0.12, 0), B = new THREE.Vector3(-0.75, 2.15, -0.1), C = new THREE.Vector3(0.75, 3.55, 0.55);
    o.add(base, rod(A, B), rod(B, C)); for (const p of [A, B, C]) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 14), br); s.position.copy(p); o.add(s); }
    const prof = [[0.12, 0.42], [0.2, 0.4], [0.24, 0.2], [0.42, 0.02], [0.62, -0.3], [0.64, -0.34], [0.6, -0.3], [0.4, 0.0]].map((p) => new THREE.Vector2(...p));
    const head = new THREE.Group(); const sh = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), std({ color: 0x1d4a3c, roughness: 0.32, metalness: 0.25, side: THREE.DoubleSide }));
    this.bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 }); const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), this.bulbMat); bulb.position.y = -0.1; this.noShadow.push(bulb, sh);
    head.add(sh, bulb); head.position.copy(C).add(new THREE.Vector3(0.12, -0.12, 0.1)); head.rotation.set(-0.35, 0, 0.42); o.add(head);
    this.add(o, -3.75, -3.35, 0.0, [2.2, 2.2, true, 0.8]);
    const sp = this.lampLight = new THREE.SpotLight(0xffbe7a, 60, 16, 0.82, 0.75, 1.7);
    sp.position.set(-2.75, 3.3, -2.7); sp.target.position.set(-0.4, 0, 0.1); this.group.add(sp, sp.target);
  }

  mug() {
    const o = new THREE.Group(); const [c, x] = canvas(512, 256); x.fillStyle = '#f4f1ea'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#b3261e'; x.textAlign = 'center'; x.font = '800 74px "Barlow Condensed"'; x.font = '800 190px "Barlow Condensed"'; for (const X of [40, 296]) x.fillText('NO.', X + 60, 192);
    const cer = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.1, map: tex(c) }); const plain = new THREE.MeshPhysicalMaterial({ color: 0xf4f1ea, roughness: 0.22, clearcoat: 0.8, side: THREE.DoubleSide });
    const out = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.40, 0.92, 48, 1, true), cer); out.position.y = 0.47;
    const inn = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.05], [0.36, 0.06], [0.385, 0.2], [0.385, 0.92], [0.40, 0.945], [0.42, 0.93]].map((p) => new THREE.Vector2(...p)), 48), plain);
    const cof = new THREE.Mesh(new THREE.CircleGeometry(0.385, 48), new THREE.MeshPhysicalMaterial({ color: 0x1c0d06, roughness: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.25 })); cof.rotation.x = -Math.PI / 2; cof.position.y = 0.76;
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.058, 14, 32, Math.PI), plain); h.position.set(0.405, 0.47, 0); h.rotation.z = -Math.PI / 2;
    o.add(out, inn, cof, h); this.add(o, -2.82, -2.15, 1.15, [1.5, 1.5, true, 0.8]); this.mugObj = o; this.coffee = cof; this.mugBlob = this.noShadow.at(-1); this.mugHome = o.position.clone(); this.mugQuat = o.quaternion.clone();
    // steam
    const [sc, sx] = canvas(128, 128); const g = sx.createRadialGradient(64, 64, 0, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); sx.fillStyle = g; sx.fillRect(0, 0, 128, 128);
    const st = tex(sc); this.steam = Array.from({ length: 6 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, transparent: true, depthWrite: false, opacity: 0 })); s.userData.t = i / 6; this.group.add(s); return s; });
    // coffee ring stain
    const [rc, rx] = canvas(256, 256); rx.strokeStyle = 'rgba(60,28,10,.55)'; rx.lineWidth = 7; rx.beginPath(); rx.arc(128, 128, 104, 0.3, 5.6); rx.stroke(); rx.lineWidth = 2; rx.beginPath(); rx.arc(128, 128, 98, 0, 7); rx.stroke();
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex(rc), transparent: true, depthWrite: false, opacity: 0.55 })); ring.rotation.x = -Math.PI / 2; ring.position.set(3.5, 0.005, -0.25); this.group.add(ring); this.noShadow.push(ring);
  }

  phone() {
    const o = new THREE.Group(); const b = std({ color: 0xcfc8b8, roughness: 0.55 }), k = std({ color: 0x3a3c40, roughness: 0.6 });
    const body = new THREE.Mesh(new RoundedBoxGeometry(1.75, 0.34, 1.9, 4, 0.12), b); body.position.y = 0.24; body.rotation.x = 0.1; o.add(body);
    const hs = new THREE.Group(); const bar = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.24, 1.95, 4, 0.1), b); bar.position.y = 0.16; hs.add(bar); for (const z of [-0.74, 0.74]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.24, 28), b); e.position.set(0, 0.02, z); hs.add(e); } hs.position.set(-0.55, 0.55, 0); hs.rotation.x = 0.1; o.add(hs); this.handset = hs;
    for (let i = 0; i < 12; i++) { const q = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.08, 0.17, 2, 0.03), k); q.position.set(0.02 + (i % 3) * 0.28, 0.45 - ((i / 3 | 0) * 0.026), -0.1 + (i / 3 | 0) * 0.24); q.rotation.x = 0.1; o.add(q); }
    this.phoneLed = new THREE.MeshBasicMaterial({ color: 0x3a0906 }); const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), this.phoneLed); led.position.set(0.7, 0.53, -0.62); o.add(led);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.3), std({ color: 0x7d9477, roughness: 0.3 })); scr.rotation.x = -Math.PI / 2 + 0.1; scr.position.set(0.28, 0.485, -0.52); o.add(scr);
    this.add(o, 4.6, -3.35, -0.35, [2.3, 2.5, false, 0.7]);
  }

  pens() {
    const o = new THREE.Group(); const cup = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.02], [0.33, 0.02], [0.35, 0.05], [0.35, 0.9], [0.32, 0.9], [0.32, 0.1]].map((p) => new THREE.Vector2(...p)), 40), std({ color: 0x2c2f35, metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide })); o.add(cup);
    const cols = [0xd8b23a, 0x1f4fa3, 0xb3261e, 0x23262c, 0x2f8f4e];
    cols.forEach((c, i) => { const p = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.043, 1.35, i ? 16 : 6), std({ color: c, roughness: 0.4 })); b.position.y = 0.7; const t = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.043, 0.12, 12), std({ color: i ? 0xc8ccd2 : 0xe5a7a0, metalness: i ? 0.9 : 0, roughness: 0.3 })); t.position.y = 1.43; p.add(b, t); const a = i * 1.25; p.position.set(Math.cos(a) * 0.1, 0.06, Math.sin(a) * 0.1); p.rotation.set(Math.sin(a) * 0.17, 0, -Math.cos(a) * 0.17); o.add(p); });
    this.add(o, -2.55, -3.75, 0, [1.25, 1.25, true, 0.8]);
  }

  sign() { // the desk counter: days since last approval
    const o = new THREE.Group(); const [c, x] = canvas(640, 360); this.signC = [c, x]; this.signT = tex(c);
    const plate = new THREE.Mesh(new RoundedBoxGeometry(1.9, 1.07, 0.09, 3, 0.04), std({ color: 0xf1c232, roughness: 0.5 })); const face = new THREE.Mesh(new THREE.PlaneGeometry(1.84, 1.02), std({ map: this.signT, roughness: 0.55 })); face.position.z = 0.047;
    const s = new THREE.Group(); s.add(plate, face); s.position.y = 0.56; s.rotation.x = -0.26; o.add(s); const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.04), std({ color: 0x222222, roughness: 0.6 })); leg.position.set(0, 0.42, -0.36); leg.rotation.x = 0.35; o.add(leg);
    this.add(o, -4.35, -1.15, 0.42, [2.2, 0.9, false, 0.7]); this.setSign(412);
  }

  setSign(n) {
    if (this.signN === n) return; this.signN = n; const [, x] = this.signC;
    x.fillStyle = '#f1c232'; x.fillRect(0, 0, 640, 360); x.strokeStyle = '#1b1b1b'; x.lineWidth = 10; x.strokeRect(16, 16, 608, 328); x.fillStyle = '#1b1b1b'; x.textAlign = 'center';
    x.fillRect(200, 44, 240, 156); x.fillStyle = '#fff'; x.font = '800 156px "Barlow Condensed"'; x.fillText(`${n}`, 320, 176); x.fillStyle = '#1b1b1b'; x.font = '800 56px "Barlow Condensed"'; x.fillText('DAYS SINCE THE LAST', 320, 262); x.fillText('APPROVED PERMIT', 320, 318); this.signT.needsUpdate = true;
  }

  plant() { // a cactus: low maintenance, like the service
    const o = new THREE.Group(); const pot = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.02], [0.36, 0.02], [0.48, 0.62], [0.52, 0.62], [0.52, 0.74], [0.45, 0.74], [0.42, 0.62], [0, 0.6]].map((p) => new THREE.Vector2(...p)), 40), std({ color: 0xa9573a, roughness: 0.85 })); o.add(pot);
    const mat = std({ color: 0x3f6f3f, roughness: 0.7 }); const spines = [];
    const body = (h, r, X, Y, Z, rz) => { const g = new THREE.SphereGeometry(1, 72, 32); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const k = 1 + 0.1 * Math.cos(a * 12); p.setXYZ(i, p.getX(i) * r * k, p.getY(i) * h, p.getZ(i) * r * k); } g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.position.set(X, Y, Z); m.rotation.z = rz; o.add(m); m.updateMatrix(); for (let a = 0; a < 12; a++) for (let j = 1; j < 9; j++) { const an = a * Math.PI / 6, t = -0.9 + j * 0.22, rr = Math.sqrt(Math.max(0, 1 - t * t)) * r * 1.1; spines.push(new THREE.Vector3(Math.cos(an) * rr, t * h, Math.sin(an) * rr).applyMatrix4(m.matrix), new THREE.Vector3(Math.cos(an) * (rr + 0.09), t * h + 0.03, Math.sin(an) * (rr + 0.09)).applyMatrix4(m.matrix)); } };
    body(0.75, 0.33, 0, 1.3, 0, 0.05); body(0.33, 0.17, 0.4, 1.45, 0.05, -0.55); body(0.27, 0.15, -0.36, 1.75, 0, 0.6);
    o.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(spines), new THREE.LineBasicMaterial({ color: 0xe8e2c8, transparent: true, opacity: 0.7 })));
    this.add(o, -5.6, -3.4, 0, [1.7, 1.7, true, 0.8]);
  }

  tray() {
    const o = new THREE.Group(); const m = std({ color: 0x3a3d43, roughness: 0.6, metalness: 0.4 }); const r = rng(3);
    for (let l = 0; l < 2; l++) { const b = new THREE.Mesh(new RoundedBoxGeometry(2.4, 0.05, 3.1, 2, 0.02), m); b.position.y = 0.1 + l * 0.75; o.add(b); for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 3.1), m); w.position.set(s * 1.18, 0.22 + l * 0.75, 0); o.add(w); const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.8, 0.1), m); leg.position.set(s * 1.18, 0.45, -1.4); if (!l) o.add(leg); }
      for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.02, 2.9), std({ color: new THREE.Color().setScalar(0.82 + r() * 0.12), roughness: 0.9 })); p.position.set((r() - 0.5) * 0.12, 0.14 + l * 0.75 + i * 0.024, (r() - 0.5) * 0.15); p.rotation.y = (r() - 0.5) * 0.06; o.add(p); } }
    this.add(o, 6.9, -2.2, -0.12, [3, 3.7, false, 0.8]);
  }

  misc() {
    // stapler, paper clips, crumpled paper
    const st = new THREE.Group(); const red = new THREE.MeshPhysicalMaterial({ color: 0x8e1b16, roughness: 0.3, clearcoat: 0.6 }), steel = std({ color: 0xc6cad0, metalness: 1, roughness: 0.3 });
    const b = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.09, 1.5, 3, 0.04), red); b.position.y = 0.05; const mid = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.12, 1.35, 3, 0.03), steel); mid.position.set(0, 0.22, 0); mid.rotation.x = 0.07; const t = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.17, 1.45, 4, 0.07), red); t.position.set(0, 0.35, 0); t.rotation.x = 0.1; st.add(b, mid, t);
    this.add(st, 4.75, 0.5, 0.7, [0.8, 1.9, false, 0.7]);
    const cg = (() => { const pts = [[0, 0], [0, 0.26], [0.07, 0.32], [0.14, 0.26], [0.14, -0.05], [0.09, -0.1], [0.04, -0.05], [0.04, 0.2]].map((p) => new THREE.Vector3(p[0], 0.018, p[1])); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.011, 6); })(); const r = rng(8);
    for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(cg, steel); c.scale.setScalar(0.72); this.add(c, 3.3 + r() * 0.9, 0.4 + r() * 0.7, r() * 6); }
    const cr = (X, Z, s, seed) => { const g = new THREE.IcosahedronGeometry(s, 4); const p = g.attributes.position; const v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 17 / s * 0.4 + seed) * Math.sin(v.y * 13 / s * 0.4 + seed * 2) + Math.abs(Math.sin(v.z * 19 / s * 0.4 + v.x * 9)) * 0.8; v.multiplyScalar(1 + n * 0.16); p.setXYZ(i, v.x, v.y * 0.85, v.z); } g.computeVertexNormals(); const m = new THREE.Mesh(g, std({ color: 0xe9e6de, roughness: 0.95, flatShading: true })); m.position.y = s * 0.78; this.add(m, X, Z, 0, [s * 3.2, s * 3.2, true, 0.7]); };
    cr(-4.7, 0.75, 0.36, 1); cr(-5.5, 0.2, 0.3, 4);
  }

  update(t, dt) {
    const mp = this.mugObj.position; const still = Math.max(0, 1 - mp.distanceTo(this.mugHome) * 2.5); this.mugBlob.material.opacity = 0.8 * Math.max(0, 1 - (mp.y - this.mugHome.y) * 1.6);
    for (const s of this.steam) { s.userData.t = (s.userData.t + dt * 0.16) % 1; const k = s.userData.t; s.position.set(this.mugHome.x + Math.sin(k * 6 + t * 0.5) * 0.12 * k, 0.85 + k * 1.5, this.mugHome.z + Math.cos(k * 5) * 0.08); s.scale.setScalar(0.35 + k * 0.7); s.material.opacity = 0.17 * still * Math.sin(k * Math.PI); s.material.rotation = k * 2 + s.id; }
  }
}

// --- the room behind, rendered small and blurred for depth of field ---
export class Room {
  constructor(renderer) {
    this.r = renderer; const s = this.scene = new THREE.Scene(); const B = (w, h, d, m, x, y, z, ry = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.rotation.y = ry; s.add(q); return q; };
    const L = (c) => new THREE.MeshLambertMaterial({ color: c });
    this.amb = new THREE.HemisphereLight(0xdfe8f5, 0x5a4a3c, 1.4); this.win = new THREE.DirectionalLight(0xdbe8ff, 1.6); this.win.position.set(-3, 5, 6); s.add(this.amb, this.win);
    B(60, 24, 0.3, L(0xc9c6bd), 0, 5, -20); B(60, 0.4, 40, L(0x6d6f73), 0, -7.4, -18); B(0.3, 24, 40, L(0xbab8b0), 17, 5, -10); B(0.3, 24, 40, L(0xbab8b0), -19, 5, -10);
    // window with a wintry view
    const [c, x] = canvas(1024, 640); const g = x.createLinearGradient(0, 0, 0, 640); g.addColorStop(0, '#aebfd3'); g.addColorStop(0.55, '#dfe5ea'); g.addColorStop(1, '#f1f3f4'); x.fillStyle = g; x.fillRect(0, 0, 1024, 640); const r = rng(21);
    x.fillStyle = '#9aa7b5'; for (let i = 0; i < 9; i++) { const w = 70 + r() * 90, h = 130 + r() * 190, X = i * 120 - 30; x.fillStyle = `rgb(${130 + r() * 30},${140 + r() * 25},${155 + r() * 20})`; x.fillRect(X, 430 - h, w, h); x.fillStyle = 'rgba(255,214,140,.9)'; for (let a = 0; a < w / 20 - 1; a++) for (let b = 0; b < h / 26 - 1; b++) if (r() > 0.55) x.fillRect(X + 8 + a * 20, 440 - h + b * 26, 9, 12); }
    x.fillStyle = '#f4f7f9'; x.fillRect(0, 425, 1024, 215); for (let i = 0; i < 26; i++) { const X = r() * 1024, h = 130 + r() * 200, b = 440 + r() * 60; x.fillStyle = `rgb(${38 + r() * 22},${58 + r() * 22},${54 + r() * 16})`; for (let k = 0; k < 5; k++) { x.beginPath(); x.moveTo(X, b - h + k * h * 0.13); x.lineTo(X - 14 - k * 9, b - h * 0.62 + k * h * 0.16); x.lineTo(X + 14 + k * 9, b - h * 0.62 + k * h * 0.16); x.fill(); } x.fillStyle = 'rgba(245,249,252,.75)'; x.beginPath(); x.moveTo(X, b - h); x.lineTo(X - 9, b - h * 0.8); x.lineTo(X + 7, b - h * 0.82); x.fill(); }
    this.view = new THREE.MeshBasicMaterial({ map: tex(c) }); const v = new THREE.Mesh(new THREE.PlaneGeometry(17, 10.5), this.view); v.position.set(-6.5, 1.2, -19.8); s.add(v);
    const fr = L(0xf0efe9); for (const X of [-15, -9.4, -3.6, 2]) B(0.35, 10.6, 0.4, fr, X, 1.2, -19.6); B(17.4, 0.4, 0.9, fr, -6.5, -4.1, -19.4);
    const bl = L(0xd9d6cc); for (let i = 0; i < 9; i++) B(16.8, 0.22, 0.12, bl, -6.5, 6.3 - i * 0.3, -19.3);
    // binder shelves
    const wood = L(0x8a6242); B(11, 0.25, 1.8, wood, 9, -2, -18.8); const pal = [0x1f3e6b, 0x9c2a22, 0x2a2c30, 0x3e6b4a, 0xc9a13a, 0x51607a, 0x8f8f8f, 0x1f3e6b];
    for (let l = 0; l < 5; l++) { const y = -4.6 + l * 2.7; B(11, 0.22, 1.8, wood, 9, y, -18.8); let X = 3.8; while (X < 14.2) { const w = 0.5 + r() * 0.35; if (r() > 0.1) { B(w * 0.93, 2 + r() * 0.25, 1.4, L(pal[r() * 8 | 0]), X, y + 1.15, -18.7, 0); B(w * 0.5, 0.7, 0.02, L(0xeeeeea), X, y + 1.35, -17.98); } X += w; } } B(0.25, 13.5, 1.8, wood, 3.4, 0.8, -18.8); B(0.25, 13.5, 1.8, wood, 14.6, 0.8, -18.8);
    // colleagues: low partitions, monitors and heads bent over desks
    const cloth = L(0x5d6f80); B(7, 3.2, 0.3, cloth, -9.5, -3.7, -12.5); B(7, 3.2, 0.3, cloth, 8.6, -3.7, -13.5);
    this.heads = []; for (const [X, Z, h, k, sk] of [[-6.4, -14, 0x2a1c14, 0x7c8da3, 0xd9a988], [7.2, -15, 0x8a8580, 0x84525a, 0xe0b596]]) { const p = new THREE.Group(); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 16), L(sk)); hd.scale.y = 1.2; const hr = new THREE.Mesh(new THREE.SphereGeometry(1.02, 20, 16), L(h)); hr.position.set(0, 0.35, -0.25); hr.scale.y = 1.1; const bd = new THREE.Mesh(new THREE.SphereGeometry(2, 20, 16), L(k)); bd.scale.set(1.05, 1.1, 0.6); bd.position.y = -2.9; p.add(hd, hr, bd); p.position.set(X, -0.2, Z); s.add(p); this.heads.push(p); }
    this.glow = []; for (const [X, Z] of [[-9.8, -12.8], [9.6, -14.2]]) { B(3.2, 2, 0.2, L(0x22252a), X, -1.1, Z); }
    // exit sign, clock, ceiling lights
    const ex = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.9), new THREE.MeshBasicMaterial({ color: 0x24b25c })); ex.position.set(3.0, 9.3, -19); s.add(ex);
    B(60, 0.3, 40, L(0xe4e2dc), 0, 14, -16); this.tubes = new THREE.MeshBasicMaterial({ color: 0xfff6e6 }); for (const X of [-9, 0, 9]) for (const Z of [-10, -16]) B(4.6, 0.1, 1, this.tubes, X, 13.8, Z);
    // blur chain
    const o = { type: THREE.HalfFloatType, depthBuffer: true }; this.a = new THREE.WebGLRenderTarget(4, 4, { ...o, samples: 0 }); this.b = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false }); this.c = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false });
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D t;uniform vec2 d;void main(){vec4 s=vec4(0.);float w=0.;for(int i=-7;i<=7;i++){float f=float(i)/7.;float k=1.-.55*f*f;s+=texture2D(t,clamp(u+d*f,0.,1.))*k;w+=k;}gl_FragColor=s/w;}' }));
    this.qs = new THREE.Scene(); this.qs.add(this.q); this.q.frustumCulled = false; this.qc = new THREE.Camera();
  }

  resize(w, h) { const H = 420, W = Math.max(64, Math.round(H * w / h)); for (const t of [this.a, this.b, this.c]) t.setSize(W, H); this.asp = w / h; }

  // day: 0 at 08:00, 1 at 16:00. A Finnish winter day begins and ends in the dark.
  setDay(day) {
    const sun = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, day * 0.94 + 0.05))), 0.8); this.sun = sun;
    const dusk = new THREE.Color(0x3d5688), noon = new THREE.Color(0xffffff); this.view.color.copy(dusk).lerp(noon, sun).multiplyScalar(0.55 + 1.25 * sun);
    this.win.intensity = 0.5 + 2.2 * sun; this.amb.intensity = 1.5 + 1.3 * sun;
  }

  render(cam, t) {
    const r = this.r; this.heads.forEach((h, i) => { h.position.y = -0.2 + Math.sin(t * 0.7 + i * 2) * 0.08; h.rotation.y = Math.sin(t * 0.3 + i) * 0.4; });
    const tm = r.toneMapping, sh = r.shadowMap.autoUpdate; r.toneMapping = THREE.NoToneMapping; r.shadowMap.autoUpdate = false;
    r.setRenderTarget(this.a); r.clear(); r.render(this.scene, cam);
    const u = this.q.material.uniforms; let src = this.a; const R = 0.0085;
    for (const [dx, dy, dst] of [[R / this.asp, 0, this.b], [0, R, this.c], [R * 0.7 / this.asp, R * 0.7, this.b], [-R * 0.7 / this.asp, R * 0.7, this.c]]) { u.t.value = src.texture; u.d.value.set(dx, dy); r.setRenderTarget(dst); r.render(this.qs, this.qc); src = dst; }
    r.setRenderTarget(null); r.toneMapping = tm; r.shadowMap.autoUpdate = sh;
    return this.c.texture;
  }
}

// The big DENIED stamp and its ink pad.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { canvas } from './textures.js';
import { STAMP_W, STAMP_H } from './paper.js';

export function buildStamp(woodTex) {
  const g = new THREE.Group();
  const wood = new THREE.MeshPhysicalMaterial({ color: 0xc98a5a, map: woodTex, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.18 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd2a653, metalness: 1, roughness: 0.27 });
  const rub = new THREE.Mesh(new RoundedBoxGeometry(STAMP_W, 0.07, STAMP_H, 2, 0.015), new THREE.MeshStandardMaterial({ color: 0x7c1210, roughness: 0.5 })); rub.position.y = 0.035;
  const block = new THREE.Mesh(new RoundedBoxGeometry(STAMP_W + 0.1, 0.27, STAMP_H + 0.1, 4, 0.045), wood); block.position.y = 0.2;
  const rim = new THREE.Mesh(new RoundedBoxGeometry(STAMP_W + 0.12, 0.035, STAMP_H + 0.12, 3, 0.012), brass); rim.position.y = 0.085;
  // engraved plates on the front and the top
  const [c, x] = canvas(768, 192); const gr = x.createLinearGradient(0, 0, 768, 192); gr.addColorStop(0, '#e6c072'); gr.addColorStop(0.5, '#f6dfa0'); gr.addColorStop(1, '#c99c48'); x.fillStyle = gr; x.fillRect(0, 0, 768, 192);
  x.strokeStyle = '#6b4a14'; x.lineWidth = 5; x.strokeRect(12, 12, 744, 168); x.fillStyle = '#7c1210'; x.textAlign = 'center'; x.font = '800 172px "Barlow Condensed"'; x.fillText('DENIED', 384, 154, 700);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const pm = new THREE.MeshStandardMaterial({ map: t, metalness: 0.55, roughness: 0.35 });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(0.80, 0.2), pm); front.position.set(0, 0.205, (STAMP_H + 0.1) / 2 + 0.002);
  const prof = [[0, 0.33], [0.25, 0.33], [0.26, 0.38], [0.17, 0.44], [0.13, 0.54], [0.15, 0.68], [0.185, 0.85], [0.195, 1.05], [0.185, 1.25], [0.155, 1.4], [0.17, 1.47], [0.235, 1.56], [0.25, 1.66], [0.2, 1.77], [0.1, 1.825], [0, 1.835]].map((p) => new THREE.Vector2(...p));
  const spline = new THREE.SplineCurve(prof).getPoints(70); const handle = new THREE.Mesh(new THREE.LatheGeometry(spline, 40), new THREE.MeshPhysicalMaterial({ color: 0x5a1b14, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.028, 12, 40), brass); ring.rotation.x = Math.PI / 2; ring.position.y = 0.465;
  g.add(rub, block, rim, front, handle, ring); g.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  return g;
}

export function buildPad() {
  const g = new THREE.Group(); const tin = new THREE.MeshStandardMaterial({ color: 0x23262b, metalness: 0.6, roughness: 0.38 });
  const base = new THREE.Mesh(new RoundedBoxGeometry(1.62, 0.12, 0.96, 3, 0.05), tin); base.position.y = 0.06;
  const [c, x] = canvas(256, 160); for (let j = 0; j < 160; j++) for (let i = 0; i < 256; i++) { const v = 0.75 + Math.random() * 0.25; x.fillStyle = `rgb(${125 * v | 0},${10 * v | 0},${14 * v | 0})`; x.fillRect(i, j, 1, 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const pad = new THREE.Mesh(new RoundedBoxGeometry(1.42, 0.05, 0.76, 3, 0.02), new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.4 })); pad.position.y = 0.13;
  const lid = new THREE.Mesh(new RoundedBoxGeometry(1.62, 0.07, 0.96, 3, 0.03), tin); lid.position.set(0, 0.52, -0.66); lid.rotation.x = 1.2;
  const [lc, lx] = canvas(256, 150); lx.fillStyle = '#c9b078'; lx.fillRect(0, 0, 256, 150); lx.fillStyle = '#7c1210'; lx.font = '800 58px "Barlow Condensed"'; lx.textAlign = 'center'; lx.fillText('NO. 1 RED', 128, 72); lx.font = '600 28px "Barlow Condensed"'; lx.fillStyle = '#222'; lx.fillText('PERMANENT INK', 128, 114);
  const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace; const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.55), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.6 })); lab.position.set(0, 0.037, 0); lab.rotation.x = -Math.PI / 2; lid.add(lab);
  g.add(base, pad, lid); g.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return g;
}

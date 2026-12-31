// Procedural textures drawn to canvases at start-up.
import * as THREE from 'three';

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

let fab;
export function fabricTexture() {
  if (fab) return fab;
  const [c, x] = canvas(256, 256); const d = x.createImageData(256, 256); const r = rng(5);
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
    const tw = ((i + j) % 8) / 8; // twill
    const v = 178 + 60 * Math.sin(tw * Math.PI) + (r() - 0.5) * 50;
    const k = (j * 256 + i) * 4; d.data[k] = d.data[k + 1] = d.data[k + 2] = v; d.data[k + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  fab = new THREE.CanvasTexture(c); fab.wrapS = fab.wrapT = THREE.RepeatWrapping; fab.anisotropy = 4; fab.colorSpace = THREE.SRGBColorSpace;
  return fab;
}

function noise2(seed) {
  const r = rng(seed); const p = new Float32Array(65536); for (let i = 0; i < 65536; i++) p[i] = r();
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const g = (a, b) => p[((b & 255) << 8) | (a & 255)];
    return (g(xi, yi) * (1 - fx) + g(xi + 1, yi) * fx) * (1 - fy) + (g(xi, yi + 1) * (1 - fx) + g(xi + 1, yi + 1) * fx) * fy;
  };
}

// Oak veneer: colour map and a combined bump (r) / roughness (g) map.
export function woodTextures(w = 1536, h = 768, dark = [116, 84, 56], light = [186, 146, 104]) {
  const n = noise2(11); const [c, x] = canvas(w, h), [c2, x2] = canvas(w, h);
  const a = x.createImageData(w, h), b = x2.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = i / w, v = j / h;
    const board = Math.floor(v * 3); const vv = v * 3 - board; const o = board * 37.7;
    const bend = n(u * 3 + o, v * 5 + o) * 1.4 + n(u * 9 + o, v * 12) * 0.3;
    const cath = Math.abs(vv - 0.5) * 2 + bend * 0.55 + (u - 0.5) * (u - 0.5) * 0.8;
    const ring = 0.5 + 0.5 * Math.sin(cath * 34 + n(u * 14 + o, v * 60) * 1.5);
    const fibre = n(u * 26 + o, v * 420) * 0.6 + n(u * 70, v * 700 + o) * 0.4;
    const pore = Math.max(0, n(u * 60 + o * 3, v * 760) - 0.72) * 3.4;
    const seam = Math.min(1, Math.min(vv, 1 - vv) * 160);
    let t = 0.30 + ring * 0.30 + fibre * 0.28 + (n(u * 2 + o * 2, v * 2) - 0.5) * 0.3 + (board % 2) * 0.05;
    t = Math.max(0, Math.min(1, t - pore * 0.4)) * (0.55 + 0.45 * seam);
    const k = (j * w + i) * 4;
    for (let q = 0; q < 3; q++) a.data[k + q] = dark[q] + (light[q] - dark[q]) * t;
    a.data[k + 3] = b.data[k + 3] = 255;
    b.data[k] = 150 + fibre * 60 - pore * 120 - (1 - seam) * 120;
    b.data[k + 1] = 105 + (1 - fibre) * 45 + pore * 60 + (n(u * 5, v * 4) - 0.5) * 60;
  }
  x.putImageData(a, 0, 0); x2.putImageData(b, 0, 0);
  const map = new THREE.CanvasTexture(c), detail = new THREE.CanvasTexture(c2);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, detail]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  return { map, detail };
}

// Soft dark blob used as contact shadow. sx, sy: solid fraction of the quad.
export function contactTexture(sx = 0.6, sy = 0.6, round = false) {
  const [c, x] = canvas(128, 128); const d = x.createImageData(128, 128);
  for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
    const u = Math.abs(i / 127 * 2 - 1), v = Math.abs(j / 127 * 2 - 1);
    const dx = Math.max(0, (u - sx) / (1 - sx)), dy = Math.max(0, (v - sy) / (1 - sy));
    const r = round ? Math.max(0, (Math.hypot(u, v) - sx) / (1 - sx)) : Math.hypot(dx, dy);
    const s = Math.max(0, 1 - r);
    d.data[(j * 128 + i) * 4 + 3] = 255 * s * s * (3 - 2 * s) * (0.35 + 0.65 * s);
  }
  x.putImageData(d, 0, 0);
  return new THREE.CanvasTexture(c);
}

// The rubber stamp print. White ink coverage in the alpha channel (stored in r).
export function stampMask() {
  const W = 1024, H = 416; const [c, x] = canvas(W, H); const n = noise2(77), r = rng(9);
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  x.strokeStyle = x.fillStyle = '#fff'; x.lineJoin = 'round';
  x.lineWidth = 22; x.strokeRect(26, 26, W - 52, H - 52);
  x.lineWidth = 6; x.strokeRect(52, 52, W - 104, H - 104);
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.save(); x.translate(W / 2, 312); x.scale(1.13, 1); x.font = '800 312px "Barlow Condensed"'; x.fillText('DENIED', 0, 0, 770); x.restore();
  const d = x.getImageData(0, 0, W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = (j * W + i) * 4;
    const m = n(i * 0.012, j * 0.012) * 0.55 + n(i * 0.06, j * 0.06) * 0.3 + n(i * 0.35, j * 0.35) * 0.15;
    let v = d.data[k] / 255;
    v *= Math.min(1, Math.max(0, 2.0 - Math.pow(m, 1.6) * 2.3)) * (0.86 + 0.14 * r());
    if (n(i * 0.5 + 9, j * 0.5) > 0.93) v *= 0.35;
    d.data[k] = d.data[k + 1] = d.data[k + 2] = v * 255;
  }
  x.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import handR from '../assets/hand-right.glb';
import handL from '../assets/hand-left.glb';
import envFile from '../assets/office-light.exr';
import { stampMask, woodTextures, canvas } from './textures.js';
import { drawForm, FORM_COUNT, PH, PW } from './forms.js';
import { Sheet, Stack } from './paper.js';
import { Desk, Room, contact } from './office.js';
import { buildStamp, buildPad } from './stamp.js';
import { Hand, lerpPose } from './hands.js';
import { Streaker, Elephant } from './visitors.js';
import { Sound } from './audio.js';

// ---------------------------------------------------------------- tuning
const SHIFT = 120;                    // seconds of play for 08:00 - 16:00
const PERIOD = [2.75, 1.0];          // seconds per form, start and end of shift
const TIRED = 20, TIRED_PERIOD = 3.8, TIRED_SPEED = 2.0; // the slump after the elephant: seconds to the bottom, and the pace there
const SPEED = [2.0, 4.2];             // stamp sweep speed
const PILE = 15;                      // forms in a pile
const PILE_X = 0, OUT_X = -2.36;
const PAD = new THREE.Vector3(2.12, 0.15, 0.62);
const HOVER = 0.62;                   // stamp height above the paper while sweeping
const HIT = { perfect: 0.085, good: 0.2, ok: 0.38 };

// Perfect stamps in a row load a burst: after two the next press stamps twice, then three times...
const BURST_MAX = 5, BURST_POINTS = 50, HOP = 0.115;
const BURST_NAMES = ['', '', 'Double stamp', 'Triple stamp', 'Quadruple stamp', 'Quintuple stamp'];
const BURST_AT = [[0.13, -0.36, -0.13], [-0.14, 0.36, 0.15], [0.12, -0.71, 0.10], [-0.06, 0.71, -0.12]]; // x, z, turn from the first stamp

const $ = (id) => document.getElementById(id);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const sstep = (a, b, x) => ease(clamp((x - a) / (b - a)));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- hand poses
const GRIP = { index: [0, 56, 82, 48, 0], middle: [0, 60, 84, 48, 0], ring: [3, 63, 84, 48, 0], pinky: [6, 66, 80, 46, 0], thumb: [[-14, 14, 0], [-22, 0, 0], [-34, 0, 0]] };
const PINCH = { index: [0, 12, 14, 4, 3], middle: [0, 14, 15, 4, 0], ring: [0, 18, 18, 8, -2], pinky: [0, 22, 24, 12, -6], thumb: [[-22, 22, 0], [-12, 0, 0], [-8, 0, 0]] };
const OPEN = { index: [0, 8, 14, 8, 4], middle: [0, 10, 16, 8, 0], ring: [0, 14, 18, 10, -2], pinky: [0, 16, 22, 12, -7], thumb: [[-4, 6, 0], [-4, 0, 0], [-4, 0, 0]] };

const CUP = { index: [0, 30, 42, 24, 3], middle: [0, 30, 42, 24, 0], ring: [0, 30, 42, 24, -2], pinky: [0, 34, 46, 28, -5], thumb: [[0, -34, 0], [-6, 0, 0], [-14, 0, 0]] };

const sound = new Sound();
let renderer, scene, camera, room, desk, key, stampRig, right, left, stampShadow;
let sheets = [], textures = [], forms = [], pile, out, outShadow, dust, mobile, quality = 1;
const visitors = [];
const drops = [], stains = []; let dropMesh, stainN = 0;
const G = window.__migri = { mode: 'load' };

// ---------------------------------------------------------------- set-up
async function boot() {
  mobile = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
  await Promise.all(['800 40px "Barlow Condensed"', '600 40px "Barlow Condensed"', '400 20px "Public Sans"', '700 20px "Public Sans"', '800 20px "Public Sans"', '400 20px "Courier Prime"', '500 20px Caveat', '600 20px Caveat', '700 20px Caveat', '400 20px "Homemade Apple"'].map((f) => document.fonts.load(f, 'DENIED Åä')));
  const step = async (n) => { $('bar').style.width = `${n}%`; await new Promise((r) => setTimeout(r, 0)); };
  await step(8);
  renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.84;
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(56, 1, 0.1, 80);

  const bytes = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  const ex = new EXRLoader().parse(bytes(envFile)); const et = new THREE.DataTexture(ex.data, ex.width, ex.height, ex.format, ex.type);
  et.mapping = THREE.EquirectangularReflectionMapping; et.colorSpace = THREE.LinearSRGBColorSpace; et.minFilter = et.magFilter = THREE.LinearFilter; et.flipY = false; et.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(et).texture; pm.dispose(); et.dispose();
  await step(20);
  desk = new Desk(); scene.add(desk.group); await step(45);
  room = new Room(renderer); await step(52);

  key = new THREE.DirectionalLight(0xe6eeff, 2); key.position.set(-6.5, 9, -5.5); key.castShadow = true;
  key.shadow.mapSize.setScalar(mobile ? 2048 : 3072); Object.assign(key.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: 1, far: 24 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = 5; scene.add(key, key.target);
  const lamp = desk.lampLight; lamp.castShadow = true; lamp.shadow.mapSize.setScalar(1024); lamp.shadow.camera.near = 0.6; lamp.shadow.bias = -0.0006; lamp.shadow.normalBias = 0.015; lamp.shadow.radius = 6;

  // forms
  const mask = stampMask();
  for (let i = 0; i < FORM_COUNT; i++) {
    const f = drawForm(i, mobile ? 0.8 : 1); const t = new THREE.CanvasTexture(f.canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    renderer.initTexture(t); f.canvas.width = f.canvas.height = 1; f.canvas = null; // the GPU has its copy
     forms.push(f); textures.push(t);
    if (i % 3 === 2) await step(55 + i * 2);
  }
  for (let i = 0; i < 6; i++) { const s = new Sheet(mask); scene.add(s.mesh); sheets.push(s); }
  pile = new Stack(PILE + 2, PILE_X, 0); out = new Stack(160, OUT_X, 0.02, 0.8); scene.add(pile.group, out.group);
  pile.shadow = contact(2.62, 3.5, false, 0.75); scene.add(pile.shadow);
  outShadow = contact(2.62, 3.5, false, 0.75); outShadow.position.x = OUT_X; outShadow.material.opacity = 0; scene.add(outShadow);

  // hands and stamp
  const parse = (b) => new Promise((ok, no) => new GLTFLoader().parse(bytes(b), '', ok, no));
  const [gr, gl] = await Promise.all([parse(handR), parse(handL)]);
  const o = { renderer, texSize: mobile ? 768 : 1024 };
  right = new Hand(gr, false, o); left = new Hand(gl, true, { ...o, watch: true }); scene.add(right.root, left.root);
  right.setPose(GRIP); right.rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.10, 0.50, -1.36));
  left.group.rotation.set(-0.22, -0.16, 0.10); left.setPose(PINCH); left.paperQ = left.group.quaternion.clone();
  left.group.updateMatrixWorld(true); left.tip = left.jointPos('index-finger-tip').add(left.jointPos('middle-finger-tip')).multiplyScalar(0.5);
  await step(90);
  stampRig = new THREE.Group(); stampRig.add(buildStamp(woodTextures(256, 256, [120, 70, 40], [190, 130, 84]).map)); scene.add(stampRig);
  stampRig.glow = []; stampRig.traverse((m) => { if (m.isMesh && !stampRig.glow.includes(m.material)) { m.material.emissive.setHex(0xffa626); m.material.emissiveIntensity = 0; stampRig.glow.push(m.material); } });
  const padObj = buildPad(); padObj.position.set(PAD.x, 0, PAD.z); scene.add(padObj); const pc = contact(2.1, 1.4, false, 0.7); pc.position.set(PAD.x, 0.004, PAD.z); scene.add(pc);
  stampShadow = contact(1.75, 1.0, false, 0.5); stampShadow.material.depthTest = true; stampShadow.renderOrder = 3; scene.add(stampShadow);

  // dust kicked up by falling piles
  const [dc, dx] = canvas(64, 64); const dg = dx.createRadialGradient(32, 32, 0, 32, 32, 32); dg.addColorStop(0, 'rgba(255,250,240,1)'); dg.addColorStop(1, 'rgba(255,250,240,0)'); dx.fillStyle = dg; dx.fillRect(0, 0, 64, 64); const dt = new THREE.CanvasTexture(dc);
  dust = Array.from({ length: 34 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dt, transparent: true, depthWrite: false, opacity: 0, color: 0xd8cfc0 })); s.visible = false; scene.add(s); return s; });

  makeSpills();
  for (const [K, at, dur, dir] of [[Streaker, 0.60, 7, 1], [Elephant, 0.75, 9, -1]]) { const v = new K(); scene.add(v.group); visitors.push({ v, at, dur, dir }); }
  addEventListener('resize', resize); resize(); reset(); step1(0);
  renderer.compile(scene, camera); await step(100);
  G.mode = 'title'; document.body.dataset.mode = 'title'; best();
  if (!G.manual) requestAnimationFrame(loop);
}

let lookAt = V(0, 0, 0); let camBase = V(0, 0, 0);
function resize() {
  const w = innerWidth, h = innerHeight, a = w / h;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * quality); renderer.setSize(w, h, false);
  camera.aspect = a; camBase = V(0.06, 4.75, 3.75); const dist = Math.hypot(4.75, 3.75);
  const need = 2 * Math.atan(2.85 / dist / a) * 180 / Math.PI; const fov = clamp(Math.max(54, need), 54, 92); camera.fov = fov;
  const pitch = Math.max(27, 67 - fov / 2) * Math.PI / 180; lookAt = V(camBase.x, camBase.y - Math.sin(pitch) * 6, camBase.z - Math.cos(pitch) * 6);
  camera.position.copy(camBase); camera.lookAt(lookAt); camera.updateProjectionMatrix(); room.resize(w, h); G.bgAge = 9;
  MOUTH.lerpVectors(V(-1.08, 2.95, 2.15), V(-1.62, 2.95, 1.75), clamp((a - 0.5) / 0.9)); // keep the sip in view on tall screens
}

// ---------------------------------------------------------------- game state
let deck = [];
function nextForm() { if (!deck.length) { deck = forms.map((_, i) => i).sort(() => Math.random() - 0.5); if (deck.at(-1) === G.lastForm) deck.reverse(); } return (G.lastForm = deck.pop()); }

function reset() {
  desk.mugObj.position.copy(desk.mugHome); desk.mugObj.quaternion.copy(desk.mugQuat);
  desk.monitorHead.rotation.set(0, 0, 0); desk.screenMat.color.setScalar(0.95); desk.monitorLight.intensity = 1.6; if (shardMesh) shardMesh.visible = false; right.setPose(GRIP);
  visitors.forEach((q) => { q.v.group.visible = false; });
  drops.forEach((d) => { d.live = false; }); stains.forEach((s) => { s.visible = false; });
  Object.assign(G, {
    tiredT: 0, drowsy: 0, lid: 0, nod: 0, visit: null, visited: 0, sinceMood: 1, slosh: 0, sloshT: 0, time: 0, t: G.t || 0, score: 0, streak: 0, bestStreak: 0, perfects: 0, extra: 0, denied: 0, granted: 0, perfect: 0, queue: 14302, shake: 0, bgAge: 9,
    clock: 0, blocked: false, buffered: false, ending: 0, fall: null, last: null, sign: 412,
    R: { state: 'rest', t: 0, pos: PAD.clone(), lean: 0, vx: 0, dir: -1, tilt: 0, yaw: 0, burst: 0, hops: 0 }, L: { phase: 'wait', t: 0, grip: V(0, 0, 0), open: 0 },
  });
  sheets.forEach((s) => { s.mesh.visible = false; s.busy = false; }); out.items = []; out.rebuild(); outShadow.material.opacity = 0; G.outTops = []; G.moving = null; pile.items = []; G.top = null;
  fillPile(); G.L.grip.copy(gripOf(G.top));
  G.dayN = -1; hud(true); desk.setSign(412); refreshScreen();
}

function takeSheet() { const s = sheets.find((q) => !q.busy); s.busy = true; return s; }
function showTop() {
  const it = pile.items.at(-1); if (!it) { G.top = null; return; }
  const s = takeSheet(), f = nextForm(); s.assign(textures[f], forms[f]); s.item = it;
  s.mesh.position.set(pile.x + it.dx, pile.height() + 0.002 + pile.group.position.y, pile.z + it.dz); s.mesh.rotation.y = it.r; G.top = s; s.mesh.updateMatrixWorld();
}
function fillPile() { pile.items = Array.from({ length: PILE }, () => Stack.jitter(0.055)); pile.group.position.y = 0; pile.rebuild(); showTop(); }

const GX = -0.42, GZ = PH / 2 - 0.13;
function gripOf(s, v = V(0, 0, 0)) { if (!s) return v.set(PILE_X + GX, 0.05, GZ); return s.mesh.localToWorld(v.set(GX, 0, GZ)); }

const prog = () => clamp(G.time / SHIFT);
// after the elephant the official gets sleepy and the pace sinks again
const sleepy = () => clamp(G.tiredT / TIRED);
const period = () => mix(PERIOD[0] * Math.pow(PERIOD[1] / PERIOD[0], prog()), TIRED_PERIOD, Math.pow(sleepy(), 0.6));
const speed = () => mix(mix(SPEED[0], SPEED[1], prog()), TIRED_SPEED, Math.pow(sleepy(), 0.6));

function press() {
  if (G.mode !== 'play' || G.ending) return;
  const R = G.R;
  if (R.state === 'sweep') { R.state = 'down'; R.t = 0; R.y0 = R.pos.y; R.hops = R.burst = 0; }
  else if (R.state === 'rest' && !G.blocked) startSweep();
  else G.buffered = true;
}
function startSweep() { const R = G.R; if (R.lean > 0.04 && R.state === 'rest') { R.state = 'grab'; return; } R.state = 'sweep'; R.t = 0; R.dir = -1; R.vx = 0; R.from = R.pos.clone(); G.buffered = false; sound.whoosh(); }

function impact() {
  const R = G.R, s = G.top; G.shake = 1; sound.stamp(); joltMug(R.hops ? 0.55 : 1);
  if (!s) return;
  const ang = R.hops ? R.yaw : (Math.random() - 0.5) * 0.09;
  const p = s.mesh.worldToLocal(V(R.pos.x, 0, R.pos.z)); s.print(p.x, p.z, ang - s.mesh.rotation.y, 0.93 + Math.random() * 0.12);
  if (R.hops) { // an automatic extra stamp
    const pts = BURST_POINTS * multiplier(); G.score += pts; G.extra++; sound.perfect(G.perfects + R.hops * 2); popup(`+${pts}`, 'extra', R.pos); hud(); return;
  }
  const dx = Math.abs(p.x - s.form.spot.x), dz = Math.abs(p.z - s.form.spot.z); const e = Math.hypot(dx, dz * 0.6);
  if (s.valid) { popup('Already denied', 'dim', R.pos); return; }
  const q = e < HIT.perfect ? 'perfect' : e < HIT.good ? 'good' : e < HIT.ok ? 'ok' : null;
  if (!q) { G.streak = 0; G.perfects = 0; popup('Missed the box!', 'bad', R.pos); hud(); return; }
  R.burst = loaded() - 1; G.perfects = q === 'perfect' ? G.perfects + 1 : 0;
  s.valid = true; s.quality = q; G.streak++; G.bestStreak = Math.max(G.bestStreak, G.streak); if (q === 'perfect') G.perfect++;
  const mult = multiplier(); const pts = { perfect: 100, good: 60, ok: 30 }[q] * mult; G.score += pts; G.denied++; G.queue--;
  if (q === 'perfect') sound.perfect(G.streak);
  popup(`${{ perfect: 'Perfect', good: 'Denied', ok: 'Crooked, but valid' }[q]} +${pts}`, q, R.pos);
  G.last = { ...s.form, ok: true }; refreshScreen(); hud();
}
const loaded = () => (G.perfects >= 2 ? Math.min(BURST_MAX, G.perfects) : 1); // stamps in the next press
const multiplier = () => 1 + Math.min(4, Math.floor(G.streak / 5));

function leaves(s) { // the left hand took the form away
  if (s.valid) return;
  G.granted++; G.queue--; G.streak = 0; G.perfects = 0; G.score = Math.max(0, G.score - 50); sound.granted(); desk.setSign(0);
  popup('Permit granted by accident! −50', 'granted', s.mesh.position); G.last = { ...s.form, ok: false }; refreshScreen(); hud();
}

// ---------------------------------------------------------------- simulation
function step1(dt) {
  G.t += dt; const playing = G.mode === 'play';
  if (playing && !G.ending) { G.time += dt; if (G.time >= SHIFT) { G.time = SHIFT; G.ending = 0.001; sound.bell(); G.buffered = false; G.perfects = 0; hud(); G.R.state === 'sweep' && toRest(); } }
  if (G.ending && playing) { G.ending += dt; if (G.ending > 0.45 && G.R.state === 'rest' && G.R.lean < 0.03) startThrow(); if (G.R.hit > 1.7 || G.ending > 9) finish(); }
  stepLeft(dt, playing); stepRight(dt); stepFall(dt); stepSpill(dt); stepVisitors(dt, playing); stepTired(dt, playing);
  for (const s of sheets) if (s.busy) s.dry(dt);
  desk.update(G.t, dt); ambience(dt);
  for (const d of dust) if (d.visible) { const u = d.userData; u.t += dt; const k = u.t / u.life; if (k > 1) { d.visible = false; continue; } d.position.addScaledVector(u.v, dt); u.v.multiplyScalar(Math.exp(-3.2 * dt)); d.scale.setScalar(u.s * (0.5 + k * 1.8)); d.material.opacity = 0.2 * (1 - k) * (1 - k); }
  { const n = pile.items.length; const y = pile.group.position.y; pile.shadow.material.opacity = 0.75 * (n ? Math.max(0, 1 - y / 5) * clamp(0.25 + n / 9) : 0); pile.shadow.scale.setScalar(1 + y * 0.12); }
  // daylight
  const day = playing || G.mode === 'over' ? prog() : 0.42; if (Math.abs(day - G.dayN) > 0.004) { G.dayN = day; setDay(day); }
  // camera: breathing, a lean towards the work and the thump of the stamp
  G.shake *= Math.exp(-13 * dt); const b = Math.sin(G.t * 1.1) * 0.012;
  camera.position.set(camBase.x + (G.R.pos.x - 1) * 0.035, camBase.y + b - G.shake * 0.035, camBase.z);
  camera.lookAt(lookAt.x + (G.R.pos.x - 1) * 0.02, lookAt.y + b * 0.5 + G.shake * 0.05 * Math.sin(G.t * 70), lookAt.z);
  camera.rotation.z += G.shake * 0.004 * Math.sin(G.t * 55);
  if (G.drowsy > 0.001) { camera.position.x += 0.16 * G.drowsy; camera.position.y -= G.drowsy * (0.10 + 0.16 * G.nod); camera.rotation.x -= 0.035 * G.nod * G.drowsy; camera.rotation.z -= G.drowsy * (0.095 + 0.035 * G.nod); if (Math.abs(camera.rotation.z - (G.bgZ ?? 0)) > 0.006) { G.bgZ = camera.rotation.z; G.bgAge = 9; } }
  if (G.R.lean > 0) leanRight();
  if (playing) { const m = 480 + Math.floor(prog() * 480); const c = `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; if (c !== G.clockText) { G.clockText = c; $('clock').textContent = c; } }
}

function stepLeft(dt, playing) {
  const L = G.L, T = period(); L.t += dt; if (playing && !G.ending) G.clock += dt;
  const g = V(0, 0, 0); let open = 0, lift = 0;
  if (L.phase === 'carry') {
    const s = G.moving, t = clamp(L.t / L.dur), e = ease(Math.pow(t, 0.9)); const m = L.m;
    const yaw = mix(m.r0, m.r1, e) - 0.16 * Math.sin(Math.PI * t) ; const r = mix(m.r0, m.r1, e);
    const cx = mix(m.p0.x, m.p1.x, e), cz = mix(m.p0.z, m.p1.z, e) + 0.12 * Math.sin(Math.PI * t);
    const up = m.p1.y > m.p0.y; const y = mix(m.p0.y, m.p1.y, up ? sstep(0, 0.4, t) : sstep(0.5, 1, t));
    const amp = 0.52 * Math.pow(Math.sin(Math.PI * clamp(t * 1.02)), 0.75);
    const c = Math.cos(r), sn = Math.sin(r), cy = Math.cos(yaw), sy = Math.sin(yaw);
    g.set(cx + c * GX + sn * GZ, y, cz - sn * GX + c * GZ);
    s.mesh.position.set(g.x - cy * GX - sy * GZ, y, g.z + sy * GX - cy * GZ); s.mesh.rotation.y = yaw;
    s.bend(amp, GX, 0.035 * Math.sin(Math.PI * t), -L.t * 17);
    g.y += amp;
    if (t >= 1) {
      s.bend(0, GX, 0); s.mesh.position.set(m.p1.x, m.p1.y, m.p1.z); s.mesh.rotation.y = m.r1; out.items.push(m.item); out.rebuild(); outShadow.material.opacity = 0.75 * clamp(out.items.length / 14); sound.settle();
      G.outTops.push(s); if (G.outTops.length > 1) { const o = G.outTops.shift(); o.busy = false; o.mesh.visible = false; }
      G.moving = null; L.phase = 'return'; L.t = 0; L.dur = clamp(T * 0.27, 0.27, 0.6); L.from = g.clone();
      // time for coffee? Late in the day only while a new pile is on its way
      const free = G.fall ? T : T - G.clock - 0.06;
      if (playing && !G.ending && free >= SIP[0] && coffeeTime(Math.min(SIP[1], free))) { L.phase = 'sip'; L.dur = Math.min(SIP[1], free); L.wrist = left.group.position.clone(); L.drank = false; L.down = false; return; }
      if (playing && !G.ending && !G.fall && free > 0.45 && ++G.sinceMood >= 2 && (G.sinceMood > 2 || Math.random() < 0.6)) { startMood(L, Math.min(free, 1)); return; }
    }
  } else if (L.phase === 'mood') {
    if (stepMood(L)) return;
    L.phase = 'wait'; L.t = 0; g.copy(home());
  } else if (L.phase === 'sip') {
    if (stepSip(L)) return;
    L.phase = 'wait'; L.t = 0; g.copy(home());
  } else if (L.phase === 'return') {
    const t = clamp(L.t / L.dur), e = ease(t); const to = home(); g.copy(L.from).lerp(to, e); lift = 0.42 * Math.sin(Math.PI * t); g.z += 0.35 * Math.sin(Math.PI * t); open = Math.sin(Math.PI * Math.min(1, t * 1.15));
    if (t >= 1) { L.phase = 'wait'; L.t = 0; }
  } else {
    g.copy(home()); open = G.fall ? 0.8 : 0;
    g.copy(L.last || g).lerp(g, 1 - Math.exp(-14 * dt));
    if (playing && !G.ending && !G.blocked && G.top && G.clock >= T && !['down', 'hold', 'hop'].includes(G.R.state)) return startCarry(T);
  }
  (L.last ??= V(0, 0, 0)).copy(g); placeLeft(g, lift, open);
}
// The left hand's coffee break: reach, raise, sip, put down, back to the paper.
const SIP = [1.0, 1.95]; // shortest and longest break, seconds
const CUP_C = V(0, -0.74, -0.90), CUP_AT = V(0, 0.36, 0), MOUTH = V(-1.62, 2.95, 1.75);
const CUP_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.34, -0.42, 1.28)), _tilt = new THREE.Quaternion(), XAXIS = V(1, 0, 0);
const cupWrist = (at, q) => at.clone().add(CUP_AT.clone().applyQuaternion(_tilt)).sub(CUP_C.clone().applyQuaternion(q));
// no more coffee once the eyelids get heavy: the last sip ends before the elephant is gone
const coffeeTime = (dur) => G.visited < visitors.length || (G.visit && G.visit.dur - G.visit.t > dur + 0.1);
function stepSip(L) {
  const u = L.t / L.dur, m = desk.mugObj, H = desk.mugHome; const q = left.group.quaternion;
  const up = sstep(0.24, 0.47, u) * (1 - sstep(0.62, 0.82, u)); // 0 on the desk, 1 at the mouth
  const tip = sstep(0.40, 0.50, u) * (1 - sstep(0.60, 0.70, u));
  _tilt.setFromAxisAngle(XAXIS, 0.62 * tip - 0.10 * Math.sin(Math.PI * up) * (1 - tip));
  if (G.slosh > 0.01 && held01(u)) { // the thump of a stamp runs through the desk and up the arm
    const w = G.slosh * up01(up); _tilt.multiply(_wob.setFromEuler(_we.set(Math.sin(G.sloshT * 23) * 0.13 * w, 0, Math.sin(G.sloshT * 19 + 0.6) * 0.21 * w)));
  }
  m.position.lerpVectors(H, MOUTH, up); m.position.y += 0.35 * Math.sin(Math.PI * up); m.quaternion.copy(_tilt).multiply(desk.mugQuat);
  const held = _tilt.clone().multiply(CUP_Q), wrist = cupWrist(m.position, held); const elbow = V(-3.3, 2.0 + up * 0.4, 5.2);
  if (!L.drank && u > 0.47) { L.drank = true; sound.sip(); }
  if (!L.down && u > 0.81) { L.down = true; sound.clunk(); }
  if (u < 0.24) { // reach round the mug with an open hand, then close it
    const e = ease(u / 0.24); q.copy(left.paperQ).slerp(CUP_Q, e); left.group.position.lerpVectors(L.wrist, wrist, e); left.group.position.y += 0.55 * Math.sin(Math.PI * e); left.group.position.x -= 0.25 * Math.sin(Math.PI * e);
    lerpPose(e < 0.6 ? PINCH : OPEN, e < 0.6 ? OPEN : CUP, e < 0.6 ? e / 0.6 : (e - 0.6) / 0.4, pz); elbow.lerpVectors(paperElbow(L.last), elbow.clone(), e);
  } else if (u < 0.82) { q.copy(held); left.group.position.copy(wrist); lerpPose(CUP, CUP, 0, pz);
  } else {
    const e = ease(clamp((u - 0.82) / 0.18)); const to = home().sub(left.tip); to.y += 0.05;
    q.copy(CUP_Q).slerp(left.paperQ, e); left.group.position.lerpVectors(wrist, to, e); left.group.position.y += 0.5 * Math.sin(Math.PI * e); left.group.position.x -= 0.2 * Math.sin(Math.PI * e);
    lerpPose(e < 0.5 ? CUP : OPEN, e < 0.5 ? OPEN : PINCH, e < 0.5 ? e * 2 : e * 2 - 1, pz); elbow.lerp(paperElbow(home()), e);
  }
  if (u >= 1) { m.position.copy(H); m.quaternion.copy(desk.mugQuat); L.last.copy(home()); L.open = 0; return false; }
  left.setPose(pz); left.group.updateMatrixWorld(true); left.aimArm(elbow, UP); return true;
}
// Too busy for coffee: the left hand tells the pile what it thinks of it.
// dir: where the fingers point, back: where the back of the hand faces, move: per-frame liveliness
const CURL = [0, 92, 104, 66, 0];
const facing = (dir, back) => { const z = dir.clone().normalize().negate(), y = back.clone().addScaledVector(z, -back.dot(z)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, 0).crossVectors(y, z), y, z)); };
const MOODS = [
  { name: 'finger', weight: 3, q: facing(V(0.10, 0.80, -0.58), V(-0.40, -0.50, -0.75)), at: V(-1.72, 0.72, 0.95), elbow: V(-3.0, 0.5, 5.6),
    pose: { index: CURL, middle: [0, -3, 2, 2, 0], ring: CURL, pinky: CURL, thumb: [[-34, 40, 0], [-34, 0, 0], [-54, 0, 0]] },
    move: (p, s) => { p.y += 0.17 * Math.abs(Math.sin(s * Math.PI * 2)); p.x += 0.10 * Math.abs(Math.sin(s * Math.PI * 2)); } },
  { name: 'thumbs down', weight: 1, q: facing(V(0.80, 0.10, -0.50), V(0.35, 0.45, 0.80)), at: V(-2.15, 1.25, 0.95), elbow: V(-3.6, 1.6, 5.4),
    pose: { index: CURL, middle: CURL, ring: CURL, pinky: CURL, thumb: [[14, -24, 0], [6, 0, 0], [6, 0, 0]] },
    move: (p, s) => { p.y -= 0.16 * Math.abs(Math.sin(s * Math.PI * 2)); } },
  { name: 'shoo', weight: 1, q: facing(V(0.75, 0.10, -0.62), V(0.05, 0.95, 0.2)), at: V(-2.35, 0.95, 0.75), elbow: V(-3.4, 1.0, 5.8),
    pose: { index: [0, 20, 16, 8, 2], middle: [0, 22, 16, 8, 0], ring: [0, 24, 18, 10, -1], pinky: [0, 26, 20, 12, -3], thumb: [[-6, 0, 0], [-6, 0, 0], [-6, 0, 0]] },
    move: (p, s, z) => { const k = 26 * Math.sin(s * Math.PI * 5); for (const f of ['index', 'middle', 'ring', 'pinky']) z[f][1] += k; } },
  { name: 'blah blah', weight: 1, q: facing(V(0.86, 0.10, -0.45), V(0.1, 0.95, 0.25)), at: V(-2.35, 0.9, 0.7), elbow: V(-3.4, 0.8, 5.8),
    pose: { index: [0, 26, 14, 8, -2], middle: [0, 26, 14, 8, 0], ring: [0, 26, 16, 8, 2], pinky: [0, 26, 18, 10, 4], thumb: [[-18, 34, 0], [-8, 0, 0], [-8, 0, 0]] },
    move: (p, s, z) => { const k = 0.5 + 0.5 * Math.cos(s * Math.PI * 6); for (const f of ['index', 'middle', 'ring', 'pinky']) z[f][1] += 22 - k * 30; z.thumb[0][0] += k * 16; } },
];
function startMood(L, dur, pick) {
  G.sinceMood = 0; const bag = MOODS.filter((m) => m !== G.mood).flatMap((m) => Array(m.weight).fill(m)); G.mood = pick !== undefined ? MOODS[pick] : bag[Math.random() * bag.length | 0];
  L.phase = 'mood'; L.t = 0; L.dur = dur; L.wrist = left.group.position.clone(); sound.whoosh();
}
function stepMood(L) {
  const u = clamp(L.t / L.dur), m = G.mood; if (u >= 1) { L.last.copy(home()); L.open = 0; return false; }
  const a = ease(clamp(u / 0.24)), b = ease(clamp((u - 0.78) / 0.22)), s = clamp((u - 0.2) / 0.6), k = a * (1 - b);
  const at = m.at.clone(); at.y += out.height(); const to = home().sub(left.tip); to.y += 0.05; const p = left.group.position;
  lerpPose(PINCH, m.pose, k, pz); m.move(at, s, pz);
  p.lerpVectors(b > 0 ? to : L.wrist, at, k); left.group.quaternion.copy(left.paperQ).slerp(m.q, k);
  const el = paperElbow(b > 0 ? home() : L.last).lerp(m.elbow, k); left.setPose(pz); left.group.updateMatrixWorld(true); left.aimArm(el, UP); return true;
}

// ---------------------------------------------------------------- passers-by behind the monitor
const WALK_Z = -11.5, FLOOR = -7.4;
function stepVisitors(dt, playing) {
  if (playing && !G.ending && !G.visit && G.visited < visitors.length && prog() >= visitors[G.visited].at) { G.visit = { ...visitors[G.visited++], t: 0, called: false }; G.visit.v.group.visible = true; }
  const w = G.visit; if (!w) return; w.t += dt; const u = w.t / w.dur, g = w.v.group; if (u >= 1) { g.visible = false; G.visit = null; return; }
  // small enough to fit the picture on wide screens, larger on tall ones
  const big = G.visited === 2, tall = clamp((1.4 - camera.aspect) / 0.9), k = big ? mix(0.56, 0.84, tall) : mix(0.40, 0.80, tall);
  const half = Math.tan(camera.fov * Math.PI / 360) * camera.aspect * 15.3 + (big ? 11 : 4) * k; g.scale.setScalar(k); g.position.set(w.dir * mix(-half, half, u), big ? FLOOR : mix(-6.35, FLOOR, tall), WALK_Z);
  const act = sstep(mix(0.60, 0.36, big ? 0 : tall), mix(0.66, 0.43, big ? 0 : tall), u) * (1 - sstep(0.90, 0.96, u)); // once past the monitor
  if (!big && !w.called && Math.abs(g.position.x) < half - 3 * k) { w.called = true; sound.streaker(); } // as the face comes into view
  if (big && !w.called && u > 0.62) { w.called = true; sound.trumpet(); }
  w.v.update(dt, act, big ? () => { sound.stomp(); G.shake = Math.max(G.shake, 0.22); G.slosh = Math.max(G.slosh, 0.35); } : () => sound.slap());
}

// ---------------------------------------------------------------- the afternoon slump
const lids = $('lids'), [lidUp, lidLow] = lids.children;
function stepTired(dt, playing) {
  const awake = !playing || G.ending; if (playing && !G.ending && G.visited === visitors.length && !G.visit) G.tiredT += dt;
  if (G.ending) G.drowsy *= Math.exp(-9 * dt); else G.drowsy = sstep(0, 4, G.tiredT);
  if (playing) {
    const q = sleepy(), s = 0.5 - 0.5 * Math.cos(G.tiredT * 2 * Math.PI / 3.6); G.nod = Math.pow(s, 1.6); // sinks slowly, up and down
    const to = awake ? 0 : q > 0 ? G.drowsy * (0.06 + 0.40 * q + (0.13 + 0.25 * q) * G.nod) - 0.05 * Math.min(G.shake, 1) : 0;
    G.lid += (to - G.lid) * (1 - Math.exp(-(awake ? 11 : 9) * dt));
  }
  const l = G.lid < 0.004 ? 0 : G.lid; if (l === G.lidShown) return; G.lidShown = l;
  lids.style.visibility = l ? 'visible' : 'hidden'; lidUp.style.transform = `translateY(${((l * 1.0 + 0.30 * Math.min(1, l * 8)) / 1.7 * 100).toFixed(2)}%)`; lidLow.style.transform = `translateY(${(-(l * 0.16 + 0.24 * Math.min(1, l * 8)) / 1.7 * 100).toFixed(2)}%)`;
}
// The right hand under the cheek, at the edge of the view.
const FIST = [0, 78, 88, 50, 0], CHEEK = { index: FIST, middle: FIST, ring: FIST, pinky: FIST, thumb: [[-20, 24, 0], [-22, 0, 0], [-34, 0, 0]] };
const CHEEKS = { q: facing(V(-0.20, 0.97, 0.05), V(0.25, 0.10, -0.95)), depth: 2.5, x: 1.03, y: -0.45, elbow: V(0.9, -3.2, -1.6) };
function leanRight() {
  const e = ease(G.R.lean), g = right.group, c = CHEEKS, h = Math.tan(camera.fov * Math.PI / 360) * c.depth; camera.updateMatrixWorld();
  const at = camera.localToWorld(V(h * camera.aspect * c.x, h * c.y, -c.depth)); const was = g.position.clone();
  g.position.lerp(at, e); g.position.y += 0.35 * Math.sin(Math.PI * e); g.quaternion.slerp(camera.quaternion.clone().multiply(c.q), e); lerpPose(GRIP, CHEEK, clamp(G.R.lean * 2.2), pz); right.setPose(pz); g.updateMatrixWorld(true);
  const k = G.R.pos.x - PAD.x; right.aimArm(V(6.1 + k * 0.62, 0.9 + G.R.pos.y * 0.35, 4.9).lerp(camera.localToWorld(c.elbow.clone().add(V(h * camera.aspect * c.x, 0, -c.depth + 1.6))), e), V(0, 1, 0).lerp(V(0, 0.2, -1), e));
}

// ---------------------------------------------------------------- spilled coffee
const _wob = new THREE.Quaternion(), _we = new THREE.Euler();
const held01 = (u) => u > 0.2 && u < 0.84, up01 = (up) => 0.35 + 0.65 * up;
function makeSpills() {
  for (let i = 0; i < 48; i++) drops.push({ live: false, p: V(0, 0, 0), v: V(0, 0, 0), r: 0.03 });
  dropMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0x3a1c0a, roughness: 0.15 }), drops.length);
  dropMesh.frustumCulled = false; dropMesh.castShadow = true; dropMesh.count = 0; scene.add(dropMesh);
  const tex = [0, 1, 2].map((k) => { // three blotch shapes for the desk
    const [c, x] = canvas(128, 128); const path = (s) => { x.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2; const r = s * (1 + 0.12 * Math.sin(a * 3 + k * 2) + 0.08 * Math.sin(a * 5 - k) + 0.04 * Math.sin(a * 9 + k)); x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } x.closePath(); };
    path(48); x.fillStyle = 'rgba(48,22,7,.72)'; x.fill(); x.strokeStyle = 'rgba(30,12,3,.85)'; x.lineWidth = 4; x.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
  for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: tex[i % 3], transparent: true, depthWrite: false, roughness: 0.12 })); m.rotation.x = -Math.PI / 2; m.visible = false; m.receiveShadow = true; m.renderOrder = 2; scene.add(m); stains.push(m); }
}
function joltMug(k) {
  const L = G.L; if (L.phase !== 'sip' || !held01(L.t / L.dur)) return;
  G.slosh = Math.min(1.3, G.slosh * 0.6 + k); G.sloshT = 0; sound.spill();
  const m = desk.mugObj; let n = Math.round(k * (6 + Math.random() * 3));
  for (const d of drops) { if (d.live) continue; if (n-- <= 0) break;
    const a = Math.random() * Math.PI * 2; d.live = true; d.r = 0.022 + Math.random() * 0.033;
    d.p.set(Math.cos(a) * 0.40, 0.98, Math.sin(a) * 0.40).applyQuaternion(m.quaternion).add(m.position);
    d.v.set(Math.cos(a) * (0.5 + Math.random()) - (1.62 + m.position.x) * 0.5, 2.2 + Math.random() * 2.6, Math.sin(a) * (0.6 + Math.random()) - 0.8 - 2.0 * Math.random() * clamp(m.position.z)); // mostly forwards, on to the finished forms
  }
}
const _dm = new THREE.Matrix4(), _dq = new THREE.Quaternion(), _ds = V(1, 1, 1), _dl = V(0, 0, 0);
function stepSpill(dt) {
  G.sloshT += dt; G.slosh *= Math.exp(-4.2 * dt); const s = G.slosh; desk.coffee.rotation.set(-Math.PI / 2 + Math.sin(G.sloshT * 17) * 0.2 * s, Math.sin(G.sloshT * 21) * 0.2 * s, 0);
  let n = 0;
  for (const d of drops) { if (!d.live) continue;
    d.v.y -= 34 * dt; d.p.addScaledVector(d.v, dt); const big = d.r * (2.2 + Math.random() * 2);
    for (const sh of [G.outTops.at(-1), G.fall ? null : G.top]) { if (!sh || !d.live || d.p.y > sh.mesh.position.y) continue; sh.mesh.worldToLocal(_dl.copy(d.p)); if (Math.abs(_dl.x) < PW / 2 && Math.abs(_dl.z) < PH / 2) { sh.spill(_dl.x, _dl.z, big); d.live = false; } }
    if (d.live && d.p.y <= 0) { d.live = false; if (d.p.z < 3.8) { const m = stains[stainN++ % stains.length]; m.visible = true; m.position.set(d.p.x, 0.006 + (stainN % 40) * 0.00005, d.p.z); m.rotation.z = Math.random() * 6.28; m.scale.setScalar(big * 2.7); } }
    if (d.live) { _dq.setFromUnitVectors(UP, _dl.copy(d.v).normalize()); _ds.set(d.r, d.r * (1 + Math.min(1.2, d.v.length() * 0.12)), d.r); dropMesh.setMatrixAt(n++, _dm.compose(d.p, _dq, _ds)); }
  }
  dropMesh.count = n; dropMesh.instanceMatrix.needsUpdate = true;
}
const paperElbow = (g) => V(-2.7 + (g.x + 0.4) * 0.6, 0.75 + g.y * 0.4, 6.9);

const home = () => (G.top && !G.fall ? gripOf(G.top) : V(PILE_X + GX - 0.35, 0.55, GZ + 0.55));

function startCarry(T) {
  const s = G.top, L = G.L; pile.items.pop(); pile.rebuild(); G.moving = s; G.top = null; leaves(s);
  const it = Stack.jitter(0.13); L.m = { p0: s.mesh.position.clone(), r0: s.mesh.rotation.y, item: it, r1: it.r, p1: V(out.x + it.dx, out.height(out.items.length + 1) + 0.003, out.z + it.dz) };
  L.phase = 'carry'; L.t = 0; L.dur = clamp(T * 0.33, 0.33, 0.68); G.clock = 0; sound.paper(0.5 / L.dur);
  if (pile.items.length) showTop(); else { G.fall = { t: -0.12, y: 8, v: 0 }; G.blocked = true; if (G.R.state === 'sweep') toRest(); }
}

function stepFall(dt) {
  const f = G.fall; if (!f) return; f.t += dt; if (f.t < 0) return;
  if (!f.made) { f.made = true; pile.items = Array.from({ length: PILE }, () => Stack.jitter(0.055)); pile.group.position.y = f.y; pile.rebuild(); showTop(); sound.fall(); }
  f.v += 58 * dt; f.y -= f.v * dt;
  if (f.y <= 0) {
    f.y = 0; if (!f.hit) { f.hit = true; G.shake = 2.6; sound.slam(); puff(); f.v = -f.v * 0.10; f.y = 0.001; } else { G.fall = null; G.blocked = false; G.clock = 0; if (G.buffered && G.R.state === 'rest') startSweep(); }
  }
  pile.group.position.y = f.y; if (G.top) { G.top.mesh.position.y = pile.height() + 0.002 + f.y; G.top.bend(clamp(f.v * 0.012, 0, 0.12), 0, clamp(f.v * 0.004, 0, 0.05), f.t * 30); if (!G.fall) G.top.bend(0, 0, 0); G.top.mesh.updateMatrixWorld(); }
}
function puff() { for (const d of dust) { const a = Math.random() * 6.28; const c = Math.cos(a), s = Math.sin(a); d.position.set(PILE_X + clamp(c * 1.9, -1.1, 1.1), 0.06 + Math.random() * 0.1, clamp(s * 2.4, -1.5, 1.5)); d.userData = { t: 0, life: 0.5 + Math.random() * 0.6, s: 0.35 + Math.random() * 0.5, v: V(c * (2 + Math.random() * 3), 0.3 + Math.random() * 0.8, s * (2 + Math.random() * 3)) }; d.visible = true; } }

function toRest() { const R = G.R; R.state = 'return'; R.t = 0; R.from = R.pos.clone(); R.dur = clamp(period() * 0.17, 0.2, 0.42) * (0.6 + 0.4 * clamp((PAD.x - R.pos.x) / 2)); }

const _spot = V(0, 0, 0);
function stepRight(dt) {
  if (G.R.state === 'throw') return stepThrow(dt);
  const R = G.R; R.t += dt; const topY = pile.height() + 0.004; const x0 = R.pos.x;
  if (R.state === 'sweep') {
    const v = speed(); R.vx += (R.dir * v - R.vx) * (1 - Math.exp(-dt * 16)); R.pos.x += R.vx * dt;
    if (R.pos.x < -0.98) R.dir = 1; else if (R.pos.x > 1.05 && R.dir > 0) R.dir = -1;
    if (G.top) G.top.mesh.localToWorld(_spot.set(G.top.form.spot.x, 0, G.top.form.spot.z));
    R.pos.z += (_spot.z - R.pos.z) * (1 - Math.exp(-dt * 13)); R.pos.y += (topY + HOVER - R.pos.y) * (1 - Math.exp(-dt * 17));
  } else if (R.state === 'down') {
    const t = clamp(R.t / 0.062); R.pos.y = mix(R.y0, topY, t * t); if (t >= 1) { R.state = 'hold'; R.t = 0; impact(); }
  } else if (R.state === 'hold') {
    R.pos.y = topY;
    if (R.burst > 0) { if (R.t > 0.03) { if (!R.hops) R.first = R.pos.clone(); const o = BURST_AT[R.hops++]; R.burst--; R.state = 'hop'; R.t = 0; R.from = R.pos.clone(); R.yaw0 = R.yaw; R.to = V(clamp(R.first.x + o[0], -0.75, 0.75), 0, clamp(R.first.z + o[1], -1.12, 1.1)); R.yaw1 = o[2]; } }
    else if (R.t > 0.075) { toRest(); if (G.buffered && !G.blocked) startSweep(); }
  } else if (R.state === 'hop') {
    const t = clamp(R.t / HOP), e = ease(t); R.pos.x = mix(R.from.x, R.to.x, e); R.pos.z = mix(R.from.z, R.to.z, e); R.yaw = mix(R.yaw0, R.yaw1, e);
    R.pos.y = topY + 0.34 * Math.sin(Math.PI * Math.pow(t, 0.75)); if (t >= 1) { R.pos.y = topY; R.state = 'hold'; R.t = 0; impact(); }
  } else if (R.state === 'return') {
    const t = clamp(R.t / R.dur), e = ease(t); R.pos.x = mix(R.from.x, PAD.x, e); R.pos.z = mix(R.from.z, PAD.z, e); R.pos.y = mix(R.from.y, PAD.y, e * e) + 0.55 * Math.sin(Math.PI * Math.pow(t, 0.8));
    if (G.buffered && !G.blocked && t > 0.35) startSweep(); else if (t >= 1) { R.state = 'rest'; R.t = 0; R.pos.copy(PAD); sound.pad(); }
  } else if (R.state === 'grab') { // off the cheek, back on the stamp
    if (G.ending) R.state = 'rest'; else if (G.blocked) { R.state = 'rest'; G.buffered = true; } else if (R.lean <= 0.04) startSweep();
  } else if (G.buffered && !G.blocked && G.mode === 'play' && !G.ending) startSweep();
  { const on = R.state === 'rest' && R.t > 0.04 && G.drowsy > 0.2 && !G.ending; const was = R.lean; R.lean = clamp(R.lean + (on ? dt / 0.36 : -dt / 0.17)); if (was > 0 && R.lean === 0) right.setPose(GRIP); }
  if (!['hop', 'hold'].includes(R.state)) R.yaw *= Math.exp(-dt * 16);
  const vx = dt ? (R.pos.x - x0) / dt : 0; R.tilt += (clamp(-vx * 0.028, -0.13, 0.13) * (['down', 'hold', 'hop'].includes(R.state) ? 0 : 1) - R.tilt) * (1 - Math.exp(-dt * 18));
  placeRight();
}

// ---------------------------------------------------------------- 16:00: enough
let shardMesh; const shards = [];
const TW = 0.52, TF = 0.17, FLY = 0.27; // wind-up, swing and flight, seconds
const eul = (x, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
function startThrow() {
  const R = G.R, n = clamp((camera.aspect - 0.5) / 0.9); R.state = 'throw'; R.t = 0; R.hit = 0; R.from = R.pos.clone(); R.grip = R.pos.clone(); R.gq = eul(0);
  R.back = V(mix(0.95, 1.95, n), 2.25, 1.75); R.rel = V(mix(0.75, 1.15, n), 2.35, -0.25); sound.whoosh();
}
function stepThrow(dt) {
  const R = G.R; const was = R.t; R.t += dt; const t = R.t; const A = TW, B = TW + TF, C = B + FLY; stampShadow.material.opacity = 0;
  if (t < A) { const e = ease(t / A); R.grip.lerpVectors(R.from, R.back, e); R.grip.x += 0.25 * Math.sin(Math.PI * e); R.gq.copy(eul(1.0 * e, 0, -0.12 * e)); }
  else if (t < B) { const e = Math.pow((t - A) / TF, 1.5); R.grip.lerpVectors(R.back, R.rel, e); R.grip.y += 0.45 * Math.sin(Math.PI * e); R.gq.copy(eul(mix(1.0, -0.85, e), 0, -0.12)); }
  else { // follow through, then sink back on to the desk, empty
    if (was < B) sound.whoosh(); const f = clamp((t - B) / 0.22), d = ease(clamp((t - B - 0.45) / 0.8)); const low = R.rel.clone().add(V(-0.15, -0.95, -0.35)); const end = V(PAD.x - 0.1, -0.28, 1.25);
    R.grip.lerpVectors(R.rel, low, ease(f)).lerp(end, d); R.gq.copy(eul(mix(-0.85, -1.15, f) * (1 - d) - 0.12 * d, 0, mix(-0.12, 0.35, d)));
    lerpPose(GRIP, OPEN, clamp((t - B) / 0.09) * (1 - 0.35 * d), pz); right.setPose(pz);
  }
  R.pos.copy(R.grip); // the camera and the forearm follow the hand
  if (t < B) { stampRig.position.copy(R.grip); stampRig.quaternion.copy(R.gq); }
  else if (t < C) { const e = (t - B) / FLY; stampRig.position.lerpVectors(R.rel, SCREEN, e); stampRig.position.y += 0.5 * Math.sin(Math.PI * e); stampRig.quaternion.copy(eul(mix(-0.85, Math.PI / 2 - Math.PI * 2, e), 0, mix(-0.12, 0.05, e))); }
  else {
    if (!R.hit) smash(); R.hit += dt; const h = R.hit; const p = stampRig.position; // bounce off and tumble on to the keyboard
    R.fv.y -= 38 * dt; p.addScaledVector(R.fv, dt); if (p.z > -3.2) { p.z = -3.2; R.fv.z = 0; }
    if (p.y < 0.50) { p.y = 0.50; if (R.fv.y < -2) sound.pad(); R.fv.y = R.fv.y < -1.5 ? -R.fv.y * 0.32 : 0; R.fv.x *= 0.5; R.fv.z *= 0.6; R.spin *= 0.35; }
    R.roll += R.spin * dt; R.spin *= Math.exp(-2.5 * dt); if (p.y < 0.52) R.roll *= Math.exp(-7 * dt);
    stampRig.quaternion.copy(eul(Math.PI / 2, 0, 0)).premultiply(eul(R.roll, 0.16 * clamp(h * 2), R.roll * 0.4));
    const w = Math.exp(-6 * h); desk.monitorHead.rotation.set(-0.09 - 0.20 * w * Math.cos(h * 26), 0.03, -0.055 * clamp(h * 5) + 0.05 * w * Math.sin(h * 31));
    const fl = h < 1.1 ? (Math.sin(h * 47) * Math.sin(h * 83 + 1) > -0.15 ? 0.95 : 0.18) : 0.62; desk.screenMat.color.setScalar(fl); desk.monitorLight.intensity = h < 0.07 ? 14 : fl * 1.7;
    stepShards(dt);
  }
  stampRig.updateMatrixWorld();
  right.group.quaternion.copy(R.gq).multiply(right.rot); right.group.position.copy(HP).applyQuaternion(R.gq).add(R.grip).sub(_v.copy(HC).applyQuaternion(right.group.quaternion)); right.group.updateMatrixWorld(true);
  const k = R.grip.x - PAD.x; right.aimArm(V(5.4 + k * 0.6, 1.0 + R.grip.y * 0.55, 5.4), UP);
}
const SCREEN = V(0.25, 2.03, -4.33);
function smash() {
  const R = G.R; R.fv = V(0.5, 1.6, 3.4); R.roll = 0; R.spin = 3.2; G.shake = 2.8; sound.crash(); desk.smashScreen();
  if (!shardMesh) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.35, 0.55, 0, -0.2, 0.05, 0, 0.6], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    shardMesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x9fb4c6, roughness: 0.08, metalness: 0.55, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }), 60); shardMesh.frustumCulled = false; shardMesh.castShadow = true; scene.add(shardMesh);
    for (let i = 0; i < 60; i++) shards.push({ p: V(0, 0, 0), v: V(0, 0, 0), e: new THREE.Euler(), w: V(0, 0, 0), s: V(1, 1, 1) });
  }
  shardMesh.visible = true;
  for (const d of shards) { const a = Math.random() * 6.283, r = Math.random(); d.p.set(SCREEN.x + Math.cos(a) * r * 0.9, SCREEN.y + Math.sin(a) * r * 0.6, SCREEN.z + 0.05); d.v.set(Math.cos(a) * (1 + r * 4), Math.sin(a) * 2.5 + 2 + Math.random() * 2, 2 + Math.random() * 6.5); d.e.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); d.w.set(Math.random() * 20 - 10, Math.random() * 20 - 10, Math.random() * 20 - 10); d.s.setScalar(0.05 + Math.random() * Math.random() * 0.24); d.down = false; }
  for (const d of dust.slice(0, 14)) { const a = Math.random() * 6.283; d.position.copy(SCREEN); d.position.z += 0.15; d.userData = { t: 0, life: 0.7 + Math.random() * 0.8, s: 0.3 + Math.random() * 0.6, v: V(Math.cos(a) * 2, 1 + Math.sin(a) * 1.5, 1 + Math.random() * 2) }; d.visible = true; }
}
function stepShards(dt) {
  shards.forEach((d, i) => {
    if (!d.down) {
      d.v.y -= 34 * dt; d.p.addScaledVector(d.v, dt); d.e.x += d.w.x * dt; d.e.y += d.w.y * dt; d.e.z += d.w.z * dt;
      const kb = Math.abs(d.p.x + 0.05) < 2.2 && Math.abs(d.p.z + 2.52) < 0.7; const pl = Math.abs(d.p.x) < PW / 2 && Math.abs(d.p.z) < PH / 2; const fl = kb ? 0.24 : pl ? pile.height() + 0.02 : 0.015;
      if (d.p.y < fl) { d.p.y = fl + i * 0.0002; if (d.v.y < -4) { d.v.y *= -0.25; d.v.x *= 0.5; d.v.z *= 0.5; } else { d.down = true; d.e.x = Math.random() * 0.16; d.e.z = Math.random() * 0.16; } }
    }
    shardMesh.setMatrixAt(i, _dm.compose(d.p, _dq.setFromEuler(d.e), d.s));
  });
  shardMesh.instanceMatrix.needsUpdate = true;
}

const HC = V(0.06, -0.335, -0.86), HP = V(0, 1.12, 0), _q = new THREE.Quaternion(), _v = V(0, 0, 0), UP = V(0, 1, 0);
function placeRight() {
  const R = G.R; const idle = R.state === 'rest' ? 1 : 0; const br = Math.sin(G.t * 1.7) * 0.004 * idle;
  stampRig.position.copy(R.pos); stampRig.position.y += br; stampRig.rotation.set((R.state === 'sweep' ? 0.05 : 0), R.yaw, R.tilt); stampRig.updateMatrixWorld();
  const n = G.mode === 'play' ? loaded() : 1; const gl = n > 1 ? (0.03 + n * 0.018) * (0.75 + 0.25 * Math.sin(G.t * (4 + n * 2))) : 0; for (const m of stampRig.glow) m.emissiveIntensity += (gl - m.emissiveIntensity) * 0.12;
  right.group.quaternion.copy(_q.setFromEuler(stampRig.rotation)).multiply(right.rot);
  stampRig.localToWorld(_v.copy(HP)); right.group.position.copy(_v).sub(_v.copy(HC).applyQuaternion(right.group.quaternion)); right.group.updateMatrixWorld(true);
  const k = R.pos.x - PAD.x; right.aimArm(V(6.1 + k * 0.62, 0.9 + R.pos.y * 0.35, 4.9 + (R.pos.z - PAD.z) * 0.6), UP);
  // soft shadow straight below the stamp helps aiming
  const over = R.pos.x < 1.35; const gy = over ? pile.height() + pile.group.position.y + 0.008 : 0.01; const h = R.pos.y - gy; stampShadow.position.set(R.pos.x, gy, R.pos.z); stampShadow.scale.setScalar(1 + h * 0.12); stampShadow.material.opacity = R.pos.x > 1.7 || G.fall ? 0 : clamp(0.62 - h * 0.35, 0, 0.62);
}

const pz = {};
function placeLeft(g, lift, open) {
  const L = G.L; L.open += (open - L.open) * 0.35; lerpPose(PINCH, OPEN, clamp(L.open), pz);
  if (L.phase === 'wait' && !G.fall) { // impatient fingers
    ['index', 'middle', 'ring', 'pinky'].forEach((f, i) => { const k = Math.max(0, Math.sin(G.t * 7 - i * 0.75)) * (Math.sin(G.t * 0.9) > 0.2 ? 1 : 0); pz[f][1] -= k * 9; });
  }
  left.setPose(pz); left.group.quaternion.copy(left.paperQ); left.group.position.copy(g).sub(left.tip); left.group.position.y += 0.05 + lift; left.group.updateMatrixWorld(true);
  left.aimArm(paperElbow(g), UP);
}

let nextKey = 1, nextRing = 14;
function ambience(dt) {
  if ((nextKey -= dt) < 0) { sound.key(); nextKey = Math.random() < 0.12 ? 1 + Math.random() * 2.5 : 0.07 + Math.random() * 0.16; }
  if (G.mode === 'play' && (nextRing -= dt) < 0) { sound.ring(); G.ringT = 1.4; nextRing = 22 + Math.random() * 20; }
  if (G.ringT > 0) { G.ringT -= dt; const on = Math.sin(G.t * 40) > 0; desk.phoneLed.color.setHex(on ? 0xff3020 : 0x3a0906); desk.handset.position.x = -0.55 + (G.ringT > 0 ? Math.sin(G.t * 90) * 0.008 : 0); }
}

function setDay(day) {
  room.setDay(day); const s = room.sun; const warm = new THREE.Color(0xffd9b0), cool = new THREE.Color(0xdfe9ff), night = new THREE.Color(0x7d9be0);
  key.color.copy(night).lerp(cool, clamp(s * 1.5)).lerp(warm, clamp(s - 0.75) * 0.8); key.intensity = 0.4 + 2.5 * s;
  scene.environmentIntensity = 0.55 + 0.40 * s; desk.lampLight.intensity = 40 - 16 * s; G.bgAge = 9;
}

// ---------------------------------------------------------------- interface
function popup(text, cls, p) {
  const v = V(p.x, p.y + 0.35, p.z - 0.55).project(camera); const e = document.createElement('div'); e.className = `pop ${cls}`; e.textContent = text;
  e.style.left = `${clamp((v.x + 1) / 2 * innerWidth, 120, innerWidth - 120)}px`; e.style.top = `${(1 - v.y) / 2 * innerHeight}px`; $('pops').append(e); setTimeout(() => e.remove(), 1000);
}
function hud(snap) {
  $('score').textContent = G.score.toLocaleString('en-US'); $('mult').textContent = `×${multiplier()}`; $('mult').classList.toggle('hot', multiplier() > 1);
  const n = loaded(); $('burst').textContent = BURST_NAMES[n] || ''; if (n !== G.loadedN) { G.loadedN = n; $('burst').classList.remove('new'); void $('burst').offsetWidth; $('burst').classList.toggle('new', n > 1); }
  $('nd').textContent = G.denied; $('ng').textContent = G.granted; if (snap) $('clock').textContent = G.clockText = '08:00';
}
function refreshScreen() { desk.drawScreen({ denied: G.denied, granted: G.granted, queue: G.queue, last: G.last }); }
function best() { const b = +localStorage.getItem('migri-best') || 0; $('best').textContent = b ? `Best shift: ${b.toLocaleString('en-US')}` : ''; return b; }

function start() { sound.unlock(); reset(); G.mode = 'play'; document.body.dataset.mode = 'play'; }
function finish() {
  G.mode = 'over'; document.body.dataset.mode = 'over'; const n = G.denied + G.granted, rate = n ? G.denied / n : 0, pr = G.denied ? G.perfect / G.denied : 0;
  const old = +localStorage.getItem('migri-best') || 0; const rec = G.score > old; if (rec) localStorage.setItem('migri-best', G.score);
  const g = rate >= 0.97 && pr >= 0.45 ? ['Director General material', 'Nobody got past you. The minister has asked for your number.']
    : rate >= 0.9 ? ['Senior Refusal Officer', 'Firm, fast and entirely without follow-up questions.']
      : rate >= 0.72 ? ['Refusal Officer', 'Solid work. A few people did manage to stay in the country.']
        : rate >= 0.4 ? ['Trainee', 'You hesitate. We noticed. Please see the poster about hesitating.']
          : ['Suspiciously humane', `${G.granted} people can stay, thanks to you. Please hand in your stamp.`];
  $('grade').textContent = g[0]; $('quote').textContent = `“${g[1]}”`; $('rs').textContent = G.score.toLocaleString('en-US'); $('rd').textContent = G.denied; $('rp').textContent = G.perfect; $('rg').textContent = G.granted; $('rk').textContent = G.bestStreak; $('rx').textContent = G.extra;
  $('rec').textContent = rec ? 'New best shift' : !old ? '' : `Best shift: ${Math.max(old, G.score).toLocaleString('en-US')}`; best(); $('again').disabled = true; setTimeout(() => { $('again').disabled = false; }, 700);
}
function pause(on) { if (on && G.mode === 'play') { G.mode = 'pause'; document.body.dataset.mode = 'pause'; } else if (!on && G.mode === 'pause') { G.mode = 'play'; document.body.dataset.mode = 'play'; sound.unlock(); prev = 0; } }

function bind() {
  $('start').onclick = start; $('again').onclick = start; $('pauseb').onclick = () => pause(true); $('paused').onclick = () => pause(false);
  const lab = () => { $('soundb').setAttribute('aria-label', sound.on ? 'Mute sound' : 'Turn sound on'); $('soundb').classList.toggle('off', !sound.on); }; lab(); $('soundb').onclick = () => { sound.unlock(); sound.toggle(); lab(); };
  $('view').addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.button) return; sound.unlock(); press(); });
  addEventListener('keydown', (e) => { if (e.repeat) return; if (e.code === 'Escape' || e.code === 'KeyP') return pause(G.mode === 'play'); if (e.code !== 'Space' && e.code !== 'Enter') return; if (e.target.closest?.('button') && G.mode !== 'play') return; e.preventDefault(); if (G.mode === 'play') press(); else if (G.mode === 'title') start(); else if (G.mode === 'pause') pause(false); else if (G.mode === 'over' && !$('again').disabled) start(); });
  addEventListener('contextmenu', (e) => e.preventDefault()); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
}

// ---------------------------------------------------------------- main loop
let prev = 0, slow = 0, frames = 0, acc = 0;
function draw() { G.bgAge += 1; if (G.bgAge > 24) { G.bgAge = 0; } if (G.bgAge === 0 || G.bgAge >= 9 && G.bgAge < 11 || !scene.background) scene.background = room.render(camera, G.t); renderer.render(scene, camera); }
const setShadow = (l, n) => { l.shadow.mapSize.setScalar(n); l.shadow.map?.dispose(); l.shadow.map = null; };
const TIERS = [() => { quality = 0.85; }, () => { quality = 0.7; setShadow(key, 1536); }, () => { desk.lampLight.castShadow = false; }, () => { quality = 0.55; setShadow(key, 1024); }];
function lighter() { const t = TIERS[G.tier = (G.tier ?? -1) + 1]; if (t) { t(); resize(); } }
function loop(now) {
  requestAnimationFrame(loop); if (!prev) prev = now; const raw = (now - prev) / 1000; prev = now;
  if (G.mode !== 'pause') { let dt = Math.min(raw, 0.1); while (dt > 0) { const h = Math.min(dt, 1 / 60); step1(h); dt -= h; } }
  draw();
  // keep it smooth on weak devices: judge every 0.8 s and shed detail step by step
  if (raw < 1.5) { acc += raw; frames++; if (acc > 0.8 && frames > 2) { const f = acc / frames; frames = 0; acc = 0; slow = f > 0.0215 ? slow + (f > 0.045 ? 2 : 1) : 0; if (slow >= 2) { slow = 0; lighter(); } } }
}

Object.assign(G, { info: () => ({ ...renderer.info.render }), step: step1, draw, press, start, pause, spotX: () => (G.top ? G.top.mesh.localToWorld(V(G.top.form.spot.x, 0, G.top.form.spot.z)).x : null) });
G.manual = /[?&#]manual/.test(location.href);
$('view').addEventListener('webglcontextlost', () => location.reload());
bind(); boot().catch((e) => { console.error(e); $('loadmsg').textContent = 'This browser could not start the 3D view. Please try another browser or device.'; });

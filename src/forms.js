// The permit applications. Every form is a unique canvas with one marked
// decision box; FORM.spot gives its centre in sheet space (see paper.js).
import { canvas, rng } from './textures.js';

export const PW = 2.1, PH = 2.97;         // A4 in world units
export const SPOT_W = 1.26, SPOT_H = 0.53; // decision box

const DATA = [
  ['Residence', 'Application to stay where one already lives', 'Amal Darwish', 'Nurse', 'I have a job, a home and a dog here.'],
  ['Work', 'Application to do a job nobody else wants', 'Joseph Okello', 'Bus driver', 'They told me you need drivers.'],
  ['Family', 'Application to eat dinner together', 'Leyla Karimi', 'Mother of two', 'My children are already here.'],
  ['Study', 'Application to pay tuition', 'Rohan Shrestha', 'Engineering student', 'Term starts on Monday. Please hurry.'],
  ['Extension', 'Application to extend the previous extension', 'Olga Petrenko', 'Pastry chef', 'This is my seventh extension.'],
  ['Seasonal', 'Application to pick berries in the rain', 'Somchai Boonmee', 'Berry picker', 'The blueberries will not wait.'],
  ['Research', 'Application to improve national statistics', 'Dr. Mei Lin Zhao', 'Professor', 'Your ministry invited me.'],
  ['Meta', 'Permit to apply for a permit', 'Carlos Mendoza', 'Applicant', 'Form 7B told me to fill in form 7A.'],
  ['Travel', 'Application to visit own grandmother', 'Fatima Noor', 'Granddaughter', 'She turns 90 this summer.'],
  ['Business', 'Application to create twelve jobs', 'Tariq Aziz Khan', 'Entrepreneur', 'The office is rented. I am hiring.'],
  ['Marriage', 'Application to prove that love is real', 'Priya Lindqvist', 'Newlywed', 'We enclosed 214 photos of us.'],
  ['Permanent', 'Application to stop filling in applications', 'Ivan Horvat', 'Carpenter', 'Twenty years. I pay my taxes. I ski.'],
];
const SPOTS = [[0.30, 0.42], [-0.34, 0.10], [0.05, 0.62], [0.36, -0.12], [-0.12, 0.34], [0.38, 0.60],
  [-0.38, 0.48], [0.20, 0.02], [-0.25, -0.18], [0.10, 0.22], [-0.05, -0.05], [-0.36, 0.66]];

const INK = '#1d2230', RULE = '#6d7686', LABEL = '#3f4756', BLUE = '#0f2f7c';

function crest(x, cx, cy, s) { // a closed door in a shield
  x.save(); x.translate(cx, cy); x.scale(s, s); x.fillStyle = '#12355f';
  x.beginPath(); x.moveTo(-30, -36); x.lineTo(30, -36); x.lineTo(30, 6); x.quadraticCurveTo(28, 32, 0, 44); x.quadraticCurveTo(-28, 32, -30, 6); x.fill();
  x.fillStyle = '#fff'; x.fillRect(-13, -24, 26, 46); x.fillStyle = '#12355f'; x.fillRect(-10, -21, 20, 40);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(5, 0, 2.6, 0, 7); x.fill(); x.fillRect(-17, 22, 34, 3); x.restore();
}

function portrait(x, X, Y, W, H, r) {
  x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip();
  const g = x.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, '#d9dee4'); g.addColorStop(1, '#b4bbc4'); x.fillStyle = g; x.fillRect(X, Y, W, H);
  const cx = X + W / 2, cy = Y + H * 0.43; const skins = ['#e2b593', '#c98f68', '#a36a45', '#7a4c31', '#d7a47e']; const hair = ['#1c1512', '#3a251a', '#6a4526', '#8b8782', '#23201f'];
  const sk = skins[r() * 5 | 0], hc = hair[r() * 5 | 0], cl = ['#39465c', '#5c3b3f', '#3e5647', '#74695a', '#2b2b30'][r() * 5 | 0]; const long = r() > 0.5;
  x.filter = 'blur(1.2px)';
  x.fillStyle = hc; if (long) { x.beginPath(); x.ellipse(cx, cy + H * 0.09, W * 0.29, H * 0.32, 0, 0, 7); x.fill(); }
  x.fillStyle = cl; x.beginPath(); x.ellipse(cx, Y + H * 1.04, W * 0.47, H * 0.30, 0, 0, 7); x.fill();
  x.fillStyle = sk; x.fillRect(cx - W * 0.09, cy + H * 0.12, W * 0.18, H * 0.22);
  x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(cx - W * 0.09, cy + H * 0.17, W * 0.18, H * 0.06);
  x.fillStyle = sk; x.beginPath(); x.ellipse(cx, cy, W * 0.195, H * 0.205, 0, 0, 7); x.fill();
  x.fillStyle = hc; x.beginPath(); x.ellipse(cx, cy - H * 0.135, W * 0.205, H * 0.10, 0, Math.PI, 0); x.ellipse(cx, cy - H * 0.125, W * 0.2, H * 0.045, 0, 0, Math.PI); x.fill();
  if (!long && r() > 0.5) { x.globalAlpha = 0.55; x.beginPath(); x.ellipse(cx, cy + H * 0.13, W * 0.15, H * 0.085, 0, 0, 7); x.fill(); x.globalAlpha = 1; }
  x.fillStyle = '#20191a'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(cx + s * W * 0.075, cy - 2, 5, 3.6, 0, 0, 7); x.fill(); x.fillRect(cx + s * W * 0.075 - 9, cy - 15, 18, 3); }
  x.fillStyle = 'rgba(90,30,20,.35)'; x.fillRect(cx - 3, cy + 8, 6, 15); x.fillStyle = '#8d4a42'; x.fillRect(cx - 13, cy + H * 0.115, 26, 4);
  const sh = x.createLinearGradient(X, 0, X + W, 0); sh.addColorStop(0, 'rgba(255,255,255,.16)'); sh.addColorStop(1, 'rgba(0,0,0,.26)'); x.filter = 'none'; x.fillStyle = sh; x.fillRect(X, Y, W, H);
  x.restore(); x.strokeStyle = RULE; x.lineWidth = 2; x.strokeRect(X, Y, W, H);
}

export function drawForm(i, scale) {
  const W = 1024, H = 1448; const [c, x] = canvas(Math.round(W * scale), Math.round(H * scale)); x.scale(scale, scale);
  const [kind, sub, name, job, plea] = DATA[i]; const r = rng(100 + i * 17);
  const spot = { x: SPOTS[i][0], z: SPOTS[i][1] };
  x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, W, H);
  for (let k = 0; k < 900; k++) { x.fillStyle = `rgba(120,110,90,${r() * 0.05})`; x.fillRect(r() * W, r() * H, 1 + r() * 5, 1); }
  // header
  crest(x, 92, 86, 0.95);
  x.fillStyle = '#12355f'; x.textBaseline = 'alphabetic'; x.font = '700 30px "Public Sans"'; x.fillText('Migri', 138, 80);
  x.font = '400 19px "Public Sans"'; x.fillStyle = LABEL; x.fillText('Permits and Refusals Unit', 138, 107);
  x.textAlign = 'right'; x.font = '400 19px "Public Sans"'; x.fillText(`Form KP-${404 + i * 13}  ·  page 1 of 38`, W - 62, 68); x.textAlign = 'left';
  x.fillStyle = '#111'; let bx = W - 300; while (bx < W - 66) { const w = 1 + (r() * 4 | 0); x.fillRect(bx, 80, w, 34); bx += w + 1 + (r() * 4 | 0); }
  x.fillStyle = '#12355f'; x.fillRect(62, 136, W - 124, 5);
  x.fillStyle = INK; x.font = '800 142px "Public Sans"'; x.fillText('PERMIT', 54, 268);
  x.font = '700 30px "Public Sans"'; x.fillText(kind, 64, 322); const kw = x.measureText(kind).width;
  x.font = '400 25px "Public Sans"'; x.fillStyle = LABEL; x.fillText(sub, 64 + kw + 14, 322, W - 330 - kw);
  portrait(x, W - 62 - 176, 160, 176, 214, r);

  const field = (X, Y, w, label, val, font = '600 42px Caveat', col = BLUE) => {
    x.font = '400 16px "Public Sans"'; x.fillStyle = LABEL; x.fillText(label, X, Y - 43);
    x.fillStyle = col; x.font = font; x.fillText(val, X + 6, Y - 8, w - 10);
    x.strokeStyle = RULE; x.lineWidth = 1.6; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + w, Y); x.stroke();
  };
  const T = '400 30px "Courier Prime"';
  const day = 1 + (r() * 28 | 0), mon = 1 + (r() * 12 | 0);
  const rows = [
    (y) => { field(64, y, 410, 'Full name', name); field(500, y, W - 562, 'Occupation', job); },
    (y) => { field(64, y, 230, 'Date of birth', `${day}.${mon}.${1955 + (r() * 48 | 0)}`, T, INK); field(320, y, 230, 'Case number', `${1000 + (r() * 8999 | 0)}/${(r() * 899 | 0) + 100}`, T, INK); field(576, y, W - 638, 'In the queue since', `${1 + (r() * 28 | 0)}.${1 + (r() * 12 | 0)}.${2017 + (r() * 7 | 0)}`, T, INK); },
    (y) => field(64, y, W - 126, 'Grounds for the application', plea, '600 46px Caveat'),
    (y) => { x.font = '400 21px "Public Sans"'; ['Has a job', 'Has a home', 'Speaks the language', 'Is polite'].forEach((t, k) => { const X = 64 + [0, 170, 350, 610][k]; x.strokeStyle = INK; x.lineWidth = 2; x.strokeRect(X, y - 32, 22, 22); x.fillStyle = INK; x.fillText(t, X + 32, y - 14); if (r() > 0.2) { x.strokeStyle = BLUE; x.lineWidth = 4; x.beginPath(); x.moveTo(X + 3, y - 22); x.lineTo(X + 10, y - 13); x.lineTo(X + 27, y - 39); x.stroke(); } }); },
    (y) => { field(64, y, 540, 'Address', ['Kaisaniemenkatu 4 B 12', 'Hämeentie 77 A 3', 'Kauppakatu 19', 'Rantatie 5 C 28'][r() * 4 | 0]); field(630, y, W - 692, 'Attachments', `${3 + (r() * 60 | 0)} pcs`, T, INK); },
    (y) => para(64, y - 48, W - 126, 3),
    (y) => field(64, y, W - 126, 'Additional information', ['I am happy to answer any questions.', 'I called 41 times. I am still on hold.', 'I attached everything. Twice.', 'Thank you for your time!'][r() * 4 | 0], '600 42px Caveat'),
    (y) => para(64, y - 48, W - 126, 3),
    (y) => field(64, y, W - 126, 'References', ['Employer, landlord, neighbours, football team', 'My boss wrote four letters', 'See attachments 1 to 58'][r() * 3 | 0]),
    (y) => para(64, y - 48, W - 126, 3),
  ];
  const WORDS = 'the applicant shall provide all documents in triplicate and any missing document may lead to refusal while all complete applications are considered in the order determined by the authority pursuant to section nine which refers to section four of this form'.split(' ');
  function para(X, Y, w, n) {
    x.font = '400 14.5px "Public Sans"'; x.fillStyle = '#4c5463'; let k = r() * WORDS.length | 0;
    for (let l = 0; l < n; l++) { let s = ''; while (true) { const q = s + WORDS[k % WORDS.length] + ' '; if (x.measureText(q).width > w) break; s = q; k++; } x.fillText(s, X, Y + l * 20); }
  }
  const cx = (spot.x / PW + 0.5) * W, cy = (spot.z / PH + 0.5) * H, sw = SPOT_W / PW * W, sh = SPOT_H / PH * H;
  const top = cy - sh / 2 - 34, bot = cy + sh / 2 + 24;
  let y = 430, n = 0;
  while (y < 1300 && n < rows.length) {
    if (y > top && y - 62 < bot) { y = bot + 66; continue; }
    rows[n++](y); y += 77;
  }
  // decision box
  const L = cx - sw / 2, R = cx + sw / 2, Tp = cy - sh / 2;
  if (L - 64 > 110) para(64, Tp + 20, L - 64 - 26, Math.floor(sh / 20));
  if (W - 62 - R > 110) para(R + 26, Tp + 20, W - 62 - R - 26, Math.floor(sh / 20));
  x.fillStyle = '#fcf3ee'; x.fillRect(L, Tp, sw, sh);
  x.strokeStyle = '#c2402f'; x.lineWidth = 3.5; x.setLineDash([15, 9]); x.strokeRect(L, Tp, sw, sh); x.setLineDash([]);
  x.lineWidth = 9; const q = 34;
  for (const [a, b, da, db] of [[L, Tp, 1, 1], [R, Tp, -1, 1], [L, Tp + sh, 1, -1], [R, Tp + sh, -1, -1]]) { x.beginPath(); x.moveTo(a + da * q, b); x.lineTo(a, b); x.lineTo(a, b + db * q); x.stroke(); }
  x.fillStyle = '#c2402f'; x.font = '700 20px "Public Sans"'; x.fillText('DECISION  ·  stamp here', L, Tp - 11);
  x.globalAlpha = 0.45; x.lineWidth = 2.5; x.beginPath(); x.arc(cx, cy, 34, 0, 7); x.moveTo(cx - 52, cy); x.lineTo(cx + 52, cy); x.moveTo(cx, cy - 52); x.lineTo(cx, cy + 52); x.stroke(); x.globalAlpha = 1;
  // signature
  x.strokeStyle = RULE; x.lineWidth = 1.6; x.beginPath(); x.moveTo(64, 1368); x.lineTo(470, 1368); x.stroke();
  x.font = '400 16px "Public Sans"'; x.fillStyle = LABEL; x.fillText('Signature of the applicant', 64, 1392); x.textAlign = 'right'; x.fillText('Processing fee is not refundable', W - 62, 1392); x.textAlign = 'left';
  x.fillStyle = BLUE; x.font = '400 34px "Homemade Apple"'; x.fillText(name.split(' ').slice(-2).join(' '), 84, 1352, 370);
  return { canvas: c, spot, name, kind };
}
export const FORM_COUNT = DATA.length;

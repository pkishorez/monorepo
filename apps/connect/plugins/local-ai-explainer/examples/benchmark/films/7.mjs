const TAU = Math.PI * 2;
const INK = '#2b2a26';
const GOLD = '#f4b93a';
const GOLD_HI = '#ffe08a';
const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x, a, b) => cl((x - a) / (b - a));
const ss = (x) => x * x * (3 - 2 * x);
const sm = (x) => x * x * x * (x * (x * 6 - 15) + 10);
const eo = (x) => 1 - (1 - x) * (1 - x) * (1 - x);
const lerp = (a, b, f) => a + (b - a) * f;
const back = (x) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);

const CAM = [
  [0, -250, 50, 2.6],
  [0.04, -250, 50, 2.5],
  [0.17, 250, 50, 2.5],
  [0.21, 250, 48, 2.45],
  [0.31, 0, -20, 1.2],
  [0.47, 0, -10, 1.28],
  [0.56, 0, 64, 2.3],
  [0.68, 0, 62, 2.4],
  [0.78, 250, -5, 2.3],
  [0.93, 250, -15, 2.45],
  [1.1, -345, 10, 1.75],
  [1.45, -350, 20, 1.85],
  [1.58, 250, 10, 2.0],
  [1.92, 250, 45, 2.6],
  [2.1, 0, 20, 1.15],
  [2.45, 0, 20, 1.2],
  [2.6, 250, 84, 5.0],
  [3.0, 250, 84, 5.6],
  [3.4, 244, 80, 4.3],
  [3.5, 244, 80, 4.3],
  [3.66, 0, 30, 1.18],
  [4.0, 0, 30, 1.24],
  [4.14, 0, 70, 2.4],
  [4.28, 0, 70, 2.5],
  [4.42, 0, 44, 1.5],
  [4.7, 0, 30, 1.42],
  [5.0, 0, -45, 1.1],
  [5.08, 0, -45, 1.1],
  [5.2, -330, 40, 1.55],
  [5.3, -330, 40, 1.6],
  [5.42, 250, -20, 1.35],
  [5.5, 250, -22, 1.38],
  [5.72, 10, -110, 0.93],
  [6.0, 10, -112, 0.96],
  [6.12, 258, -240, 1.9],
  [6.5, 250, -60, 2.2],
  [6.68, 250, 80, 3.6],
  [6.8, 250, 80, 3.8],
  [6.97, 40, -108, 0.95],
  [7.01, 40, -108, 0.95],
];

const SEASON = [
  [1.9, 1],
  [3.0, 1],
  [3.45, 2],
  [4.08, 2],
  [5.0, 10],
  [5.45, 10],
  [5.72, 20],
  [7.01, 20],
];

function keyed(keys, p, ease) {
  const n = keys.length;
  if (p <= keys[0][0]) return keys[0];
  if (p >= keys[n - 1][0]) return keys[n - 1];
  let k = 0;
  for (let j = 0; j < n - 1; j++) if (keys[j][0] <= p) k = j;
  const a = keys[k];
  const b = keys[k + 1];
  const f = ease(seg(p, a[0], b[0]));
  const out = [p];
  for (let j = 1; j < a.length; j++) out.push(lerp(a[j], b[j], f));
  return out;
}

function gear(c, x, y, r, n, rot, fill, stroke, lw) {
  const N = n * 4;
  const th = Math.min(6, r * 0.2);
  c.beginPath();
  for (let k = 0; k < N; k++) {
    const a = rot + ((k - 0.5) / N) * TAU;
    const rr = k % 4 < 2 ? r + th : r - 1;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (k === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = lw || 1.5;
    c.stroke();
  }
}

function seed(c, x, y, r, rot, fill, line) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.beginPath();
  c.moveTo(0, -r * 1.25);
  c.bezierCurveTo(r * 1.05, -r * 0.6, r * 0.95, r * 0.9, 0, r);
  c.bezierCurveTo(-r * 0.95, r * 0.9, -r * 1.05, -r * 0.6, 0, -r * 1.25);
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = line;
  c.lineWidth = Math.max(0.6, r * 0.16);
  c.stroke();
  c.beginPath();
  c.arc(-r * 0.2, -r * 0.1, r * 0.5, 3.4, 4.7);
  c.strokeStyle = 'rgba(255,255,255,0.6)';
  c.lineWidth = Math.max(0.5, r * 0.14);
  c.stroke();
  c.restore();
}

function leaf(c, x, y, ang, s, fill) {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(s * 0.6, -s * 0.6, 0, -s * 1.7);
  c.quadraticCurveTo(-s * 0.6, -s * 0.6, 0, 0);
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = 'rgba(38,52,34,0.7)';
  c.lineWidth = 0.8;
  c.stroke();
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, -s * 1.3);
  c.stroke();
  c.restore();
}

function tree(c, x, y, G, t, pod, trace) {
  if (G <= 0.002) return;
  const g = Math.min(1, G);
  const Gc = Math.max(1, G);
  const len0 = (58 + 64 * Math.pow((Gc - 1) / 56.3, 0.8)) * g;
  const lv = 1 + (Math.log(Gc) / Math.log(57.3)) * 5.2;
  const maxD = Math.min(6, Math.ceil(lv) - 1);
  const q = trace * (maxD + 1);
  const lw0 = 2.2 + len0 * 0.045;
  c.lineCap = 'round';
  const rec = (bx, by, a, len, d, idx) => {
    const k = cl(lv - d);
    if (k < 0.02) return;
    const ke = 1 - (1 - k) * (1 - k);
    const L = len * ke;
    const a2 = a + Math.sin(t * 1.3 + d * 1.7 + idx * 2.3) * 0.012 * (d + 1);
    const ex = bx + Math.sin(a2) * L;
    const ey = by - Math.cos(a2) * L;
    const bend = (idx % 2 ? 1 : -1) * L * 0.14;
    const mx = (bx + ex) / 2 + Math.cos(a2) * bend;
    const my = (by + ey) / 2 + Math.sin(a2) * bend;
    const lw = Math.max(1.3, lw0 * Math.pow(0.68, d));
    c.beginPath();
    c.moveTo(bx, by);
    c.quadraticCurveTo(mx, my, ex, ey);
    c.strokeStyle = d === 0 ? '#4b4030' : '#3f5a3a';
    c.lineWidth = lw;
    c.stroke();
    const ck = d < 6 ? cl(lv - d - 1) : 0;
    const ls = (7 + len * 0.07) * ke;
    leaf(c, ex, ey, a2 - 1.05, ls, '#5e8a4f');
    leaf(c, ex, ey, a2 + 1.0, ls * 0.92, '#7ba05b');
    if (ck > 0.02) {
      const sp = 0.4 + 0.09 * Math.sin(idx * 1.9 + d * 0.7);
      rec(ex, ey, a2 - sp, len * 0.74, d + 1, idx * 2 + 1);
      rec(ex, ey, a2 + sp * 0.92, len * 0.74, d + 1, idx * 2 + 2);
    }
    if (trace > 0) {
      const f = cl(q - (maxD - d));
      if (f > 0.01) {
        const s = 1 - f;
        const sx = lerp(lerp(bx, mx, s), lerp(mx, ex, s), s);
        const sy = lerp(lerp(by, my, s), lerp(my, ey, s), s);
        c.beginPath();
        c.moveTo(sx, sy);
        c.quadraticCurveTo(lerp(mx, ex, s), lerp(my, ey, s), ex, ey);
        c.strokeStyle = 'rgba(255,214,110,0.35)';
        c.lineWidth = lw + 5;
        c.stroke();
        c.strokeStyle = GOLD;
        c.lineWidth = Math.max(1.6, lw * 0.6);
        c.stroke();
        if (f < 0.98) {
          c.beginPath();
          c.arc(sx, sy, lw * 0.9 + 2, 0, TAU);
          c.fillStyle = GOLD_HI;
          c.fill();
        }
      }
    }
    const ps = pod * (1 - cl(ck * 5));
    if (ps > 0.02) {
      const r = (3 + len * 0.045) * ps;
      c.beginPath();
      c.arc(ex, ey - r * 0.4, r, 0, TAU);
      c.fillStyle = GOLD;
      c.fill();
      c.strokeStyle = '#8a5a12';
      c.lineWidth = 0.9;
      c.stroke();
      c.beginPath();
      c.arc(ex - r * 0.3, ey - r * 0.7, r * 0.3, 0, TAU);
      c.fillStyle = GOLD_HI;
      c.fill();
    }
  };
  rec(x, y, 0.02 * Math.sin(t * 0.7 + x), len0, 0, 0);
  return len0;
}

function potShell(c, x) {
  c.beginPath();
  c.moveTo(x - 78, 10);
  c.lineTo(x + 78, 10);
  c.lineTo(x + 60, 156);
  c.lineTo(x - 60, 156);
  c.closePath();
  c.fillStyle = '#b85c3c';
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.stroke();

  c.beginPath();
  c.moveTo(x - 69, 14);
  c.lineTo(x + 69, 14);
  c.lineTo(x + 52, 148);
  c.lineTo(x - 52, 148);
  c.closePath();
  c.fillStyle = '#35271f';
  c.fill();
  c.fillStyle = 'rgba(255,235,200,0.07)';
  for (let k = 0; k < 16; k++) {
    const sx = x + Math.sin(k * 12.9) * 46;
    const sy = 24 + ((k * 37) % 118);
    c.fillRect(sx, sy, 2.2, 1.4);
  }
}

function potRim(c, x) {
  c.fillStyle = '#cd6f48';
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x - 86, -4);
  c.lineTo(x + 86, -4);
  c.lineTo(x + 84, 15);
  c.lineTo(x - 84, 15);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.22)';
  c.fillRect(x - 80, -1, 160, 3);
  c.fillStyle = '#c9a04a';
  for (let k = -1; k <= 1; k++) {
    c.beginPath();
    c.arc(x + k * 58, 6, 2.6, 0, TAU);
    c.fill();
  }
}

export default function draw(c, { t, i, u, p }) {
  const P = Math.max(
    0,
    Math.min(7, Number.isFinite(p) ? p : (i || 0) + (u || 0)),
  );
  const T = t || 0;

  const g0 = ss(seg(P, 0.55, 0.98));
  const fL1 = seg(P, 1.1, 1.42);
  const fR1 = seg(P, 1.55, 1.9);
  const late = P >= 1.9;
  const S = late ? keyed(SEASON, P, ss)[1] : 0;
  const whole = Math.floor(S + 1e-6);
  const frac = late ? S - whole : 0;
  const sc = late ? S : 0.6 * g0 + 0.4 * ss(seg(P, 1.0, 1.9));
  const Gr = late ? 10 * Math.pow(1.1, S) - 10 : g0;
  let landed = 0;
  for (let j = 0; j < 10; j++) if (P >= 0.33 + j * 0.015) landed++;
  const leftVal =
    P < 0.5 ? landed : late ? 10 + whole : 10 + (fL1 >= 1 ? 1 : 0);
  const rightVal = P < 0.5 ? landed : late ? 10 + Gr : 10 + (fR1 >= 1 ? 1 : 0);
  const jarCount = late ? whole : fL1 >= 1 ? 1 : 0;
  const flyL = late ? (S < 20 ? seg(frac, 0.6, 1) : 0) : fL1;
  const podCycle = ss(seg(frac, 0.05, 0.55)) * (frac < 0.6 ? 1 : 0);
  const podL = late ? podCycle : ss(seg(P, 0.74, 0.98)) * (fL1 > 0 ? 0 : 1);
  const podR = late ? podCycle : ss(seg(P, 0.74, 0.98)) * (fR1 > 0 ? 0 : 1);
  const trace = ss(seg(P, 6.08, 6.56));
  const thread = seg(P, 6.52, 6.68);
  const rootGlow = ss(seg(P, 6.64, 6.92));
  const e2 = late ? seg(S, 1, 2) : 0;

  const cam = keyed(CAM, P, sm);
  const cx = cam[1] + Math.sin(T * 0.31) * 3;
  const cy = cam[2] + Math.sin(T * 0.23 + 1) * 2;
  const z = cam[3] * (1 + 0.008 * Math.sin(T * 0.19));

  const bg = c.createLinearGradient(0, 0, 0, 720);
  bg.addColorStop(0, '#f6ecd6');
  bg.addColorStop(1, '#e6d5b2');
  c.fillStyle = bg;
  c.fillRect(0, 0, 1280, 720);
  const sea = Math.sin(sc * TAU);
  c.fillStyle =
    sea > 0
      ? `rgba(236,150,60,${sea * 0.06})`
      : `rgba(70,130,165,${-sea * 0.07})`;
  c.fillRect(0, 0, 1280, 720);
  const BG = [
    [200, 170, 150, 28, 1],
    [1040, 120, 110, 22, -1.4],
    [640, 330, 210, 40, 0.6],
    [1180, 470, 130, 24, 1.2],
    [90, 520, 90, 18, -1.7],
  ];
  for (let k = 0; k < BG.length; k++) {
    const b = BG[k];
    const bx = b[0] - cx * 0.16 * z;
    const by = b[1] - cy * 0.16 * z;
    const rr = b[2] * (0.8 + z * 0.12);
    gear(
      c,
      bx,
      by,
      rr,
      b[3],
      (T * 0.04 + sc * 0.35) * b[4],
      null,
      'rgba(120,88,36,0.13)',
      2,
    );
    c.beginPath();
    c.arc(bx, by, rr * 0.55, 0, TAU);
    c.stroke();
    c.beginPath();
    c.arc(bx, by, rr * 0.12, 0, TAU);
    c.stroke();
  }

  c.save();
  c.translate(640, 360);
  c.scale(z, z);
  c.translate(-cx, -cy);
  c.lineJoin = 'round';

  c.fillStyle = '#27231f';
  c.fillRect(-3000, 156, 6000, 1600);
  c.fillStyle = '#8a6a2c';
  c.fillRect(-3000, 156, 6000, 12);
  c.fillStyle = '#d2ad5c';
  c.fillRect(-3000, 156, 6000, 2.5);
  const train = [
    [0, 206, 30, 14, -1],
    [-55, 218, 21, 10, 1.43],
    [55, 218, 21, 10, 1.43],
    [-100, 240, 24, 11, -1.25],
    [100, 240, 24, 11, -1.25],
  ];
  for (let k = 0; k < train.length; k++) {
    const g = train[k];
    gear(
      c,
      g[0],
      g[1],
      g[2],
      g[3],
      sc * TAU * 0.25 * g[4] + k,
      '#6f5524',
      '#1b1815',
      1.5,
    );
    c.beginPath();
    c.arc(g[0], g[1], g[2] * 0.3, 0, TAU);
    c.fillStyle = '#1b1815';
    c.fill();
  }

  const dx = 0;
  const dy = 70;
  for (let side = -1; side <= 1; side += 2) {
    const a = side < 0 ? seg(P, 4.3, 4.42) : seg(P, 4.52, 4.64);
    if (a <= 0) continue;
    const s = back(a);
    const gx = dx + side * 112;
    const gy = dy + 14;
    c.save();
    c.translate(gx, gy);
    c.scale(s, s);
    gear(
      c,
      0,
      0,
      36,
      12,
      -sc * TAU * 0.25 * (20 / 12) * side + 0.13,
      '#b98b34',
      INK,
      1.6,
    );
    c.beginPath();
    c.arc(0, 0, 26, 0, TAU);
    c.fillStyle = side < 0 ? '#f3ead4' : '#fff0c2';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 1.4;
    c.stroke();
    c.fillStyle = side < 0 ? INK : '#8a5206';
    c.font = 'bold 20px Georgia';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(side < 0 ? '+1' : '×1.1', 0, 1);
    c.restore();
  }
  gear(c, dx, dy, 70, 20, sc * TAU * 0.25, '#c49a3f', INK, 1.8);
  c.beginPath();
  c.arc(dx, dy, 58, 0, TAU);
  c.fillStyle = '#f5ecd8';
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.stroke();
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * TAU;
    const r0 = k % 10 === 0 ? 44 : k % 5 === 0 ? 48 : 52;
    c.beginPath();
    c.moveTo(dx + Math.sin(a) * r0, dy - Math.cos(a) * r0);
    c.lineTo(dx + Math.sin(a) * 55, dy - Math.cos(a) * 55);
    c.strokeStyle = k % 10 === 0 ? '#9a3b22' : 'rgba(43,42,38,0.6)';
    c.lineWidth = k % 10 === 0 ? 2.2 : 1;
    c.stroke();
  }
  c.fillStyle = 'rgba(43,42,38,0.7)';
  c.font = 'bold 7px Arial';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('S E A S O N', dx, dy - 24);
  c.fillStyle = INK;
  c.font = 'bold 26px Georgia';
  c.fillText(String(Math.floor(sc + 1e-6)), dx, dy + 27);

  const ha = (sc - Math.floor(sc + 1e-6)) * TAU;
  c.beginPath();
  c.moveTo(dx, dy);
  c.arc(dx, dy, 40, -Math.PI / 2, -Math.PI / 2 + ha);
  c.closePath();
  c.fillStyle = 'rgba(244,185,58,0.3)';
  c.fill();
  c.save();
  c.translate(dx, dy);
  c.rotate(ha);
  c.beginPath();
  c.moveTo(-3.2, 8);
  c.lineTo(0, -47);
  c.lineTo(3.2, 8);
  c.closePath();
  c.fillStyle = '#9a3b22';
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 1;
  c.stroke();
  c.restore();
  c.beginPath();
  c.arc(dx, dy, 5.5, 0, TAU);
  c.fillStyle = '#c49a3f';
  c.fill();
  c.strokeStyle = INK;
  c.stroke();

  const jx = lerp(-760, -430, eo(seg(P, 0.9, 1.07)));
  const slot = (k) => {
    const row = Math.floor(k / 3);
    return [jx + ((k % 3) - 1) * 21 + (row % 2 ? 4 : -4), 145 - row * 15];
  };
  c.beginPath();
  c.moveTo(jx - 30, 14);
  c.lineTo(jx + 30, 14);
  c.lineTo(jx + 30, 30);
  c.quadraticCurveTo(jx + 38, 36, jx + 38, 48);
  c.lineTo(jx + 38, 146);
  c.quadraticCurveTo(jx + 38, 156, jx + 28, 156);
  c.lineTo(jx - 28, 156);
  c.quadraticCurveTo(jx - 38, 156, jx - 38, 146);
  c.lineTo(jx - 38, 48);
  c.quadraticCurveTo(jx - 38, 36, jx - 30, 30);
  c.closePath();
  c.fillStyle = 'rgba(176,214,208,0.3)';
  c.fill();
  for (let k = 0; k < jarCount && k < 21; k++) {
    const s = slot(k);
    seed(c, s[0], s[1], 7, k * 1.7 + 0.4, GOLD, '#8a5a12');
  }
  c.strokeStyle = 'rgba(40,66,66,0.85)';
  c.lineWidth = 2;
  c.stroke();
  c.beginPath();
  c.moveTo(jx - 29, 56);
  c.lineTo(jx - 29, 138);
  c.strokeStyle = 'rgba(255,255,255,0.6)';
  c.lineWidth = 3;
  c.stroke();
  c.fillStyle = '#8a6a2c';
  c.strokeStyle = INK;
  c.lineWidth = 1.5;
  c.fillRect(jx - 34, 8, 68, 8);
  c.strokeRect(jx - 34, 8, 68, 8);

  tree(c, -250, 16, g0, T, podL, 0);
  const len0 = tree(c, 250, 16, Gr, T + 2.1, podR, trace) || 0;

  for (let side = -1; side <= 1; side += 2) {
    const x = side * 250;
    potShell(c, x);

    const rf = side < 0 ? g0 : cl(0.35 * g0 + (Gr - 1) / 20);
    for (let r = 0; r < 5; r++) {
      const tx = x + (r - 2) * 24;
      const ty = 16 + (70 + (r % 2) * 46) * rf;
      c.beginPath();
      c.moveTo(x, 16);
      c.quadraticCurveTo(x + (r - 2) * 4, 16 + (ty - 16) * 0.6, tx, ty);
      c.strokeStyle = 'rgba(222,200,160,0.45)';
      c.lineWidth = 1.4;
      c.stroke();
      if (side > 0 && rootGlow > 0) {
        c.strokeStyle = `rgba(255,205,90,${rootGlow * (0.7 + 0.2 * Math.sin(T * 3 + r))})`;
        c.lineWidth = 2.6;
        c.stroke();
      }
    }

    for (let j = 0; j < 10; j++) {
      const st = 0.2 + j * 0.015 + (side > 0 ? 0.008 : 0);
      const f = seg(P, st, st + 0.13);
      if (f <= 0) continue;
      const sx = x + ((j % 5) - 2) * 24;
      const sy = j < 5 ? 40 : 62;
      const settle =
        f >= 1 ? Math.sin(seg(P, st + 0.13, st + 0.17) * Math.PI) * -3 : 0;
      seed(
        c,
        sx + (1 - f) * (j - 4.5) * 6,
        sy - 420 * (1 - f * f) + settle,
        7,
        j * 0.7 + (1 - f) * 5,
        '#dcc69a',
        '#1c1712',
      );
    }
    potRim(c, x);
  }

  const hx = 250;
  const hy = 86;
  if (late && Gr > 2.1) {
    const n = Gr - 2.1;
    c.fillStyle = GOLD;
    for (let k = 0; k < 60 && k < n; k++) {
      const s = Math.sqrt(cl(n - k));
      c.beginPath();
      c.arc(
        hx + ((k % 10) - 4.5) * 9,
        102 + Math.floor(k / 10) * 8,
        3.3 * s,
        0,
        TAU,
      );
      c.fill();
    }
  }
  if (e2 > 0) {
    const a1 = ss(seg(e2, 0.25, 0.85));
    seed(c, hx + 24, hy, 7 * a1, 0.5, GOLD, '#8a5a12');

    const sf = ss(seg(e2, 0.05, 0.6));
    c.beginPath();
    c.moveTo(hx - 3, hy - 7);
    c.quadraticCurveTo(
      hx - 10,
      hy - 22 * sf,
      hx - 3 - 21 * sf,
      hy - 8 - 2 * sf,
    );
    c.strokeStyle = GOLD_HI;
    c.lineWidth = 1.5;
    c.lineCap = 'round';
    c.stroke();
    c.beginPath();
    c.arc(hx - 24, hy, 7, 0, TAU);
    c.strokeStyle = `rgba(255,224,138,${0.65 * sf})`;
    c.lineWidth = 0.7;
    c.stroke();
    const wf = ss(seg(e2, 0.5, 1));
    c.beginPath();
    c.moveTo(hx - 24, hy);
    c.arc(hx - 24, hy, 7, -Math.PI / 2, -Math.PI / 2 + TAU * 0.1 * wf);
    c.closePath();
    c.fillStyle = GOLD;
    c.fill();
    const la = wf * (1 - seg(P, 4.0, 4.2));
    if (la > 0.01) {
      c.fillStyle = `rgba(255,224,138,${la})`;
      c.font = 'bold 7px Arial';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('+0.1', hx - 45, hy + 1);
    }
  }
  if (thread > 0) {
    c.beginPath();
    c.moveTo(hx, 16);
    c.lineTo(hx, 16 + (hy - 24) * thread);
    c.strokeStyle = GOLD;
    c.lineWidth = 2.2;
    c.stroke();
  }

  const watch = seg(P, 2.5, 2.7) * (1 - seg(P, 3.45, 3.7)) + rootGlow;
  if (fR1 > 0) {
    let gx = hx;
    let gy = hy;
    let gr = 7.5;
    if (fR1 < 1) {
      const f = ss(fR1);
      gx = lerp(lerp(250, 318, f), lerp(318, hx, f), f);
      gy = lerp(lerp(-44, -230, f), lerp(-230, hy, f), f);
      gr = 7.5 * (1 + 0.5 * Math.sin(fR1 * Math.PI));
    }
    if (watch > 0.01) {
      const halo = c.createRadialGradient(gx, gy, 3, gx, gy, 30);
      halo.addColorStop(0, `rgba(255,214,110,${0.55 * cl(watch)})`);
      halo.addColorStop(1, 'rgba(255,214,110,0)');
      c.fillStyle = halo;
      c.fillRect(gx - 30, gy - 30, 60, 60);
      c.beginPath();
      c.arc(gx, gy, 12 + 1.4 * Math.sin(T * 3.2), 0, TAU);
      c.strokeStyle = `rgba(255,236,170,${0.8 * cl(watch)})`;
      c.lineWidth = 0.8;
      c.stroke();
    }
    seed(c, gx, gy, gr, 0.25 + (1 - fR1) * 6, GOLD, '#8a5a12');
    const puff = seg(P, 1.9, 2.02);
    if (puff > 0 && puff < 1) {
      c.beginPath();
      c.arc(hx, hy, 8 + 26 * eo(puff), 0, TAU);
      c.strokeStyle = `rgba(255,224,150,${0.8 * (1 - puff)})`;
      c.lineWidth = 1.5;
      c.stroke();
    }
  }

  if (late && frac > 0.6 && S < 20) {
    for (let m = 0; m < 6; m++) {
      const f = seg(frac, 0.6 + m * 0.03, 0.9 + m * 0.02);
      if (f <= 0 || f >= 1) continue;
      const sx = 250 + Math.sin(m * 2.4 + whole) * len0 * 0.75 * cl(Gr / 6);
      const sy = 16 - len0 * (1 + 0.45 * (m % 3));
      c.beginPath();
      c.arc(
        lerp(sx, 250 + (m - 2.5) * 11, f),
        lerp(sy, 20, f * f),
        3.6,
        0,
        TAU,
      );
      c.fillStyle = GOLD;
      c.fill();
      c.strokeStyle = '#8a5a12';
      c.lineWidth = 0.7;
      c.stroke();
    }
  }

  if (flyL > 0 && flyL < 1 && jarCount < 21) {
    const s = slot(jarCount);
    let fx;
    let fy;
    if (flyL < 0.62) {
      const f = ss(flyL / 0.62);
      fx = lerp(lerp(-250, -335, f), lerp(-335, s[0], f), f);
      fy = lerp(lerp(-44, -200, f), lerp(-200, -10, f), f);
    } else {
      const f = (flyL - 0.62) / 0.38;
      fx = s[0];
      fy = lerp(-10, s[1], f * f);
    }
    seed(c, fx, fy, 7, flyL * 7, GOLD, '#8a5a12');
  }

  const numA = seg(P, 0.3, 0.36) * (1 - ss(seg((245 - cy) * z, 322, 355)));
  if (numA > 0) {
    const pulseL = late
      ? Math.sin(Math.PI * seg(frac, 0, 0.3)) * (S > 1.001 ? 1 : 0)
      : Math.sin(Math.PI * seg(P, 1.42, 1.6));
    const rs = rightVal.toFixed(1);
    const rightText =
      P < 1.9 || rs.endsWith('.0') ? String(Math.round(rightVal)) : rs;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.save();
    c.translate(lerp(-250, -340, ss(seg(P, 0.9, 1.07))), 214);
    c.scale(1 + 0.16 * pulseL, 1 + 0.16 * pulseL);
    c.font = 'bold 58px Georgia';
    c.fillStyle = `rgba(240,229,203,${numA})`;
    c.fillText(String(leftVal), 0, 0);
    c.restore();
    c.font = 'bold 58px Georgia';
    c.fillStyle = `rgba(246,196,69,${numA})`;
    c.fillText(rightText, 250, 214);
  }
  c.restore();

  const vg = c.createRadialGradient(640, 360, 330, 640, 360, 800);
  vg.addColorStop(0, 'rgba(40,28,12,0)');
  vg.addColorStop(1, 'rgba(40,28,12,0.34)');
  c.fillStyle = vg;
  c.fillRect(0, 0, 1280, 720);
}

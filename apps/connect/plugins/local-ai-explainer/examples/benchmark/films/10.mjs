const { sin, cos, PI, max, min, abs, floor, atan, exp, log } = Math;
const TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => max(a, min(b, x));
const ease = (x) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
const mix = (a, b, k) => a + (b - a) * k;
const hash = (n) => {
  const s = sin(n * 127.1 + 311.7) * 43758.5453;
  return s - floor(s);
};
const rgba = (r, g, b, a = 1) =>
  'rgba(' +
  (r | 0) +
  ',' +
  (g | 0) +
  ',' +
  (b | 0) +
  ',' +
  clamp(a).toFixed(3) +
  ')';
const mc = (A, B, k, a = 1) =>
  rgba(mix(A[0], B[0], k), mix(A[1], B[1], k), mix(A[2], B[2], k), a);

const LX = 250;
const LY = 241;
const A0 = 0.26;
const TILT = [-0.11, -0.055, 0];
const SB = [440, 447, 468, 505, 560];
const SA = [4, 5, 8, 13, 20];
const SF = [0.02, 0.017, 0.012, 0.008, 0.0055];
const STOP = [
  [26, 58, 76],
  [21, 50, 68],
  [16, 41, 58],
  [11, 31, 47],
  [7, 22, 36],
];

function camAt(keys, t) {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0];
  if (t >= keys[n - 1][0]) return keys[n - 1];
  let k = 0;
  while (k < n - 2 && t >= keys[k + 1][0]) k++;
  const a = keys[k],
    b = keys[k + 1],
    h = b[0] - a[0],
    s = (t - a[0]) / h,
    s2 = s * s,
    s3 = s2 * s,
    out = [t, 0, 0, 0];
  for (let d = 1; d < 4; d++) {
    const sl = (b[d] - a[d]) / h;
    const sa = k > 0 ? (a[d] - keys[k - 1][d]) / (a[0] - keys[k - 1][0]) : 0;
    const sb =
      k < n - 2 ? (keys[k + 2][d] - b[d]) / (keys[k + 2][0] - b[0]) : 0;
    let ma = 0,
      mb = 0;
    if (sa * sl > 0)
      ma =
        (sl > 0 ? 1 : -1) * min(abs(0.5 * (sa + sl)), 3 * abs(sa), 3 * abs(sl));
    if (sb * sl > 0)
      mb =
        (sl > 0 ? 1 : -1) * min(abs(0.5 * (sb + sl)), 3 * abs(sb), 3 * abs(sl));
    out[d] =
      (2 * s3 - 3 * s2 + 1) * a[d] +
      (s3 - 2 * s2 + s) * h * ma +
      (-2 * s3 + 3 * s2) * b[d] +
      (s3 - s2) * h * mb;
  }
  return out;
}

export default function draw(c, frame) {
  const t = frame.t || 0,
    scenes = frame.scenes || [],
    words = frame.words || [];
  const W = 1280,
    H = 720;

  const starts = [];
  let acc = 0;
  for (let k = 0; k < scenes.length && k < 64; k++) {
    starts.push(acc);
    acc += (scenes[k].frames || 0) / 60;
  }
  const total = frame.duration > 0 ? frame.duration : max(acc, 6);
  const L = (n) => (n < starts.length ? starts[n] : (total * n) / 6);
  const E = (n) =>
    n + 1 < starts.length
      ? starts[n + 1]
      : n < starts.length
        ? total
        : (total * (n + 1)) / 6;
  const seen = {};
  for (let k = 0; k < words.length && k < 4000; k++) {
    const w = words[k];
    const key =
      w[2] +
      ':' +
      String(w[1])
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
    if (!(key in seen)) seen[key] = w[0];
  }
  const q = (line, word, frac) => {
    const a = L(line),
      b = E(line),
      v = seen[line + ':' + word];
    return v >= a - 0.3 && v <= b + 0.3 ? v : a + (b - a) * frac;
  };
  const win = (a, b, f = 0.4) => ease((t - a) / f) * (1 - ease((t - b) / f));

  const SW = 1.9;
  const kLit = q(0, 'keeper', 0.55) + 0.1;
  const s1 = q(0, 'sends', 0.62) - 0.15,
    f1 = q(1, 'nothing', 0.38) - 0.3;
  const s2 = q(3, 'beam', 0.3) - 0.35,
    f2 = q(3, 'still', 0.75) + 0.2;
  const s3 = q(4, 'third', 0.42) - 0.35;
  const e1 = ease((t - s1) / SW),
    e2 = ease((t - s2) / SW),
    e3 = ease((t - s3) / SW);
  const r1 = ease((t - f1 - 0.5) / max(0.8, s2 - f1 - 0.5)),
    r2 = ease((t - f2 - 0.4) / max(0.8, s3 - f2 - 0.4));

  const theta = 1.5 * PI - 1.5 * PI * (e1 + e2 + e3) - 0.5 * PI * (r1 + r2);
  const ct = cos(theta),
    st = sin(theta);
  const a1 = ease((t - s1) / 0.4) * (1 - ease((t - f1) / 1.4)),
    a2 = ease((t - s2) / 0.4) * (1 - ease((t - f2) / 1.2)),
    a3 = ease((t - s3) / 0.4);
  const tStops = q(5, 'stops', 0.85);
  const calm = ease((t - tStops) / 1.5);
  const beamA = max(a1, a2, a3) * (1 - 0.25 * calm);
  const lamp = ease((t - kLit) / 0.7) * (0.28 + 0.72 * beamA);
  const tilt = TILT[0] + 0.055 * r1 + 0.055 * r2;
  const gap = ease((t - (q(4, 'slips', 0.58) - 0.2)) / 1.5);
  const rMax = 470 + 370 * gap;
  const o1 = q(3, 'out', 0.14) - 0.1,
    o2 = q(4, 'out', 0.25) - 0.05;
  const lit = [1 - ease((t - o1) / 0.35), 1 - ease((t - o2) / 0.35)];
  const outAt = [o1, o2];
  const fl0 = L(5) + 0.15;
  const fx = t - fl0 - 0.25;
  const stutter = sin(fx * 31) + sin(fx * 19.3 + 1) > -0.3 ? 1 : 0.12;
  const boatLamp =
    fx < 0
      ? 0
      : min(1, 0.45 + fx * 0.4) * mix(stutter, 1, ease((fx - 1.2) / 0.8));
  const lift = ease((t - fl0 + 0.35) / 0.7);
  const dip = sin(PI * clamp((t - fl0 + 0.65) / 0.3)) * 0.9;
  const tAs = q(5, 'as', 0.56);
  const dawn =
    ease(
      (t - q(5, 'succeeds', 0.72)) / max(2, total - q(5, 'succeeds', 0.72)),
    ) * 0.85;
  const sailAt = (tt) => ease((tt - tAs) / max(2.5, total - tAs));
  const sail = sailAt(t);
  const bxAt = (tt) => 1010 + 9 * sin(tt * 0.13) - 70 * sailAt(tt);
  const armUp = (s) =>
    ease((t - (s - 0.55)) / 0.45) * (1 - ease((t - (s + 1.4)) / 0.9));
  const arm = max(armUp(s1), armUp(s2), armUp(s3));
  const lit3 = a3 * gap;

  const keys = [];
  const K = (tm, x, y, zz) => {
    const prev = keys.length ? keys[keys.length - 1][0] : -1;
    keys.push([max(tm, prev + 0.3), x, y, log(zz)]);
  };
  const B = bxAt;
  let tm = L(0) - 0.01;
  K(tm, B(tm) - 4, 428, 5.4);
  tm = q(0, 'lost', 0.17) + 0.5;
  K(tm, B(tm) - 34, 414, 2.9);
  K(q(0, 'in', 0.36), 640, 360, 1.25);
  K(q(0, 'keeper', 0.55) - 0.1, LX + 14, 244, 6.5);
  K(s1 + 1.25, LX, LY, 15);
  K(q(0, 'beam', 0.78) + 0.5, 520, 312, 1.5);
  K(L(1) - 0.1, 640, 345, 1.08);
  K(q(1, 'light', 0.2), 765, 372, 2.6);
  tm = q(1, 'nothing', 0.38) - 0.2;
  K(tm, B(tm) - 10, 426, 4.2);
  K(tm + 1.2, B(tm + 1.2) + 6, 423, 4.7);
  K(q(1, 'fog', 0.52) + 0.7, 700, 330, 1.2);
  K(q(1, 'another', 0.75) + 0.5, 545, 315, 1.4);
  K(L(2) + 0.6, LX + 40, 284, 5);
  K(q(2, 'two', 0.25) + 0.3, 290, 296, 9.5);
  K(q(2, 'first', 0.42) + 0.4, 345, 268, 3.4);
  K(q(2, 'watch', 0.7) + 0.3, 290, 294, 8.5);
  K(L(3) - 0.1, 287, 295, 12);
  K(o1 + 0.35, 284, 294, 18);
  K(s2 + 1.25, LX, LY, 12);
  K(q(3, 'across', 0.5) + 0.4, 600, 330, 1.25);
  K(q(3, 'still', 0.75) + 0.1, 800, 385, 2.4);
  K(L(4) - 0.15, 690, 356, 1.6);
  K(o2 + 0.05, 297, 294, 17);
  K(o2 + 0.75, 295, 290, 13);
  K(s3 + 1.2, LX + 6, 239, 8);
  K(q(4, 'slips', 0.58) + 0.35, 720, 356, 2.3);
  K(q(4, 'break', 0.75) + 0.5, 880, 398, 2.6);
  tm = L(5);
  K(tm, B(tm) - 6, 424, 5.4);
  tm = q(5, 'flicker', 0.1) + 0.45;
  K(tm, B(tm) + 8, 423, 7.6);
  tm = q(5, 'three', 0.3) - 0.2;
  K(tm, B(tm) - 40, 410, 3);
  K(q(5, 'three', 0.3) + 0.9, 640, 340, 1.06);
  K(q(5, 'two', 0.45) + 1.0, 590, 334, 1.14);
  K(tAs + 0.9, LX + 16, 244, 6.5);
  K(tStops + 0.4, LX + 34, 252, 4.3);
  K(total, 640, 345, 1.0);
  const cam = camAt(keys, t);
  const z = exp(cam[3]);
  const cx = cam[1] + (5 * sin(t * 0.31)) / z,
    cy = cam[2] + (3.5 * sin(t * 0.23 + 1)) / z;
  const x0 = cx - 640 / z,
    x1 = cx + 640 / z,
    y0 = cy - 360 / z,
    y1 = cy + 360 / z;

  const fogRGB = [
    mix(132, 214, dawn),
    mix(152, 196, dawn),
    mix(178, 190, dawn),
  ];
  const puff = (x, y, rx, ry, a, col = fogRGB) => {
    if (a <= 0.004 || x + rx < x0 || x - rx > x1 || y + ry < y0 || y - ry > y1)
      return;
    c.save();
    c.translate(x, y);
    c.scale(1, ry / rx);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, rgba(col[0], col[1], col[2], a));
    g.addColorStop(0.55, rgba(col[0], col[1], col[2], a * 0.55));
    g.addColorStop(1, rgba(col[0], col[1], col[2], 0));
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, rx, 0, TAU);
    c.fill();
    c.restore();
  };
  const drift = (n, speed, a) => {
    const u0 = hash(n) + (t * speed) / 2200;
    const u = u0 - floor(u0);
    return [1750 - u * 2200, a * min(1, 6 * u, 6 * (1 - u))];
  };
  const line = (xa, ya, xb, yb, col, lw) => {
    c.beginPath();
    c.moveTo(xa, ya);
    c.lineTo(xb, yb);
    c.strokeStyle = col;
    c.lineWidth = lw;
    c.stroke();
  };
  const disc = (x, y, r, col) => {
    c.beginPath();
    c.arc(x, y, max(0, r), 0, TAU);
    c.fillStyle = col;
    c.fill();
  };
  const poly = (pts, col) => {
    c.beginPath();
    for (let k = 0; k < pts.length; k += 2)
      if (k) c.lineTo(pts[k], pts[k + 1]);
      else c.moveTo(pts[k], pts[k + 1]);
    c.closePath();
    c.fillStyle = col;
    c.fill();
  };
  const seaY = (k, x) => {
    const f = SF[k],
      ph = k * 1.9;
    return (
      SB[k] +
      SA[k] *
        (0.62 * sin(x * f + t * (1.15 - k * 0.12) + ph) +
          0.28 * sin(x * f * 2.3 - t * (1.6 - k * 0.15) + ph * 2.1) +
          0.1 * sin(x * f * 5.1 + t * 2.4 + ph))
    );
  };
  const seaLayer = (k) => {
    if (SB[k] - SA[k] - 2 > y1) return;
    const step = max(9 / z, (x1 - x0 + 24) / 190);
    const top = STOP[k];
    const g = c.createLinearGradient(0, SB[k] - SA[k], 0, SB[k] + 130);
    g.addColorStop(0, mc(top, [74, 86, 104], dawn * 0.5));
    g.addColorStop(1, rgba(5, 12, 22));
    c.beginPath();
    c.moveTo(x0 - 12, y1 + 12);
    for (let x = x0 - 12, n = 0; n < 200 && x <= x1 + 12 + step; x += step, n++)
      c.lineTo(x, seaY(k, x));
    c.lineTo(x1 + 12, y1 + 12);
    c.closePath();
    c.fillStyle = g;
    c.fill();
    c.beginPath();
    for (let x = x0 - 12, n = 0; n < 200 && x <= x1 + 12 + step; x += step, n++)
      if (n) c.lineTo(x, seaY(k, x));
      else c.moveTo(x, seaY(k, x));
    c.strokeStyle = rgba(170, 204, 220, 0.2 - k * 0.025 + dawn * 0.12);
    c.lineWidth = 0.8 + k * 0.25;
    c.stroke();
  };

  c.lineCap = 'round';
  c.lineJoin = 'round';

  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, mc([6, 13, 26], [30, 40, 66], dawn));
  sky.addColorStop(0.6, mc([24, 38, 56], [196, 146, 128], dawn));
  sky.addColorStop(1, mc([18, 30, 46], [150, 120, 118], dawn));
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  const mx = 640 + (930 - cx) * 0.3,
    my = 250 + (110 - cy) * 0.3;
  const moon = c.createRadialGradient(mx, my, 4, mx, my, 210);
  moon.addColorStop(0, rgba(205, 218, 236, 0.3 * (1 - dawn)));
  moon.addColorStop(0.13, rgba(190, 206, 228, 0.16 * (1 - dawn)));
  moon.addColorStop(1, rgba(190, 206, 228, 0));
  c.fillStyle = moon;
  c.fillRect(0, 0, W, H);

  c.save();
  c.translate(640, 360);
  c.scale(z, z);
  c.translate(-cx, -cy);

  c.beginPath();
  c.moveTo(-400, 460);
  for (let x = -400; x <= 560; x += 40)
    c.lineTo(
      x,
      408 -
        40 * max(0, sin((x + 330) / 250)) -
        7 * sin(x * 0.045) -
        (x < 80 ? 14 : 0),
    );
  c.lineTo(560, 460);
  c.closePath();
  c.fillStyle = mc([15, 26, 40], [92, 88, 104], dawn, 0.9);
  c.fill();
  for (let n = 0; n < 8; n++) {
    const [px, pa] = drift(n + 40, 5 + 5 * hash(n + 7), 0.17);
    puff(
      px,
      330 + hash(n + 2) * 90,
      190 + hash(n + 5) * 140,
      70 + hash(n + 9) * 40,
      pa,
    );
  }
  const far = c.createLinearGradient(0, 430, 0, 452);
  far.addColorStop(0, rgba(22, 44, 60, 0));
  far.addColorStop(1, rgba(22, 44, 60, 0.75));
  c.fillStyle = far;
  c.fillRect(x0 - 5, 430, x1 - x0 + 10, 24);
  seaLayer(0);

  poly(
    [
      150, 456, 168, 428, 190, 418, 205, 404, 232, 398, 268, 397, 292, 402, 318,
      415, 345, 424, 366, 440, 380, 456,
    ],
    rgba(13, 20, 29),
  );
  poly(
    [268, 397, 292, 402, 318, 415, 345, 424, 322, 428, 298, 418, 280, 407],
    mc([24, 34, 46], [86, 74, 78], dawn),
  );
  poly(
    [168, 428, 190, 418, 205, 404, 214, 412, 196, 426, 180, 440],
    rgba(18, 27, 38),
  );

  const hw = (y) => mix(20, 30, (y - 262) / 138);
  const band = (ya, yb, col) =>
    poly(
      [LX - hw(ya), ya, LX + hw(ya), ya, LX + hw(yb), yb, LX - hw(yb), yb],
      col,
    );
  const tw = c.createLinearGradient(LX - 30, 0, LX + 30, 0);
  tw.addColorStop(0, mc([58, 66, 80], [120, 112, 118], dawn));
  tw.addColorStop(0.55, mc([118, 124, 130], [206, 190, 178], dawn));
  tw.addColorStop(1, mc([150, 152, 150], [236, 214, 190], dawn));
  band(262, 400, tw);
  const rd = c.createLinearGradient(LX - 30, 0, LX + 30, 0);
  rd.addColorStop(0, rgba(70, 30, 34));
  rd.addColorStop(1, mc([148, 58, 52], [196, 84, 66], dawn));
  band(287, 312, rd);
  band(345, 370, rd);
  for (let n = 0; n < 2; n++) {
    const wx = LX + (n ? 5 : -4),
      wy = n ? 325 : 274;
    c.beginPath();
    c.moveTo(wx - 2.4, wy + 8);
    c.lineTo(wx - 2.4, wy + 2.4);
    c.arc(wx, wy + 2.4, 2.4, PI, 0);
    c.lineTo(wx + 2.4, wy + 8);
    c.closePath();
    c.fillStyle = rgba(255, 196, 118, 0.85);
    c.fill();
    line(wx, wy, wx, wy + 8, rgba(40, 30, 28, 0.8), 0.4);
  }
  c.beginPath();
  c.moveTo(LX - 5, 400);
  c.lineTo(LX - 5, 389);
  c.arc(LX, 389, 5, PI, 0);
  c.lineTo(LX + 5, 400);
  c.closePath();
  c.fillStyle = rgba(30, 24, 26);
  c.fill();

  poly(
    [LX - 21, 272, LX + 21, 272, LX + 31, 262, LX - 31, 262],
    rgba(20, 26, 35),
  );
  c.fillStyle = rgba(27, 34, 45);
  c.fillRect(LX - 33, 258, 66, 4.4);

  c.fillStyle = rgba(16, 28, 44, 0.92);
  c.fillRect(LX - 16, 226, 32, 32);
  c.fillStyle = rgba(255, 214, 140, 0.42 * lamp);
  c.fillRect(LX - 16, 226, 32, 32);

  c.fillStyle = rgba(104, 78, 40);
  c.fillRect(LX - 3, LY + 10.5, 6, 7);
  c.save();
  c.beginPath();
  c.ellipse(LX, LY, 7.4, 10.4, 0, 0, TAU);
  c.clip();
  const lg = c.createRadialGradient(LX, LY, 0.5, LX, LY, 10.5);
  lg.addColorStop(
    0,
    mc([120, 150, 168], [255, 246, 214], lamp, 0.55 + 0.45 * lamp),
  );
  lg.addColorStop(
    0.6,
    mc([84, 112, 132], [255, 214, 140], lamp, 0.5 + 0.4 * lamp),
  );
  lg.addColorStop(
    1,
    mc([60, 84, 104], [214, 150, 64], lamp, 0.55 + 0.3 * lamp),
  );
  c.fillStyle = lg;
  c.fillRect(LX - 8, LY - 11, 16, 22);
  for (let n = 0; n < 8; n++) {
    const dy = [3.6, 5.4, 7, 8.4][n >> 1] * (n & 1 ? 1 : -1);
    const wch = 7.4 * Math.sqrt(1 - (dy / 10.4) * (dy / 10.4));
    const bow = dy > 0 ? 0.9 : -0.9;
    c.beginPath();
    c.moveTo(LX - wch, dy + LY);
    c.quadraticCurveTo(LX, LY + dy + bow, LX + wch, LY + dy);
    c.strokeStyle = rgba(255, 250, 230, 0.3 + 0.45 * lamp);
    c.lineWidth = 0.5;
    c.stroke();
    c.beginPath();
    c.moveTo(LX - wch, dy + LY + 0.55);
    c.quadraticCurveTo(LX, LY + dy + bow + 0.55, LX + wch, LY + dy + 0.55);
    c.strokeStyle = rgba(60, 40, 20, 0.45);
    c.lineWidth = 0.3;
    c.stroke();
  }
  if (st > 0.03) {
    c.save();
    c.translate(LX + 6.2 * ct, LY);
    c.scale(max(0.05, st), 1);
    disc(0, 0, 5.8, rgba(255, 236, 190, 0.18 + 0.3 * lamp));
    c.lineWidth = 0.55;
    c.strokeStyle = rgba(255, 252, 238, 0.4 + 0.5 * lamp);
    for (let r = 4.4; r < 6; r += 1.2) {
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.stroke();
    }
    disc(0, 0, 3.3, rgba(255, 252, 236, 0.45 + 0.55 * lamp));
    disc(-0.9, -1, 1, rgba(255, 255, 255, 0.5));
    c.restore();
  }
  disc(LX, LY, 1.5, rgba(255, 250, 226, lamp));
  c.restore();
  c.fillStyle = rgba(150, 112, 52);
  c.fillRect(LX - 6, LY - 12, 12, 1.7);
  c.fillRect(LX - 6, LY + 10.2, 12, 1.7);

  for (let n = 0; n < 4; n++)
    line(
      LX + [-16, -8.5, 8.5, 16][n],
      226,
      LX + [-16, -8.5, 8.5, 16][n],
      258,
      rgba(22, 28, 38),
      1,
    );
  c.fillStyle = rgba(22, 28, 38);
  c.fillRect(LX - 17.5, 224.5, 35, 2.6);
  c.beginPath();
  c.moveTo(LX - 20, 225);
  c.quadraticCurveTo(LX - 15, 211, LX, 208.5);
  c.quadraticCurveTo(LX + 15, 211, LX + 20, 225);
  c.closePath();
  c.fillStyle = mc([52, 26, 32], [128, 58, 52], dawn);
  c.fill();
  line(LX, 208.5, LX, 203.2, rgba(22, 28, 38), 0.9);
  disc(LX, 202, 1.8, rgba(30, 36, 46));

  c.save();
  c.translate(LX + 25, 258);
  c.rotate(0.03 * sin(t * 0.6) + 0.05 * arm);
  const hem = 0.6 * sin(t * 1.3);
  poly(
    [
      -2.4,
      -14.6,
      2.2,
      -14.6,
      2.9,
      -8,
      3.7 - hem * 0.4,
      0,
      -3.5 - hem,
      0,
      -3 - hem * 0.5,
      -8,
    ],
    rgba(24, 31, 46),
  );
  c.beginPath();
  c.moveTo(-1.6, -14.7);
  for (let k = 1; k <= 5; k++)
    c.lineTo(
      -1.6 - k * 1.5,
      -14.7 + 0.35 * k + 0.8 * sin(t * 4.2 - k * 0.9) * (k / 5),
    );
  c.strokeStyle = rgba(176, 62, 52);
  c.lineWidth = 1.1;
  c.stroke();
  line(-2, -14.9, 2, -14.4, rgba(176, 62, 52), 1.3);
  disc(
    0.3,
    -17,
    2.1,
    mc([120, 98, 90], [226, 180, 150], lamp * 0.8 + dawn * 0.4),
  );
  c.beginPath();
  c.arc(0.1, -17.3, 2.25, PI * 0.82, PI * 1.9);
  c.closePath();
  c.fillStyle = rgba(36, 26, 26);
  c.fill();
  disc(-2.1, -17.6, 1.15, rgba(36, 26, 26));
  const hx = mix(5.6, 6.8, arm),
    hy = mix(-11.3, -20, arm);
  c.beginPath();
  c.moveTo(1.2, -13.5);
  c.quadraticCurveTo(mix(3.4, 4.6, arm), mix(-10.4, -15.2, arm), hx, hy);
  c.strokeStyle = rgba(36, 45, 64);
  c.lineWidth = 1.5;
  c.stroke();
  disc(hx, hy, 0.75, mc([120, 98, 90], [226, 180, 150], lamp * 0.8));
  c.restore();

  line(LX - 33, 247, LX + 33, 247, rgba(40, 50, 64), 0.8);
  for (let n = 0; n <= 10; n++)
    line(
      LX - 33 + n * 6.6,
      247,
      LX - 33 + n * 6.6,
      258,
      rgba(40, 50, 64),
      0.55,
    );

  line(LX + 21, 284, 302, 284, rgba(24, 30, 40), 1.3);
  line(LX + 22, 297, 291, 284, rgba(24, 30, 40), 0.8);
  c.beginPath();
  c.arc(302, 285.6, 1.6, -PI / 2, PI * 0.9);
  c.strokeStyle = rgba(24, 30, 40);
  c.lineWidth = 0.7;
  c.stroke();
  const lanternPos = [];
  for (let n = 0; n < 2; n++) {
    const hx2 = n ? 297 : 283;
    const sw = 0.1 * sin(t * 1.25 + n * 1.7) + 0.03 * sin(t * 2.9 + n);
    lanternPos.push([hx2 - sin(sw) * 10.5, 284 + cos(sw) * 10.5]);
    const v = lit[n];
    const age = t - outAt[n];
    c.save();
    c.translate(hx2, 284);
    c.rotate(sw);
    line(0, 0, 0, 4.4, rgba(24, 30, 40), 0.45);
    c.beginPath();
    c.arc(0, 4.6, 0.9, 0, TAU);
    c.strokeStyle = rgba(24, 30, 40);
    c.lineWidth = 0.4;
    c.stroke();
    poly([-2.9, 7.2, 2.9, 7.2, 1.5, 5.3, -1.5, 5.3], rgba(26, 32, 42));
    c.fillStyle = mc([30, 44, 60], [255, 180, 80], v, 0.92);
    c.fillRect(-2.4, 7.2, 4.8, 7);
    if (v > 0.02) {
      const fh = v * (1 + 0.12 * sin(t * 11 + n * 3));
      c.beginPath();
      c.moveTo(0, 13.2 - 4.4 * fh);
      c.quadraticCurveTo(1.5, 12.2, 0, 13.4);
      c.quadraticCurveTo(-1.5, 12.2, 0, 13.2 - 4.4 * fh);
      c.fillStyle = rgba(255, 244, 196, v);
      c.fill();
    } else if (age < 1.3) disc(0, 13, 0.55, rgba(255, 96, 44, 1 - age / 1.3));
    line(-1.2, 7.2, -1.2, 14.2, rgba(20, 24, 32, 0.6), 0.28);
    line(1.2, 7.2, 1.2, 14.2, rgba(20, 24, 32, 0.6), 0.28);
    c.fillStyle = rgba(26, 32, 42);
    c.fillRect(-3, 14.2, 6, 1.5);
    c.restore();
    if (age > 0 && age < 3.4)
      for (let k = 0; k < 7; k++) {
        const g2 = age - k * 0.15;
        if (g2 <= 0) continue;
        disc(
          lanternPos[n][0] + 1.5 * sin(g2 * 2.4 + k) * g2 * 0.5 - g2 * g2 * 0.9,
          291 - g2 * 6.5,
          0.7 + g2 * 1.1,
          rgba(150, 160, 176, 0.3 * (1 - g2 / 3.4)),
        );
      }
  }

  const bx = bxAt(t),
    by = seaY(0, bx) + 1.6;
  const brot =
    atan((seaY(0, bx + 9) - seaY(0, bx - 9)) / 18) * 0.9 +
    0.035 * sin(t * 0.9) -
    0.05 * sail;
  const warm = clamp(lit3 * 0.75 + dawn * 0.3);
  const handX = mix(15.6, 17.8, lift),
    handY = mix(-11.6, -22, lift) + dip * (1 - lift);
  c.save();
  c.translate(bx, by);
  c.rotate(brot);
  line(-1, -46, -25, -6.5, rgba(70, 70, 76, 0.7), 0.3);
  line(-1, -5, -1, -46, mc([52, 42, 38], [120, 92, 70], warm), 1.1);
  const flut = sin(t * 5.2);
  poly(
    [-1, -46, -1, -43.2, -7.5 + flut * 0.6, -44.4 + flut * 0.7],
    rgba(176, 62, 52),
  );
  const belly = 2 + 3.4 * sail + 1.3 * sin(t * 2.1) * (1 - sail);
  c.beginPath();
  c.moveTo(-1.8, -40);
  c.quadraticCurveTo(-12 - belly * 0.9, -22, -23, -7.6);
  c.lineTo(-3.2, -9.4);
  c.closePath();
  c.fillStyle = mc([104, 112, 124], [226, 208, 180], warm);
  c.fill();
  c.beginPath();
  c.moveTo(-0.3, -43);
  c.lineTo(-0.3, -15.5);
  c.lineTo(15, -15.5);
  c.quadraticCurveTo(10 + belly, -30, -0.3, -43);
  c.closePath();
  c.fillStyle = mc([122, 130, 140], [240, 224, 196], warm);
  c.fill();
  line(-0.3, -33, 7 + belly * 0.5, -31, rgba(40, 46, 56, 0.3), 0.3);
  line(-0.3, -24, 11 + belly * 0.5, -22.5, rgba(40, 46, 56, 0.3), 0.3);
  line(-1, -15.5, 15.6, -15.5, mc([52, 42, 38], [120, 92, 70], warm), 0.8);

  const oil = mc([112, 98, 50], [228, 190, 84], warm);
  line(14, -6.4, 21, -8.4, rgba(52, 42, 38), 0.6);
  c.beginPath();
  c.moveTo(10.6, -6.6);
  c.lineTo(7.4, -8);
  c.lineTo(6.6, -5.4);
  c.strokeStyle = rgba(34, 40, 54);
  c.lineWidth = 1.4;
  c.stroke();
  line(10.6, -6.8, 11.2, -11.2, oil, 2.5);
  disc(11.4, -13.1, 1.45, mc([120, 98, 90], [226, 180, 150], warm));
  c.beginPath();
  c.arc(11.4, -13.4, 1.6, PI, 0);
  c.lineTo(13.6, -13.2);
  c.lineTo(9.2, -13.2);
  c.closePath();
  c.fillStyle = oil;
  c.fill();
  c.beginPath();
  c.moveTo(11.4, -11);
  c.quadraticCurveTo(mix(13.8, 15.6, lift), mix(-9.4, -15, lift), handX, handY);
  c.strokeStyle = oil;
  c.lineWidth = 1.25;
  c.stroke();

  line(handX, handY, handX, handY + 1.2, rgba(26, 30, 38), 0.3);
  poly(
    [
      handX - 1.3,
      handY + 1.9,
      handX + 1.3,
      handY + 1.9,
      handX + 0.7,
      handY + 1.1,
      handX - 0.7,
      handY + 1.1,
    ],
    rgba(26, 30, 38),
  );
  c.fillStyle = mc([34, 46, 60], [255, 214, 130], boatLamp);
  c.fillRect(handX - 1.1, handY + 1.9, 2.2, 2.8);
  c.fillStyle = rgba(26, 30, 38);
  c.fillRect(handX - 1.4, handY + 4.7, 2.8, 0.6);

  c.beginPath();
  c.moveTo(-25, -6.5);
  c.quadraticCurveTo(-21, 5.5, -9, 7);
  c.lineTo(13, 7);
  c.quadraticCurveTo(20.5, 5, 22.5, -6.5);
  c.quadraticCurveTo(0, -3.4, -25, -6.5);
  c.closePath();
  c.fillStyle = mc([44, 33, 30], [128, 88, 60], warm);
  c.fill();
  c.beginPath();
  c.moveTo(-25, -6.5);
  c.quadraticCurveTo(0, -3.4, 22.5, -6.5);
  c.strokeStyle = mc([122, 114, 102], [244, 222, 176], warm);
  c.lineWidth = 1.2;
  c.stroke();
  c.beginPath();
  c.moveTo(-22.6, -2.4);
  c.quadraticCurveTo(0, 0.8, 21, -2.4);
  c.moveTo(-19.6, 1.6);
  c.quadraticCurveTo(0, 4.4, 19, 1.4);
  c.strokeStyle = rgba(0, 0, 0, 0.3);
  c.lineWidth = 0.35;
  c.stroke();
  c.restore();
  const blx = bx + handX * cos(brot) - (handY + 3.3) * sin(brot),
    bly = by + handX * sin(brot) + (handY + 3.3) * cos(brot);

  seaLayer(1);
  for (let n = 0; n < 12; n++) {
    const rockSide = n < 8;
    const fx2 = rockSide ? 158 + n * 29 : bx - 27 + (n - 8) * 17;
    const fa = (rockSide ? 0.3 : 0.38) * (0.5 + 0.5 * sin(t * 1.7 + n * 1.9));
    const fy = seaY(1, fx2) - 0.6;
    line(
      fx2 - 4,
      fy,
      fx2 + 4,
      seaY(1, fx2 + 4) - 0.6,
      rgba(214, 230, 238, fa),
      0.9,
    );
  }

  const sgn = ct >= 0 ? 1 : -1;
  const ang = A0 + tilt;
  const dx = sgn * cos(ang),
    dy = sin(ang);
  const reach = rMax * abs(ct);
  const ax = LX + 6 * ct,
    ay = LY;
  const vis = beamA * min(1, abs(ct) * 3);
  if (vis > 0.01 && reach > 5) {
    const ex = ax + dx * reach,
      ey = ay + dy * reach;
    const cone = (wa, wb, k) => {
      const g = c.createLinearGradient(ax, ay, ex, ey);
      g.addColorStop(0, rgba(255, 244, 212, 0.82 * k));
      g.addColorStop(0.5, rgba(255, 238, 194, 0.36 * k));
      g.addColorStop(1, rgba(255, 232, 180, 0.34 * gap * k));
      poly(
        [
          ax - dy * wa,
          ay + dx * wa,
          ex - dy * wb,
          ey + dx * wb,
          ex + dy * wb,
          ey - dx * wb,
          ax + dy * wa,
          ay - dx * wa,
        ],
        g,
      );
    };
    cone(5, 14 + reach * 0.12, vis * 0.26);
    cone(2.6, 6 + reach * 0.055, vis);
    for (let n = 0; n < 36; n++) {
      const u0 = hash(n) + t * 0.035 * (hash(n + 50) + 0.25);
      const u = u0 - floor(u0);
      const r = u * reach;
      const off = (hash(n + 9) - 0.5) * 2 * (2 + r * 0.045);
      const tw2 = sin(t * 2 + n * 4);
      disc(
        ax + dx * r - dy * off,
        ay + dy * r + dx * off,
        0.45 + hash(n + 3) * 0.7,
        rgba(255, 250, 232, vis * sin(PI * u) * (0.2 + 0.5 * tw2 * tw2)),
      );
    }
    if (sgn > 0)
      for (let n = 0; n < 34; n++) {
        const k = n % 3;
        const gx = LX + 70 + hash(n + 70) * max(0, reach - 70);
        const gy = seaY(k, gx) + 1.4 + k * 2;
        const s = sin(t * 3 + n * 2.1);
        line(
          gx - 3 - 5 * hash(n),
          gy,
          gx + 3 + 5 * hash(n),
          gy,
          rgba(255, 232, 182, vis * 0.5 * max(0, s) * max(0, s)),
          0.8,
        );
      }
  }

  const recap = win(q(5, 'three', 0.3) + 0.2, tAs + 0.5);
  const ghost = [
    max(win(q(2, 'first', 0.42) - 0.2, q(2, 'watch', 0.7) + 0.1), recap),
    recap,
  ];
  for (let n = 0; n < 2; n++) {
    if (ghost[n] < 0.01) continue;
    const ga = A0 + TILT[n];
    c.setLineDash([5, 6]);
    line(
      LX + 9,
      LY + 9 * sin(ga),
      LX + 468 * cos(ga),
      LY + 468 * sin(ga),
      rgba(255, 236, 190, 0.5 * ghost[n]),
      1.1,
    );
    c.setLineDash([]);
    disc(
      LX + 470 * cos(ga),
      LY + 470 * sin(ga),
      2.4,
      rgba(255, 236, 190, 0.5 * ghost[n]),
    );
  }

  for (let n = 0; n < 10; n++) {
    const row = n % 2,
      col = n >> 1;
    puff(
      560 +
        col * 66 +
        row * 30 +
        26 * sin(t * 0.21 + n * 1.3) +
        (col - 2) * 18 * gap,
      (row ? 408 : 318) + 9 * sin(t * 0.17 + n * 2.2) + (row ? 62 : -72) * gap,
      146 + hash(n) * 46,
      62 + hash(n + 3) * 26,
      0.5 * (1 - 0.5 * gap) * (1 - 0.5 * dawn),
    );
  }
  for (let n = 0; n < 9; n++) {
    const [px, pa] = drift(
      n,
      9 + 8 * hash(n + 20),
      (0.13 + 0.08 * hash(n + 1)) * (1 - 0.45 * dawn),
    );
    puff(
      px,
      305 + hash(n + 12) * 135,
      170 + hash(n + 5) * 130,
      46 + hash(n + 6) * 44,
      pa,
    );
  }

  if (vis > 0.01 && sgn > 0 && abs(ct) > 0.3) {
    const r = min(reach, 458);
    puff(
      ax + dx * r,
      ay + dy * r,
      120,
      74,
      0.36 * vis * ct * ct * (1 - 0.6 * gap),
      [255, 232, 180],
    );
  }
  const flare = beamA * max(0, st) ** 8;
  puff(
    LX,
    LY,
    30 + 130 * flare,
    30 + 130 * flare,
    0.4 * lamp + 0.6 * flare,
    [255, 238, 190],
  );
  if (flare > 0.01) {
    const len = 300 * flare;
    const fg = c.createLinearGradient(LX - len, 0, LX + len, 0);
    fg.addColorStop(0, rgba(255, 246, 220, 0));
    fg.addColorStop(0.5, rgba(255, 250, 232, 0.85 * flare));
    fg.addColorStop(1, rgba(255, 246, 220, 0));
    c.fillStyle = fg;
    c.fillRect(LX - len, LY - 0.9, len * 2, 1.8);
    const fv = c.createLinearGradient(0, LY - len * 0.4, 0, LY + len * 0.4);
    fv.addColorStop(0, rgba(255, 246, 220, 0));
    fv.addColorStop(0.5, rgba(255, 250, 232, 0.6 * flare));
    fv.addColorStop(1, rgba(255, 246, 220, 0));
    c.fillStyle = fv;
    c.fillRect(LX - 0.6, LY - len * 0.4, 1.2, len * 0.8);
  }
  for (let n = 0; n < 2; n++) {
    puff(
      lanternPos[n][0],
      lanternPos[n][1],
      21,
      21,
      0.5 * lit[n] * (0.9 + 0.1 * sin(t * 11 + n * 3)),
      [255, 170, 70],
    );
    const pt = t - (q(5, 'two', 0.45) - 0.2 + n * 0.35);
    for (let k = 0; k < 2; k++) {
      const u = (pt - k * 0.8) / 1.2;
      if (u <= 0 || u >= 1) continue;
      c.beginPath();
      c.arc(lanternPos[n][0], lanternPos[n][1], 5 + 9 * u, 0, TAU);
      c.strokeStyle = rgba(255, 190, 110, 0.7 * (1 - u));
      c.lineWidth = 1;
      c.stroke();
    }
  }
  if (lit3 > 0.01) puff(bx, by - 16, 90, 60, 0.2 * lit3, [255, 232, 180]);
  if (boatLamp > 0.01) {
    puff(
      blx,
      bly,
      9 + 22 * boatLamp,
      9 + 22 * boatLamp,
      0.75 * boatLamp,
      [255, 200, 112],
    );
    disc(blx, bly, 1.2, rgba(255, 250, 226, boatLamp));
    const sp = 9 * boatLamp;
    line(
      blx - sp,
      bly,
      blx + sp,
      bly,
      rgba(255, 236, 190, 0.5 * boatLamp),
      0.35,
    );
    line(
      blx,
      bly - sp * 0.7,
      blx,
      bly + sp * 0.7,
      rgba(255, 236, 190, 0.5 * boatLamp),
      0.35,
    );
    for (let n = 0; n < 6; n++) {
      const gx = blx - 8 + n * 3.4 + 2 * sin(t * 1.3 + n),
        gy = seaY(1, gx) + 3 + n * 1.7;
      line(
        gx - 2.4,
        gy,
        gx + 2.4,
        gy,
        rgba(
          255,
          206,
          128,
          boatLamp * (0.25 + 0.3 * sin(t * 3.4 + n * 2) ** 2),
        ),
        0.7,
      );
    }
  }

  seaLayer(2);
  seaLayer(3);
  seaLayer(4);
  for (let n = 0; n < 5; n++) {
    const [px, pa] = drift(
      n + 90,
      20 + 9 * hash(n + 31),
      0.13 * (1 - 0.5 * dawn),
    );
    puff(
      px,
      425 + hash(n + 33) * 105,
      300 + hash(n + 35) * 120,
      34 + hash(n + 37) * 22,
      pa,
    );
  }
  c.restore();

  const vg = c.createRadialGradient(640, 360, 300, 640, 360, 800);
  vg.addColorStop(0, rgba(2, 6, 12, 0));
  vg.addColorStop(1, rgba(2, 6, 12, 0.55 - 0.2 * dawn));
  c.fillStyle = vg;
  c.fillRect(0, 0, W, H);

  const label = (s, wx, wy, a, size = 24, align = 'center') => {
    if (a < 0.01) return;
    c.font = 'italic ' + size + 'px Georgia';
    c.textAlign = align;
    c.textBaseline = 'middle';
    const sx = (wx - cx) * z + 640,
      sy = (wy - cy) * z + 360;
    c.fillStyle = rgba(4, 10, 18, 0.55 * a);
    c.fillText(s, sx + 1.5, sy + 2);
    c.fillStyle = rgba(250, 234, 202, a);
    c.fillText(s, sx, sy);
  };
  label('2 retries', 290, 306.5, win(q(2, 'two', 0.25) - 0.1, L(3) - 0.3), 26);
  label(
    'first attempt',
    395,
    247,
    win(q(2, 'first', 0.42) - 0.1, q(2, 'watch', 0.7) + 0.1),
    24,
  );
  for (let n = 0; n < 3; n++) {
    const ga = A0 + TILT[n],
      r = 392 + n * 30;
    label(
      String(n + 1),
      LX + r * cos(ga),
      LY + r * sin(ga) - 13 / z,
      recap * ease((t - q(5, 'three', 0.3) - 0.3 - n * 0.22) / 0.3),
      24,
    );
  }
  label(
    '2 retries',
    314,
    322,
    win(q(5, 'two', 0.45) - 0.2, tAs + 0.5),
    22,
    'left',
  );
}

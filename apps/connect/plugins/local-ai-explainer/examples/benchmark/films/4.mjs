const W = 1280,
  H = 720;
const PAPER = '#f4e9d3',
  PAPER2 = '#e3d3b4',
  PAPER3 = '#c9b691',
  INK = '#1f2d3b',
  RED = '#e2472c',
  RED2 = '#b5331f',
  RED3 = '#f2704a',
  GOLD = '#f7b93a',
  TEAL = '#2f8589',
  TEAL2 = '#1f6468';
const GY = 888,
  LT = 625,
  X42 = -90,
  X52 = 350;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, s) => a + (b - a) * s;
const win = (v, a, b) => clamp((v - a) / (b - a || 1e-6), 0, 1);
const ss = (s) => s * s * (3 - 2 * s);
const eo = (s) => 1 - (1 - s) * (1 - s) * (1 - s);
const back = (s) => 1 + 2.2 * Math.pow(s - 1, 3) + 1.2 * Math.pow(s - 1, 2);
const hash = (n) => {
  const v = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return v - Math.floor(v);
};
const bump = (v, at, r) => Math.max(0, 1 - Math.abs(v - at) / r);

export default function draw(c, f) {
  const t = f.t || 0;
  const scenes = f.scenes || [],
    words = f.words || [];
  const p = clamp(f.p != null ? f.p : (f.i || 0) + (f.u || 0), 0, 7);

  const cue = (line, w, fb, nth) => {
    let start = 0;
    for (let k = 0; k < line && k < scenes.length; k++)
      start += scenes[k].frames / 60;
    const len = scenes[line] ? scenes[line].frames / 60 : 0;
    if (len > 0) {
      let n = 0;
      for (let k = 0; k < words.length && k < 3000; k++) {
        const wd = words[k];
        if (!wd || wd[2] !== line) continue;
        const s = String(wd[1])
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '');
        if (s.indexOf(w) === 0) {
          if (n === (nth || 0))
            return line + clamp((wd[0] - start) / len, 0, 0.96);
          n++;
        }
      }
    }
    return line + fb;
  };
  const cPile = clamp(cue(0, 'pile', 0.22), 0.1, 0.4);
  const cHid = clamp(cue(0, 'hidden', 0.55), cPile + 0.2, 0.7);
  const cKey = clamp(cue(0, 'key', 0.78), cHid + 0.14, 0.9);
  const cNight = clamp(cue(1, 'night', 0.42), 1.25, 1.5);
  const cFold = clamp(cue(1, 'fold', 0.6), cNight + 0.08, 1.62);
  const c30 = clamp(cue(2, 'thirty', 0.03), 2.0, 2.2);
  const c60 = clamp(cue(2, 'sixty', 0.24), c30 + 0.12, 2.42);
  const c42a = clamp(cue(2, 'forty', 0.46), c60 + 0.12, 2.62);
  const cSlip = clamp(cue(2, 'stacks', 0.8), c42a + 0.16, 2.86);
  const cOpen = clamp(cue(3, 'open', 0.02), 3.0, 3.12);
  const c40 = clamp(cue(3, 'forty', 0.36), cOpen + 0.22, 3.42);
  const c50 = clamp(cue(3, 'fifty', 0.46), c40 + 0.06, 3.54);
  const cLeaf = clamp(cue(3, 'leaf', 0.66), c50 + 0.1, 3.78);
  const c42b = clamp(cue(4, 'forty', 0.1), 4.05, 4.2);
  const cPoint = clamp(cue(4, 'points', 0.34), c42b + 0.14, 4.44);
  const cFox = clamp(cue(4, 'fox', 0.54), cPoint + 0.16, 4.64);
  const cTree = clamp(cue(4, 'plus', 0.84), cFox + 0.2, 4.88);
  const cRun = clamp(cue(5, 'runs', 0.1), 5.08, 5.2);
  const cLinked = clamp(cue(5, 'linked', 0.42), cRun + 0.2, 5.5);
  const cNo = clamp(cue(5, 'no', 0.72), cLinked + 0.24, 5.82);
  const cOrder = clamp(cue(6, 'order', 0.38), 6.24, 6.42);
  const cAdd = clamp(cue(6, 'add', 0.48), cOrder + 0.06, 6.52);
  const cCrowd = clamp(cue(6, 'crowded', 0.68), cAdd + 0.12, 6.7);
  const S0 = Math.min(cCrowd + 0.07, 6.74);

  const R0 = cRun + 0.05,
    R1 = clamp(cLinked + 0.2, R0 + 0.3, 5.74);
  const bStack = (k) =>
    ss(win(p, cFold + 0.03 + 0.035 * k, cFold + 0.2 + 0.035 * k));
  const bRoot = ss(win(p, cFold + 0.14, cFold + 0.32));
  const bEdge = win(p, cFold + 0.26, cFold + 0.37);
  const slip = ss(win(p, cSlip - 0.08, cSlip + 0.12));
  const open = ss(win(p, cOpen + 0.05, cOpen + 0.26));
  const lf = win(p, c50 + 0.04, c50 + 0.24);
  const hl = ss(win(p, cLeaf - 0.02, cLeaf + 0.1));
  const dim = 0.5 * hl * (1 - ss(win(p, cFox, cTree)));
  const g =
    ss(win(p, c42a - 0.04, c42a + 0.06)) +
    ss(win(p, cOpen, cOpen + 0.2)) +
    ss(win(p, cLeaf, cLeaf + 0.16)) +
    ss(win(p, c42b - 0.05, c42b + 0.04)) +
    ss(win(p, cPoint - 0.04, cPoint + 0.12));
  const card = ss(win(p, cPoint + 0.05, cPoint + 0.17));
  const sp = ss(win(p, S0, S0 + 0.14));
  const dv = ss(win(p, S0 + 0.07, S0 + 0.22));
  const crowd = ss(win(p, cCrowd - 0.04, S0)) * (1 - sp);
  const night = ss(win(p, 0.96, 1.12)) * (1 - ss(win(p, cFold, cFold + 0.24)));

  const foxAt = (pp) => {
    const o = {
      x: 0,
      y: GY,
      s: 0.9,
      rot: 0,
      ph: 0,
      amp: 0,
      sq: 1,
      wag: 0,
      a: 1,
      clip: false,
    };
    const j0 = cHid - 0.05,
      j1 = cHid + 0.07;
    const J2 = cRun - 0.07;
    if (pp < j1 + 0.06) {
      const cr = win(pp, j0 - 0.04, j0);
      o.x = lerp(-520, -150, win(pp, 0, j0));
      o.ph = o.x / 9.5;
      o.amp = 1 - cr;
      o.sq = 1 - 0.2 * cr;
      if (pp > j0) {
        const q = win(pp, j0, j1),
          sk = win(pp, j1, j1 + 0.05);
        o.x = lerp(-150, X42, q);
        o.y = GY - 140 * 4 * q * (1 - q) + 120 * sk;
        o.rot = lerp(-0.55, 1.15, q) + 0.3 * sk;
        o.sq = 1;
        o.amp = 0;
        o.ph = 1.2;
        o.clip = true;
      }
    } else if (pp < cFox - 0.03) {
      o.a = 0;
      o.x = X42;
    } else if (pp < J2) {
      const q = win(pp, cFox - 0.03, cFox + 0.09);
      o.x = lerp(X42 + 10, X42 + 150, eo(q));
      o.y = lerp(GY + 60, GY, q) - 120 * 4 * q * (1 - q);
      o.rot = lerp(-1.0, 0, ss(q));
      o.s = 0.9 * lerp(0.6, 1, q);
      o.clip = q < 0.7;
      o.wag = q;
      o.sq =
        1 - 0.14 * bump(pp, cFox + 0.1, 0.03) - 0.2 * win(pp, J2 - 0.04, J2);
    } else if (pp < R0) {
      const q = win(pp, J2, R0);
      o.x = lerp(X42 + 150, 74, q);
      o.y = lerp(GY, LT, ss(q)) - 96 * 4 * q * (1 - q);
      o.rot = -0.6 * Math.sin(Math.PI * q);
      o.ph = 1.2;
    } else if (pp < R1) {
      const q = win(pp, R0, R1);
      o.x = lerp(74, X52, ss(q));
      o.y = LT;
      o.ph = o.x / 9.5;
      o.amp = clamp(q * 9, 0, 1) * clamp((1 - q) * 9, 0, 1);
      o.sq = 1 - 0.12 * bump(pp, R0 + 0.01, 0.025);
    } else {
      const q = win(pp, S0 - 0.01, S0 + 0.07);
      o.x = X52;
      o.y = LT - 58 * 4 * q * (1 - q);
      o.wag = 1;
      o.sq =
        1 - 0.16 * bump(pp, S0 - 0.02, 0.02) - 0.1 * bump(pp, S0 + 0.08, 0.02);
    }
    return o;
  };

  const fr = foxAt(lerp(R0, R1, 0.5)).x;
  const K = [
    [0, -430, 820, 2.2],
    [cPile - 0.04, -330, 826, 2.0],
    [cPile + 0.14, 0, 960, 0.8],
    [cHid - 0.03, -120, 850, 1.45],
    [cHid + 0.12, -84, 862, 1.95],
    [0.97, -60, 848, 2.5],
    [1.09, -430, 850, 2.1],
    [cNight, -400, 815, 1.8],
    [cFold + 0.09, 0, 770, 0.85],
    [cFold + 0.33, 0, 290, 0.64],
    [c30 + 0.04, -90, -34, 2.0],
    [c60 + 0.04, 90, -34, 2.0],
    [c42a + 0.04, 0, -44, 1.75],
    [cSlip + 0.01, 0, 190, 0.72],
    [cOpen + 0.14, 0, 318, 1.55],
    [c50 + 0.02, 0, 334, 1.8],
    [cLeaf - 0.02, 0, 560, 0.92],
    [cLeaf + 0.2, -50, 660, 1.5],
    [c42b + 0.03, -90, 672, 2.9],
    [cPoint - 0.02, -90, 704, 2.4],
    [cPoint + 0.15, -80, 830, 1.7],
    [cFox + 0.07, -10, 850, 1.9],
    [cTree + 0.03, 0, 540, 0.52],
    [cRun - 0.04, -10, 770, 1.45],
    [R0 + 0.04, 90, 660, 1.8],
    [lerp(R0, R1, 0.5), fr + 30, 640, 1.85],
    [R1 + 0.02, X52 - 10, 650, 2.05],
    [cNo + 0.04, 210, 400, 0.78],
    [6.12, 420, 640, 1.8],
    [cAdd + 0.05, 440, 628, 1.9],
    [S0 + 0.05, 452, 620, 1.5],
    [S0 + 0.19, 320, 480, 0.95],
    [7, 150, 520, 0.62],
  ];
  for (let k = 1; k < K.length; k++)
    K[k][0] = Math.max(K[k][0], K[k - 1][0] + 0.035);
  let ki = 0;
  while (ki < K.length - 2 && p > K[ki + 1][0]) ki++;
  const ka = K[ki],
    kb = K[ki + 1],
    kp = K[Math.max(0, ki - 1)],
    kn = K[Math.min(K.length - 1, ki + 2)];
  const kd = kb[0] - ka[0],
    ks = clamp((p - ka[0]) / kd, 0, 1),
    ks2 = ks * ks,
    ks3 = ks2 * ks;
  const cam = [0, 0, 0];
  for (let d = 1; d <= 3; d++) {
    const v = (q) => (d === 3 ? Math.log(q[d]) : q[d]);
    const m0 = ki > 0 ? (0.6 * (v(kb) - v(kp))) / (kb[0] - kp[0]) : 0;
    const m1 =
      ki + 2 < K.length ? (0.6 * (v(kn) - v(ka))) / (kn[0] - ka[0]) : 0;
    cam[d - 1] =
      (2 * ks3 - 3 * ks2 + 1) * v(ka) +
      (ks3 - 2 * ks2 + ks) * kd * m0 +
      (-2 * ks3 + 3 * ks2) * v(kb) +
      (ks3 - ks2) * kd * m1;
  }
  const Z = Math.exp(cam[2]) * (1 + 0.012 * Math.sin(t * 0.43));
  const CX = cam[0] + (7 * Math.sin(t * 0.31)) / Z,
    CY = cam[1] + (5 * Math.sin(t * 0.27 + 1.3)) / Z;

  let GA = 1;
  const al = (v) => {
    c.globalAlpha = clamp(GA * v, 0, 1);
  };
  const poly = (pts, col) => {
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) c.lineTo(pts[k][0], pts[k][1]);
    c.closePath();
    c.fillStyle = col;
    c.fill();
  };
  const txt = (s, x, y, font, col) => {
    c.font = font;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = col;
    c.fillText(s, x, y);
  };
  const line = (pts, col, w) => {
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) c.lineTo(pts[k][0], pts[k][1]);
    c.strokeStyle = col;
    c.lineWidth = w;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.stroke();
  };

  c.globalAlpha = 1;
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, night > 0.5 ? '#0f1a29' : '#15243a');
  bg.addColorStop(1, '#27425a');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  for (let k = 0; k < 11; k++) {
    const ox = hash(k) * 1900 - 300 - CX * 0.1,
      oy = hash(k + 20) * 1100 - 150 - CY * 0.1;
    c.globalAlpha = 0.035 + 0.03 * hash(k + 40);
    poly(
      [
        [ox, oy],
        [ox + 300 + 420 * hash(k + 60), oy + 160 * hash(k + 80) - 60],
        [ox + 140 * hash(k + 100), oy + 260 + 300 * hash(k + 120)],
      ],
      k % 3 ? '#ffffff' : '#000000',
    );
  }
  if (night > 0.01) {
    const mq = win(p, 0.98, cFold + 0.16);
    const mx = lerp(240, 1060, mq),
      my = 190 - 90 * Math.sin(Math.PI * mq);
    for (let k = 0; k < 26; k++) {
      c.globalAlpha =
        night * (0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.7 + k * 2.1)));
      c.fillStyle = PAPER;
      c.fillRect(hash(k + 200) * W, hash(k + 230) * 330, 3, 3);
    }
    c.globalAlpha = night;
    c.fillStyle = PAPER;
    c.beginPath();
    c.arc(mx, my, 34, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#101c2c';
    c.beginPath();
    c.arc(mx + 15, my - 8, 30, 0, Math.PI * 2);
    c.fill();
  }

  c.save();
  c.translate(W / 2, H / 2);
  c.scale(Z, Z);
  c.translate(-CX, -CY);
  GA = 1;

  const ripple = bump(p, cHid + 0.09, 0.07) + 0.8 * bump(p, cFox + 0.02, 0.07);
  al(0.3);
  c.fillStyle = '#060c14';
  c.fillRect(-600, GY + 26, 1250, 330);
  for (let k = 0; k < 34; k++) {
    const y = GY + 12 + (33 - k) * 9;
    const top = k > 26 ? (k - 26) / 7 : 0;
    const x =
      (hash(k) - 0.5) * 38 + Math.sin(t * 13 + k * 1.3) * 5 * ripple * top;
    const w = 1150 + (hash(k + 9) - 0.5) * 60;
    al(1);
    c.fillStyle =
      hash(k + 5) > 0.62 ? PAPER2 : hash(k + 5) > 0.3 ? PAPER : '#eadcc0';
    c.fillRect(x - w / 2, y, w, 9.6);
    c.fillStyle = PAPER3;
    c.fillRect(x - w / 2, y + 7.6, w, 2);
  }
  al(1);
  poly(
    [
      [-575, GY + 12],
      [-535, GY - 22],
      [615, GY - 22],
      [575, GY + 12],
    ],
    '#fbf3e2',
  );
  al(0.5);
  txt('1,000,000 records', 0, GY + 170, 'italic 44px Georgia', INK);

  for (let k = 0; k < 6; k++) {
    const q = win(p, 1.02 + k * 0.07, 1.16 + k * 0.07);
    if (q <= 0 || q >= 1) continue;
    const a = eo(q) * 2.9,
      xl = -572 - 260 * Math.max(0, q - 0.6),
      w = 330;
    const ex = Math.cos(a) * w,
      ey = Math.sin(a) * w * 0.8;
    al(1 - win(q, 0.7, 1));
    poly(
      [
        [xl, GY + 12],
        [xl + 40, GY - 22],
        [xl + 40 + ex, GY - 22 - ey],
        [xl + ex, GY + 12 - ey],
      ],
      a > 1.57 ? PAPER3 : PAPER,
    );
  }

  const ribbon = (x0, y0, x1, y1, w, prog, col) => {
    if (prog <= 0.001) return;
    const xe = lerp(x0, x1, prog),
      ye = lerp(y0, y1, prog);
    poly(
      [
        [x0 - w / 2, y0],
        [x0 + w / 2, y0],
        [xe + w / 2, ye],
        [xe - w / 2, ye],
      ],
      col,
    );
    line(
      [
        [x0, y0],
        [xe, ye],
      ],
      'rgba(31,45,59,0.25)',
      2,
    );
  };
  const mpw = 60 + 100 * open;
  al(bEdge * (1 - slip));
  ribbon(-180, 46, -760, 284, 26, eo(bEdge), PAPER3);
  ribbon(180, 46, 760, 284, 26, eo(bEdge), PAPER3);
  al(1);
  ribbon(0, 46, 0, 284, 28, eo(bEdge), PAPER3);
  const le = eo(lf);
  const aCx = lerp(440, 348, sp),
    bCx = 602 + 70 * sp - 70;
  if (lf > 0) {
    al(1 - dim);
    ribbon(-mpw, 376, -440, LT, 22, le, PAPER3);
    al(1);
    ribbon(0, 376, 0, LT, 22, le, PAPER3);
    al(1 - dim);
    ribbon(mpw, 376, aCx, LT, 22, le, PAPER3);
    al(dv);
    ribbon(mpw * 1.5 + 80 * dv, 376, bCx + 70, LT, 22, dv, PAPER3);
  }

  const strip = (x, y, n, pw, h, hi, hiAmt, extra) => {
    const x0 = x - (n * pw) / 2,
      d = 9;
    const a0 = c.globalAlpha;
    c.globalAlpha = a0 * 0.3;
    c.fillStyle = '#060c14';
    c.fillRect(x0 + 10, y - h / 2 + 16, n * pw + extra, h);
    c.globalAlpha = a0;
    const cnt = n + (extra > 1 ? 1 : 0);
    for (let j = 0; j < cnt; j++) {
      const xa = x0 + j * pw,
        xb = j < n ? xa + pw : xa + extra;
      const ya = j % 2 ? -d : d,
        yb = j % 2 ? d : -d;
      const pts = [
        [xa, y - h / 2 + ya],
        [xb, y - h / 2 + yb],
        [xb, y + h / 2 + yb],
        [xa, y + h / 2 + ya],
      ];
      poly(pts, j % 2 ? PAPER2 : PAPER);
      if (j === hi && hiAmt > 0) {
        c.globalAlpha = a0 * 0.7 * hiAmt;
        poly(pts, GOLD);
        c.globalAlpha = a0;
      }
      line(
        [
          [xa, y - h / 2 + ya],
          [xa, y + h / 2 + ya],
        ],
        'rgba(31,45,59,0.22)',
        2,
      );
    }
  };
  const tab = (x, y, label, sc, hot) => {
    c.save();
    c.translate(x, y);
    c.scale(sc, sc);
    const a0 = c.globalAlpha;
    c.globalAlpha = a0 * 0.3;
    poly(
      [
        [-34, -62],
        [46, -62],
        [46, -18],
        [6, 4],
        [-34, -18],
      ],
      '#060c14',
    );
    c.globalAlpha = a0;
    poly(
      [
        [-40, -70],
        [40, -70],
        [40, -24],
        [0, -2],
        [-40, -24],
      ],
      hot > 0.5 ? GOLD : TEAL,
    );
    poly(
      [
        [-40, -70],
        [40, -70],
        [-40, -24],
      ],
      'rgba(255,255,255,0.14)',
    );
    poly(
      [
        [-40, -24],
        [0, -2],
        [40, -24],
      ],
      hot > 0.5 ? '#d9962a' : TEAL2,
    );
    txt(label, 0, -45, 'bold 38px Arial', hot > 0.5 ? INK : '#ffffff');
    c.restore();
  };
  const bundle = (x, y, label, b, sx, rot, fade) => {
    if (b <= 0.001) return;
    const e = eo(b);
    c.save();
    c.translate(
      lerp(x * 0.35, x, e) + sx,
      lerp(GY - 30, y, e) + Math.abs(sx) * 0.55,
    );
    c.rotate((1 - e) * (x < 0 ? 1.1 : -1.1) + rot);
    c.scale(0.2 + 0.8 * back(b), 0.2 + 0.8 * back(b));
    GA = Math.min(1, b * 4) * fade;
    al(1);
    for (let k = 2; k >= 1; k--) {
      c.fillStyle = k === 2 ? PAPER3 : PAPER2;
      c.fillRect(-90 + k * 7, -48 + k * 9, 180, 96);
    }
    strip(0, 0, 3, 60, 96, -1, 0, 0);
    c.fillStyle = TEAL;
    c.fillRect(-97, -11, 194, 22);
    c.fillStyle = TEAL2;
    c.fillRect(-97, 5, 194, 6);
    al(0.85);
    txt(label, 0, 96, 'italic 34px Georgia', PAPER);
    c.restore();
    GA = 1;
  };
  bundle(
    -760,
    330,
    'under 30',
    bStack(0),
    -260 * slip,
    -0.28 * slip,
    1 - 0.78 * slip,
  );
  bundle(
    760,
    330,
    '60 and up',
    bStack(2),
    260 * slip,
    0.28 * slip,
    1 - 0.78 * slip,
  );

  const bM = bStack(1);
  if (bM > 0.001) {
    const e = eo(bM);
    c.save();
    c.translate(0, lerp(GY - 30, 330, e));
    c.rotate((1 - e) * -0.9);
    c.scale(0.2 + 0.8 * back(bM), 0.2 + 0.8 * back(bM));
    GA = Math.min(1, bM * 4);
    al(1 - open);
    for (let k = 2; k >= 1; k--) {
      c.fillStyle = k === 2 ? PAPER3 : PAPER2;
      c.fillRect(-90 + k * 7, -48 + k * 9, 180, 96);
    }
    al(1);
    strip(0, 0, 3, mpw, 96, 1, ss(win(p, c50 + 0.06, c50 + 0.16)), mpw * dv);
    al(1 - open);
    c.fillStyle = TEAL;
    c.fillRect(-97, -11, 194, 22);
    al(0.85 * (1 - open));
    txt('30 to 59', 0, 96, 'italic 34px Georgia', PAPER);
    al(open);
    tab(
      -mpw / 2,
      -40,
      '40',
      back(open) * (1 + 0.28 * bump(p, c40 + 0.03, 0.07)),
      bump(p, c40 + 0.03, 0.07),
    );
    tab(
      mpw / 2,
      -40,
      '50',
      back(open) * (1 + 0.28 * bump(p, c50 + 0.03, 0.07)),
      bump(p, c50 + 0.03, 0.07),
    );
    if (dv > 0.9) {
      al(win(dv, 0.9, 1));
      tab(mpw * 1.5, -40, '55', 1, 1);
    }
    c.restore();
    GA = 1;
  }

  if (bRoot > 0.001) {
    const e = eo(bRoot);
    c.save();
    c.translate(0, lerp(GY - 30, 0, e));
    c.rotate((1 - e) * 0.8);
    c.scale(0.2 + 0.8 * back(bRoot), 0.2 + 0.8 * back(bRoot));
    GA = Math.min(1, bRoot * 4);
    al(1);
    strip(0, 0, 3, 180, 96, 1, ss(win(p, c42a + 0.02, c42a + 0.1)), 0);
    tab(
      -90,
      -40,
      '30',
      1 + 0.3 * bump(p, c30 + 0.03, 0.07),
      bump(p, c30 + 0.03, 0.07),
    );
    tab(
      90,
      -40,
      '60',
      1 + 0.3 * bump(p, c60 + 0.03, 0.07),
      bump(p, c60 + 0.03, 0.07),
    );
    c.restore();
    GA = 1;
  }
  const treeLabel =
    ss(win(p, cTree - 0.02, cTree + 0.08)) *
      (1 - ss(win(p, cRun - 0.08, cRun))) +
    ss(win(p, S0 + 0.2, 6.99));
  if (treeLabel > 0.01) {
    al(treeLabel);
    txt('B+ tree', 430, -20, 'italic 64px Georgia', PAPER);
  }

  const cellText = Z * 21 > 9;
  const cell = (cx, cy, label, hot, a, drop) => {
    if (a <= 0.001) return;
    c.save();
    c.translate(cx, cy - (1 - eo(a)) * 240 * drop);
    c.rotate((1 - eo(a)) * 0.7 * drop);
    const a0 = c.globalAlpha;
    c.globalAlpha = a0 * Math.min(1, a * 3);
    const s = 1 + 0.25 * hot * (0.6 + 0.4 * Math.sin(t * 4));
    c.scale(s, s);
    c.fillStyle = 'rgba(31,45,59,0.2)';
    c.fillRect(-13, -21, 30, 46);
    c.fillStyle = hot > 0 ? GOLD : drop ? '#fff8e8' : PAPER2;
    c.fillRect(-15, -23, 30, 46);
    if (cellText) txt(label, 0, 1, 'bold 20px Arial', INK);
    c.restore();
    c.globalAlpha = a0;
  };
  const pageRect = (x0, x1, ear) => {
    const a0 = c.globalAlpha;
    c.globalAlpha = a0 * 0.3;
    c.fillStyle = '#060c14';
    c.fillRect(x0 + 9, -43, x1 - x0, 110);
    c.globalAlpha = a0;
    poly(
      [
        [x0, -55],
        [x1 - ear, -55],
        [x1, -55 + ear],
        [x1, 55],
        [x0, 55],
      ],
      PAPER,
    );
    if (ear > 0)
      poly(
        [
          [x1 - ear, -55],
          [x1, -55 + ear],
          [x1 - ear, -55 + ear],
        ],
        PAPER3,
      );
    c.fillStyle = 'rgba(31,45,59,0.16)';
    c.fillRect(x0 + 14, -36, x1 - x0 - 28 - ear, 4);
  };
  if (lf > 0) {
    const lb = back(lf);
    const hot42 = win(g, 3.85, 4);
    const hot52 = ss(win(p, R1 - 0.03, R1 + 0.03));
    for (let n = 0; n < 3; n++) {
      const lx = (n - 1) * 440;
      c.save();
      c.translate(lerp(0, lx, le), lerp(330, 680, le));
      c.scale(0.15 + 0.85 * lb, 0.15 + 0.85 * lb);
      if (n === 1) c.translate(0, -10 * hl * (1 - win(p, cRun - 0.1, cRun)));
      if (n === 2) c.translate(Math.sin(t * 38) * 3 * crowd, 0);
      GA = Math.min(1, lf * 3) * (n === 1 ? 1 : 1 - dim);
      al(1);
      if (n < 2) {
        pageRect(-190, 190, 22);
        if (n === 1 && hl > 0) {
          al(hl * (1 - ss(win(p, cTree, cTree + 0.1))));
          c.strokeStyle = GOLD;
          c.lineWidth = 6;
          c.strokeRect(-194, -59, 388, 118);
          al(1);
        }
        for (let k = 0; k < 10; k++)
          cell(
            -162 + 36 * k,
            4,
            String(30 + n * 10 + k),
            n === 1 && k === 2 ? hot42 : 0,
            1,
            0,
          );
      } else {
        if (sp > 0) pageRect(-6 + 70 * sp, 190 + 70 * sp, 22);
        pageRect(-190, lerp(190, 6, ss(win(sp, 0, 0.5))), sp > 0 ? 0 : 22);
        if (crowd > 0.01) {
          al(crowd);
          line(
            [
              [0, -55],
              [7, -28],
              [-6, -4],
              [7, 22],
              [-3, 55],
            ],
            RED2,
            3,
          );
          al(1);
        }
        const arr = [
          [50, 1, 0],
          [51, 1, 0],
          [52, 1, 0],
          [53, win(p, 6.06, 6.17), 1],
          [54, 1, 0],
          [55, win(p, cOrder - 0.13, cOrder - 0.02), 1],
          [56, 1, 0],
          [57, win(p, cAdd, cAdd + 0.1), 1],
          [58, 1, 0],
          [59, win(p, cAdd + 0.08, cAdd + 0.18), 1],
        ];
        let slot = 0;
        for (let k = 0; k < 10; k++) {
          const e = arr[k];
          cell(
            -162 + 36 * slot + (e[0] >= 55 ? 70 * sp : 0),
            4,
            String(e[0]),
            e[0] === 52 ? hot52 * (1 - win(p, 6.0, 6.1)) : 0,
            e[1],
            e[2],
          );
          slot += eo(e[1]);
        }
      }
      c.restore();
      GA = 1;
    }

    const lk = win(lf, 0.85, 1);
    const hotLink = ss(win(p, cLinked - 0.06, cLinked + 0.04));
    const bridge = (x0, x1, hot, a) => {
      if (a <= 0.001) return;
      al(a);
      c.fillStyle = hot > 0.5 ? GOLD : TEAL;
      c.fillRect(x0 - 4, LT, x1 - x0 + 8, 16);
      c.fillStyle = hot > 0.5 ? '#d9962a' : TEAL2;
      c.fillRect(x0 - 4, LT + 11, x1 - x0 + 8, 5);
      const m = (x0 + x1) / 2 + (hot > 0.5 ? ((t * 30) % 16) - 8 : 0);
      line(
        [
          [m - 5, LT + 3],
          [m + 2, LT + 7],
          [m - 5, LT + 11],
        ],
        hot > 0.5 ? INK : PAPER,
        2.5,
      );
    };
    bridge(-250, -190, 0, lk * (1 - dim));
    bridge(190, 250, hotLink, lk);
    bridge(446, 498 + 70 * sp - 64, 1, sp);
  }

  if (card > 0.001) {
    c.save();
    c.beginPath();
    c.rect(X42 - 120, GY - 200, 240, 205);
    c.clip();
    c.translate(X42, GY + 50 - 104 * card);
    c.rotate(-0.06);
    al(1);
    c.fillStyle = '#fffaf0';
    c.fillRect(-56, -40, 112, 96);
    c.fillStyle = RED;
    c.fillRect(-56, -40, 112, 12);
    txt('42', -26, -6, 'bold 26px Arial', INK);
    c.fillStyle = 'rgba(31,45,59,0.25)';
    c.fillRect(-2, -14, 46, 5);
    c.fillRect(-2, -2, 34, 5);
    c.fillRect(-44, 14, 88, 5);
    c.restore();
  }

  const P = [
    [0, -150],
    [0, -6],
    [0, 330],
    [0, LT + 4],
    [X42, 684],
    [X42, GY - 96],
  ];
  const head = (gg) => {
    const k = Math.min(4, Math.floor(gg)),
      s = clamp(gg - k, 0, 1);
    return [lerp(P[k][0], P[k + 1][0], s), lerp(P[k][1], P[k + 1][1], s)];
  };
  if (g > 0.001) {
    const pts = [P[0]];
    for (let k = 1; k <= 5 && k <= Math.floor(g); k++) pts.push(P[k]);
    if (g < 5) pts.push(head(g));
    al(0.4);
    line(pts, '#0b1420', 13);
    al(1);
    line(pts, GOLD, 6);
    for (let k = 1; k <= 4 && k <= Math.floor(g); k++) {
      c.fillStyle = GOLD;
      c.beginPath();
      c.arc(P[k][0], P[k][1], 9 + 6 * bump(g, k, 0.25), 0, Math.PI * 2);
      c.fill();
    }
    if (g > 4.05) {
      const h5 = head(g);
      poly(
        [
          [h5[0] - 11, h5[1] - 8],
          [h5[0] + 11, h5[1] - 8],
          [h5[0], h5[1] + 10],
        ],
        GOLD,
      );
    }
  }

  const hop = win(p, R0, R1);
  if (hop > 0) {
    const hx = lerp(X42, X52, ss(hop));
    al(0.4);
    line(
      [
        [X42, LT + 4],
        [hx, LT + 4],
      ],
      '#0b1420',
      12,
    );
    al(1);
    line(
      [
        [X42, 662],
        [X42, LT + 4],
        [hx, LT + 4],
      ],
      GOLD,
      6,
    );
    if (hop >= 1)
      line(
        [
          [X52, LT + 4],
          [X52, 660],
        ],
        GOLD,
        6,
      );
  }

  const ghost =
    ss(win(p, cNo - 0.14, cNo - 0.02)) *
    (1 - ss(win(p, cNo + 0.1, cNo + 0.24)));
  if (ghost > 0.01) {
    al(ghost * 0.8);
    c.setLineDash([16, 14]);
    c.lineDashOffset = -t * 40;
    line(
      [
        [X42 + 40, LT - 8],
        [-46, 330],
        [-46, 0],
        [46, 0],
        [46, 330],
        [X52 + 60, LT - 8],
      ],
      PAPER,
      5,
    );
    c.setLineDash([]);
    c.lineDashOffset = 0;
    const xq = ss(win(p, cNo, cNo + 0.07));
    al(ghost * xq);
    line(
      [
        [-36, 140],
        [-36 + 72 * xq, 140 + 72 * xq],
      ],
      RED3,
      10,
    );
    line(
      [
        [36, 140],
        [36 - 72 * xq, 140 + 72 * xq],
      ],
      RED3,
      10,
    );
  }

  const tagPop = win(p, cKey, cKey + 0.06);
  const tagFade = 1 - win(g, 3.8, 4);
  if (tagPop > 0 && tagFade > 0) {
    const r = ss(win(p, 0.95, 1.14));
    let tx = lerp(X42 + 34, 0, r),
      ty = lerp(GY - 50, -150, eo(r)) + 5 * Math.sin(t * 2.1);
    let tr = 0.14 * Math.sin(t * 2.6) * (1 - r) - 0.5 * Math.sin(Math.PI * r);
    if (g > 0) {
      const hd = head(Math.min(g, 4));
      tx = hd[0];
      ty = hd[1] - 4;
      tr = 0.1 * Math.sin(t * 3);
    }
    c.save();
    c.translate(tx, ty);
    c.rotate(tr);
    const s = back(tagPop) * (0.55 + 0.45 * tagFade);
    c.scale(s, s);
    al(0.3 * tagFade);
    c.fillStyle = '#060c14';
    c.fillRect(-36, -20, 84, 52);
    al(tagFade);
    poly(
      [
        [-58, 0],
        [-36, -26],
        [42, -26],
        [42, 26],
        [-36, 26],
      ],
      '#fffaf0',
    );
    poly(
      [
        [-58, 0],
        [-36, -26],
        [-36, 26],
      ],
      PAPER2,
    );
    c.fillStyle = RED;
    c.beginPath();
    c.arc(-42, 0, 5, 0, Math.PI * 2);
    c.fill();
    txt('42', 6, 2, 'bold 38px Arial', RED2);
    c.restore();
  }

  const fx = foxAt(p);
  if (fx.a > 0) {
    c.save();
    if (fx.clip) {
      al(0.5);
      c.fillStyle = '#3a2c1c';
      c.beginPath();
      c.ellipse(X42 + (p > 4 ? 30 : 0), GY - 3, 62, 6, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.rect(X42 - 700, GY - 700, 1400, 698);
      c.clip();
    }
    al(1);
    c.translate(fx.x, fx.y);
    c.rotate(fx.rot);
    c.scale(fx.s * (2 - fx.sq), fx.s * fx.sq);
    c.translate(0, -40);
    const ph = fx.ph,
      am = fx.amp;
    const sw = Math.sin(ph) * 17 * am + (1 - am) * 3,
      sw2 = Math.sin(ph + 2.3) * 17 * am - (1 - am) * 3;
    const bob = Math.abs(Math.cos(ph)) * 4 * am;
    const wag = Math.sin(t * 6.5) * 9 * fx.wag + Math.sin(ph - 0.8) * 6 * am;
    const leg = (x0, y0, dx, col, lift) =>
      poly(
        [
          [x0 - 7, y0 - bob],
          [x0 + 7, y0 - bob],
          [x0 + dx + 3, 40 - lift],
          [x0 + dx - 3, 40 - lift],
        ],
        col,
      );
    leg(-32, 8, -sw2, RED2, Math.max(0, Math.cos(ph + 2.3)) * 9 * am);
    leg(20, 2, sw2, RED2, Math.max(0, -Math.cos(ph + 2.3)) * 9 * am);
    const T = [-98, -40 + wag - bob],
      Ta = [-46, -14 - bob],
      Tb = [-58, 8 - bob];
    poly([Ta, T, Tb], RED);
    poly(
      [
        T,
        [lerp(T[0], Ta[0], 0.36), lerp(T[1], Ta[1], 0.36)],
        [lerp(T[0], Tb[0], 0.36), lerp(T[1], Tb[1], 0.36)],
      ],
      '#fffaf0',
    );
    poly(
      [
        [-52, -12 - bob],
        [12, -27 - bob],
        [33, 4 - bob],
        [-41, 14 - bob],
      ],
      RED,
    );
    poly(
      [
        [-41, 14 - bob],
        [33, 4 - bob],
        [-4, 19 - bob],
      ],
      RED2,
    );
    poly(
      [
        [-52, -12 - bob],
        [12, -27 - bob],
        [-16, -2 - bob],
      ],
      RED3,
    );
    poly(
      [
        [12, -27 - bob],
        [33, 4 - bob],
        [40, -17 - bob],
      ],
      '#fffaf0',
    );
    leg(-38, 10, sw, RED, Math.max(0, Math.cos(ph)) * 9 * am);
    leg(24, 4, -sw, RED, Math.max(0, -Math.cos(ph)) * 9 * am);
    const hb = -bob * 1.4 + 2 * Math.sin(t * 2.2) * fx.wag;
    poly(
      [
        [16, -40 + hb],
        [19, -68 + hb],
        [32, -46 + hb],
      ],
      RED2,
    );
    poly(
      [
        [27, -44 + hb],
        [38, -67 + hb],
        [46, -41 + hb],
      ],
      RED,
    );
    poly(
      [
        [13, -42 + hb],
        [48, -45 + hb],
        [67, -22 + hb],
        [30, -7 + hb],
      ],
      RED3,
    );
    poly(
      [
        [30, -7 + hb],
        [67, -22 + hb],
        [42, -25 + hb],
      ],
      '#fffaf0',
    );
    poly(
      [
        [67, -22 + hb],
        [59, -26 + hb],
        [60, -18 + hb],
      ],
      INK,
    );
    c.fillStyle = INK;
    c.beginPath();
    c.arc(44, -34 + hb, 2.8, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  if (dv > 0 && dv <= 0.9) {
    const q = win(dv, 0, 0.9);
    al(1);
    tab(
      lerp(440, mpw * 1.5, ss(q)),
      lerp(LT + 30, 290, ss(q)) - 60 * Math.sin(Math.PI * q),
      '55',
      0.7 + 0.3 * q,
      1,
    );
  }

  c.restore();
  c.globalAlpha = 1;
}

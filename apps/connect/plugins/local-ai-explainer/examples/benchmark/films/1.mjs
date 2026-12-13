export default function draw(c, { t, scenes, words }) {
  const { sin, cos, PI, min, max, floor, ceil, hypot, atan2, log, exp } = Math;
  const TAU = PI * 2;
  const clamp = (x, a = 0, b = 1) => max(a, min(b, x));
  const mix = (a, b, k) => a + (b - a) * k;
  const smooth = (x) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };
  const outCubic = (x) => 1 - (1 - clamp(x)) ** 3;
  const outBack = (x) => {
    x = clamp(x) - 1;
    return 1 + 2.70158 * x * x * x + 1.70158 * x * x;
  };
  const H = (k) => {
    const v = sin(k * 127.1 + 311.7) * 43758.5453;
    return v - floor(v);
  };

  const INK = '#0a1224',
    CREAM = '#f6ecd6',
    CORAL = '#ff6f52',
    GOLD = '#ffc44d',
    MINT = '#59e0b8',
    TEAL = '#2c8f8a',
    STEEL = '#8fa3c7',
    WOOD = '#c98b5b',
    FRAME = '#111c33';

  const n = max(1, scenes.length),
    starts = [],
    durs = [];
  let acc = 0;
  for (let k = 0; k < n; k++) {
    const d = max(0.5, scenes[k].frames / 60);
    starts.push(acc);
    durs.push(d);
    acc += d;
  }
  const CUES = [
    [
      [0.2, 'triangle'],
      [0.42, 'movie'],
      [0.62, 'where'],
    ],
    [
      [0.42, 'phone'],
      [0.62, 'buttons'],
      [0.8, 'titles'],
    ],
    [
      [0.3, 'hub'],
      [0.42, 'relays'],
      [0.78, 'carrying'],
    ],
    [
      [0.14, 'checks'],
      [0.5, 'then'],
      [0.66, 'tunnel'],
      [0.84, 'opened'],
    ],
    [
      [0.3, 'started'],
      [0.45, 'pulses'],
      [0.68, 'they'],
    ],
    [
      [0.2, 'library'],
      [0.34, 'its'],
      [0.6, 'little'],
      [0.82, 'bytes'],
    ],
    [
      [0.28, 'tunnel'],
      [0.44, 'cloud'],
      [0.6, 'phone'],
      [0.76, 'blooms'],
    ],
    [
      [0.2, 'page'],
      [0.42, 'file'],
      [0.64, 'path'],
    ],
  ];
  const warps = [];
  for (let k = 0; k < n; k++) {
    const cues = CUES[k] || [],
      a = [[0, 0]];
    for (let q = 0; q < cues.length; q++) {
      let f = -1;
      if (words)
        for (let w = 0; w < words.length; w++) {
          const e = words[w];
          if (
            e[2] === k &&
            String(e[1])
              .toLowerCase()
              .replace(/[^a-z0-9]/g, '') === cues[q][1]
          ) {
            f = (e[0] - starts[k]) / durs[k];
            break;
          }
        }
      const prev = a[a.length - 1][1];
      if (!(f > prev + 0.04 && f < 0.96)) f = max(cues[q][0], prev + 0.04);
      a.push([cues[q][0], min(f, 0.97)]);
    }
    a.push([1, 1]);
    warps.push(a);
  }
  const T = (pp) => {
    const k = clamp(floor(pp), 0, n - 1),
      f = clamp(pp - k),
      a = warps[k];
    let q = 0;
    while (q < a.length - 2 && f > a[q + 1][0]) q++;
    return (
      starts[k] +
      durs[k] *
        mix(a[q][1], a[q + 1][1], (f - a[q][0]) / (a[q + 1][0] - a[q][0]))
    );
  };
  const R = (a, b) => {
    const ta = T(a);
    return clamp((t - ta) / max(1e-3, T(b) - ta));
  };

  const P = [
    [0, -215],
    [110, -185],
    [146, -100],
    [146, 110],
    [150, 330],
    [290, 480],
    [700, 430],
    [1080, 270],
    [1400, 200],
    [1850, 90],
    [2350, -300],
    [2800, -520],
    [3250, -330],
    [3620, -20],
    [3900, 100],
    [4500, 100],
    [5100, 100],
    [5420, 60],
    [5600, -30],
    [5700, -92],
  ];
  const M = P.length - 1;
  const cr = (uu) => {
    if (uu >= M) {
      const e = (uu - M) * 0.5;
      return [
        P[M][0] + (P[M][0] - P[M - 1][0]) * e,
        P[M][1] + (P[M][1] - P[M - 1][1]) * e,
      ];
    }
    if (uu <= 0) {
      const e = uu * 0.5;
      return [
        P[0][0] + (P[1][0] - P[0][0]) * e,
        P[0][1] + (P[1][1] - P[0][1]) * e,
      ];
    }
    const k = min(M - 1, floor(uu)),
      f = uu - k,
      f2 = f * f,
      f3 = f2 * f,
      a = P[max(k - 1, 0)],
      b = P[k],
      d = P[k + 1],
      e = P[min(k + 2, M)],
      out = [0, 0];
    for (let q = 0; q < 2; q++)
      out[q] =
        0.5 *
        (2 * b[q] +
          (d[q] - a[q]) * f +
          (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * f2 +
          (3 * b[q] - a[q] - 3 * d[q] + e[q]) * f3);
    return out;
  };
  const tanAt = (uu) => {
    const a = cr(uu - 0.02),
      b = cr(uu + 0.02);
    return [(b[0] - a[0]) / 0.04, (b[1] - a[1]) / 0.04];
  };

  const KEYS = [
    [0.0, 0, 8, 6, 5.2, -0.06],
    [0.28, 0, 0, 0, 4.4, -0.03],
    [0.5, 0, 0, 10, 2.5, 0.015],
    [0.78, 0, 26, 0, 3.0, 0.03],
    [1.0, 0, 20, 5, 2.7, 0.02],
    [1.2, 0.6, -60, 60, 1.25, 0],
    [1.42, 1.2, -110, 120, 0.95, -0.02],
    [1.62, 2, -166, 12, 2.7, -0.025],
    [1.8, 3, -150, -10, 2.2, 0.02],
    [1.93, 3.7, -140, -40, 2.4, 0.03],
    [2.0, 4.1, -40, 0, 1.7, 0],
    [2.12, 5.6, 40, -40, 0.8, -0.04],
    [2.26, 7.2, 60, -10, 0.95, 0],
    [2.36, 7.95, 0, 0, 1.7, 0.04],
    [2.5, 8, 0, 0, 2.2, 0.05],
    [2.6, 8.15, 40, -10, 1.8, 0.02],
    [2.74, 9.2, 320, -200, 0.9, -0.04],
    [2.88, 10.1, 30, -20, 2.3, -0.02],
    [3.0, 10.5, 40, -20, 2.0, 0],
    [3.12, 10.96, 0, -40, 1.3, 0],
    [3.28, 11, 0, -40, 2.9, 0.03],
    [3.46, 11.04, 10, -20, 2.2, 0],
    [3.56, 12.3, 80, 60, 0.9, 0.05],
    [3.68, 13.9, 60, 20, 1.5, 0.02],
    [3.78, 14.25, 80, 0, 2.0, 0],
    [3.9, 14.5, 190, 0, 1.3, -0.02],
    [4.0, 14.6, 230, 0, 1.45, 0],
    [4.1, 16, 80, 0, 1.3, 0.03],
    [4.2, 17.3, 300, -120, 0.62, 0],
    [4.34, 18, 300, -230, 1.9, -0.03],
    [4.5, 18, 300, -236, 3.0, 0],
    [4.64, 18, 60, -40, 1.2, 0.02],
    [4.8, 18, -200, 60, 1.0, 0],
    [4.92, 18, 300, -70, 1.55, 0],
    [5.0, 18, 260, -70, 1.7, 0],
    [5.12, 18.4, 60, -20, 3.2, 0.02],
    [5.24, 19, 0, 10, 4.8, 0],
    [5.42, 19, 20, 40, 3.1, -0.02],
    [5.58, 19, -4, 4, 5.4, 0.02],
    [5.78, 19, 22, -14, 7.0, 0.03],
    [6.0, 19, 26, -16, 6.0, 0],
    [6.09, 18, 0, 0, 1.7, 0.03],
    [6.2, 16.5, -60, 0, 1.5, 0],
    [6.3, 15, -40, 0, 1.7, -0.02],
    [6.38, 13.5, -60, -40, 0.95, 0.04],
    [6.46, 11, 0, 0, 1.3, 0],
    [6.54, 8.4, -40, 0, 0.85, -0.03],
    [6.62, 4.4, -20, -10, 1.25, 0],
    [6.7, 2.5, -110, -20, 1.9, 0.02],
    [6.78, 0, 0, 0, 2.6, 0],
    [7.0, 0, 0, 12, 3.3, 0.02],
    [7.1, 0, 0, 60, 2.2, 0],
    [7.26, 0, 0, 215, 0.95, -0.02],
    [7.36, 0, 1500, 300, 0.4, 0],
    [7.48, 0, 5600, 150, 0.5, 0.02],
    [7.66, 0, 3600, 200, 0.26, 0],
    [7.86, 0, 2950, 165, 0.186, 0],
    [8.0, 0, 2950, 150, 0.178, 0],
  ];
  const NK = KEYS.length,
    KT = [];
  for (let k = 0; k < NK; k++) {
    let v = T(KEYS[k][0]);
    if (k && v < KT[k - 1] + 0.04) v = KT[k - 1] + 0.04;
    KT.push(v);
  }
  const val = (k, col) => (col === 4 ? log(KEYS[k][4]) : KEYS[k][col]);

  const track = (col, x) => {
    if (x <= KT[0]) return val(0, col);
    if (x >= KT[NK - 1]) return val(NK - 1, col);
    let k = 0;
    while (k < NK - 2 && x > KT[k + 1]) k++;
    const slope = (j) => {
      if (j <= 0 || j >= NK - 1) return 0;
      const h0 = KT[j] - KT[j - 1],
        h1 = KT[j + 1] - KT[j],
        d0 = (val(j, col) - val(j - 1, col)) / h0,
        d1 = (val(j + 1, col) - val(j, col)) / h1;
      if (d0 * d1 <= 0) return 0;
      const w1 = 2 * h1 + h0,
        w2 = h1 + 2 * h0;
      return (w1 + w2) / (w1 / d0 + w2 / d1);
    };
    const h = KT[k + 1] - KT[k],
      s = (x - KT[k]) / h,
      s2 = s * s,
      s3 = s2 * s;
    return (
      (2 * s3 - 3 * s2 + 1) * val(k, col) +
      (s3 - 2 * s2 + s) * h * slope(k) +
      (3 * s2 - 2 * s3) * val(k + 1, col) +
      (s3 - s2) * h * slope(k + 1)
    );
  };

  const S = track(1, t),
    sPos = cr(S),
    sTan = tanAt(S),
    sLen = max(1, hypot(sTan[0], sTan[1])),
    z = clamp(exp(track(4, t)), 0.12, 12),
    cx = sPos[0] + track(2, t) + (5 / z) * sin(t * 0.7),
    cy = sPos[1] + track(3, t) + (4 / z) * cos(t * 0.9),
    rot = track(5, t) + 0.006 * sin(t * 0.5),
    VR = 760 / z;
  const vis = (x, y, r) => hypot(x - cx, y - cy) < VR + r;

  const al = (a) => {
    c.globalAlpha = clamp(a);
  };
  const rr = (x, y, w, h, r) => {
    w = max(0, w);
    h = max(0, h);
    r = max(0, min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  };
  const box = (x, y, w, h, r, fill) => {
    rr(x, y, w, h, r);
    c.fillStyle = fill;
    c.fill();
  };
  const disc = (x, y, r, fill) => {
    c.beginPath();
    c.arc(x, y, max(0, r), 0, TAU);
    c.fillStyle = fill;
    c.fill();
  };
  const ring = (x, y, r, stroke, lw) => {
    c.beginPath();
    c.arc(x, y, max(0, r), 0, TAU);
    c.strokeStyle = stroke;
    c.lineWidth = lw;
    c.stroke();
  };
  const poly = (pts) => {
    c.beginPath();
    for (let k = 0; k < pts.length; k++)
      if (k) c.lineTo(pts[k][0], pts[k][1]);
      else c.moveTo(pts[k][0], pts[k][1]);
    c.closePath();
  };
  const line = (x0, y0, x1, y1, stroke, lw) => {
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.strokeStyle = stroke;
    c.lineWidth = lw;
    c.lineCap = 'round';
    c.stroke();
  };
  const label = (s, x, y, size, color, font, align, weight) => {
    c.save();
    c.translate(x, y);
    c.scale(size / 40, size / 40);
    c.font = (weight || 'bold') + ' 40px ' + (font || 'Arial');
    c.textAlign = align || 'center';
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(s, 0, 0);
    c.restore();
  };

  const stroke = (u0, u1, color, px, alpha, dash) => {
    if (u1 - u0 < 0.002 || alpha <= 0.004) return;
    c.beginPath();
    let q = cr(u0);
    c.moveTo(q[0], q[1]);
    for (let k = floor(u0 * 12) + 1; k < u1 * 12 && k <= M * 12; k++) {
      q = cr(k / 12);
      c.lineTo(q[0], q[1]);
    }
    q = cr(u1);
    c.lineTo(q[0], q[1]);
    al(alpha);
    c.strokeStyle = color;
    c.lineWidth = px / z;
    c.lineCap = c.lineJoin = 'round';
    if (dash) c.setLineDash([26, 22]);
    c.stroke();
    if (dash) c.setLineDash([]);
    al(1);
  };

  const bloom = max(
    smooth(R(0.42, 0.5)) * (1 - smooth(R(0.64, 0.86))),
    smooth(R(6.76, 6.97)),
  );
  const tokIn = R(0.7, 0.86),
    outbound = t < T(6.0),
    gold = smooth(R(7.56, 7.8)),
    beat = (t / 1.08333) % 1,
    flash = (1 - beat) ** 3,
    hubSpin = TAU * smooth(R(2.38, 2.56));
  const layers = (lo, hi) => {
    stroke(lo, hi, CREAM, 3, 0.28, true);
    const ce = min(hi, outbound ? S : M);
    stroke(lo, ce, CORAL, 14, 0.16 * tokIn);
    stroke(lo, ce, CORAL, 5, 0.95 * tokIn);
    if (!outbound) {
      stroke(max(lo, S), hi, MINT, 14, 0.18);
      stroke(max(lo, S), hi, MINT, 5, 0.95);
    }
    stroke(lo, hi, GOLD, 18, 0.2 * gold);
    stroke(lo, hi, GOLD, 6, 0.9 * gold);
  };

  const sky = c.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, '#0b162c');
  sky.addColorStop(1, '#122747');
  c.globalAlpha = 1;
  c.fillStyle = sky;
  c.fillRect(0, 0, 1280, 720);

  c.save();
  c.translate(640, 360);
  c.rotate(rot);
  c.scale(z, z);
  c.translate(-cx, -cy);

  {
    const st = z > 0.45 ? 40 : 80,
      x0 = floor((cx - VR) / st) * st,
      x1 = cx + VR + st,
      k0 = floor((cy - VR) / 150) - 1,
      k1 = ceil((cy + VR) / 150) + 1;
    c.lineWidth = 1.5 / z;
    c.lineJoin = 'round';
    for (let k = k0; k <= k1; k++) {
      c.beginPath();
      for (let x = x0; x <= x1; x += st) {
        const y =
          k * 150 + 46 * sin(x / 310 + k * 1.3) + 24 * sin(x / 131 - k * 2.1);
        if (x === x0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.strokeStyle =
        ((k % 4) + 4) % 4 === 0
          ? 'rgba(140,180,215,.17)'
          : 'rgba(140,180,215,.08)';
      c.stroke();
    }
  }

  if (cx > 2080 - VR - 400 && cx < 2080 + VR + 400) {
    const y0 = floor((cy - VR) / 80) * 80 - 80,
      y1 = cy + VR + 80;
    for (let pass = 0; pass < 2; pass++) {
      c.beginPath();
      for (let y = y0; y <= y1; y += 80) {
        const x = 2080 + 170 * sin(y / 340) + 80 * sin(y / 150 + 1);
        if (y === y0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.strokeStyle = pass ? '#1c4770' : '#15355a';
      c.lineWidth = pass ? 26 : 74;
      c.lineCap = c.lineJoin = 'round';
      c.stroke();
    }
  }

  for (let k = 0; k < 150; k++) {
    const x = -700 + H(k) * 7600,
      y = (k % 2 ? 1 : -1) * (560 + H(k + 500) * 1400),
      r = 22 + 16 * H(k + 900);
    if (!vis(x, y, 60)) continue;
    disc(x + 8, y + 10, r, 'rgba(0,0,0,.25)');
    disc(x, y, r, H(k + 77) > 0.5 ? '#1f5a5c' : '#27706a');
    disc(x - r * 0.3, y - r * 0.3, r * 0.36, 'rgba(70,160,140,.55)');
  }

  {
    const la = clamp((0.8 - z) / 0.3) * 0.85;
    if (la > 0.01) {
      const names = [
        ['Phone', 0, 450],
        ['Hub', 1400, 500],
        ['Cloud', 2800, -890],
        ['Tunnel', 4500, 410],
        ['Computer', 5900, 380],
      ];
      al(la);
      for (let k = 0; k < names.length; k++)
        label(
          names[k][0],
          names[k][1],
          names[k][2],
          17 / z,
          CREAM,
          'Georgia',
          'center',
          'italic bold',
        );
      al(1);
    }
  }

  if (vis(2840, -60, 500)) {
    c.beginPath();
    c.ellipse(2840, -60, 340, 62, 0, 0, TAU);
    c.fillStyle = 'rgba(0,0,0,.22)';
    c.fill();
  }

  const FILE_COL = [
    '#3d6fb0',
    TEAL,
    '#e6dcc4',
    '#7a6bd1',
    '#d9604c',
    '#4aa3c4',
  ];
  const fileLift = outBack(R(5.22, 5.34));
  if (vis(5900, -200, 950)) {
    box(6230, -640, 70, 160, 4, '#10203f');
    poly([
      [5330, 300],
      [5330, -380],
      [5900, -760],
      [6470, -380],
      [6470, 300],
    ]);
    c.fillStyle = '#13254a';
    c.fill();
    c.strokeStyle = '#2a4573';
    c.lineWidth = 5;
    c.lineJoin = 'round';
    c.stroke();
    disc(5900, -90, 560, 'rgba(255,196,77,.05)');

    box(5440, 196, 920, 22, 6, WOOD);
    box(5470, 218, 18, 82, 2, '#8e5f3c');
    box(6312, 218, 18, 82, 2, '#8e5f3c');
    for (let k = 0; k < 3; k++) {
      c.save();
      c.translate(6310, 150);
      c.rotate((k - 1) * 0.55 + 0.05 * sin(t * 1.3 + k));
      c.beginPath();
      c.ellipse(0, -44, 13, 46, 0, 0, TAU);
      c.fillStyle = k === 1 ? '#27706a' : TEAL;
      c.fill();
      c.restore();
    }
    poly([
      [6282, 146],
      [6338, 146],
      [6330, 196],
      [6290, 196],
    ]);
    c.fillStyle = CORAL;
    c.fill();
    box(5476, 160, 34, 36, 5, CREAM);
    ring(5512, 176, 10, CREAM, 4);

    box(5870, 150, 60, 40, 0, '#3b4a6b');
    box(5810, 186, 180, 12, 6, '#56678c');
    rr(5540, -320, 720, 470, 26);
    c.fillStyle = INK;
    c.fill();
    c.strokeStyle = STEEL;
    c.lineWidth = 4;
    c.stroke();
    box(5560, -300, 680, 430, 14, '#12213f');
    label('Connect', 5586, -271, 26, CREAM, 'Georgia', 'left');

    for (let k = 0; k < 2; k++) {
      const g = (beat + k * 0.5) % 1;
      al(0.6 * (1 - g));
      ring(5900, -272, 9 + 34 * g, MINT, 2);
    }
    al(1);
    c.save();
    c.translate(5900, -272);
    c.scale(1.5 + 0.5 * flash, 1.5 + 0.5 * flash);
    c.beginPath();
    c.moveTo(0, 7);
    c.bezierCurveTo(-15, -4, -8, -14, 0, -5);
    c.bezierCurveTo(8, -14, 15, -4, 0, 7);
    c.fillStyle = MINT;
    c.fill();
    c.restore();

    box(6164, -285, 52, 26, 13, MINT);
    disc(6203, -272, 9.5, CREAM);

    const names = ['Library', 'Explainer', 'Todos'],
      lamps = [MINT, GOLD, CORAL];
    for (let k = 0; k < 3; k++) {
      const x0 = 5585 + k * 218;
      rr(x0, -232, 200, 332, 16);
      c.fillStyle = '#1a3158';
      c.fill();
      c.strokeStyle = 'rgba(143,163,199,.35)';
      c.lineWidth = 2;
      c.stroke();
      al(0.25 * flash);
      disc(x0 + 182, -214, 14, lamps[k]);
      al(0.5 + 0.5 * flash);
      disc(x0 + 182, -214, 6, lamps[k]);
      al(1);
      label(names[k], x0 + 16, 78, 17, CREAM, 'Arial', 'left');
    }

    rr(5853, -150, 100, 70, 8);
    c.strokeStyle = GOLD;
    c.lineWidth = 4;
    c.stroke();
    poly([
      [5893, -131],
      [5893, -99],
      [5919, -115],
    ]);
    c.fillStyle = GOLD;
    c.fill();
    for (let k = 0; k < 3; k++)
      box(5853, -56 + k * 22, 100 - k * 26, 8, 4, 'rgba(246,236,214,.5)');

    for (let k = 0; k < 4; k++) {
      const y = -150 + k * 44;
      ring(6052, y, 11, CORAL, 3.5);
      if (k < 2) {
        c.beginPath();
        c.moveTo(6046, y);
        c.lineTo(6051, y + 5);
        c.lineTo(6059, y - 5);
        c.strokeStyle = CREAM;
        c.lineWidth = 3;
        c.lineCap = c.lineJoin = 'round';
        c.stroke();
      }
      box(6074, y - 4, 96 - k * 14, 8, 4, 'rgba(246,236,214,.5)');
    }

    for (let s = 0; s < 3; s++) {
      const by = -150 + s * 90;
      box(5597, by, 176, 4, 1, WOOD);
      box(5597, by + 4, 176, 3, 0, 'rgba(0,0,0,.25)');
      for (let f = 0; f < 11; f++) {
        if (s === 1 && f === 6) continue;
        const h = 44 + 30 * H(s * 31 + f * 7),
          x = 5601 + f * 15.5,
          lean = H(s * 17 + f * 3 + 5) < 0.14 ? 0.16 : 0;
        c.save();
        c.translate(x + 6, by);
        c.rotate(lean);
        box(-6, -h, 12, h, 2, FILE_COL[floor(H(s * 13 + f * 29) * 6)]);
        box(-4, -h * 0.82, 8, 1.6, 0.8, 'rgba(10,18,36,.45)');
        box(-4, -h * 0.74, 8, 1.6, 0.8, 'rgba(10,18,36,.45)');
        disc(0, -8, 2.2, 'rgba(10,18,36,.4)');
        c.restore();
      }
    }
  }

  const tapT = T(0.205),
    press = R(0.19, 0.21) * (1 - R(0.24, 0.28)),
    relAge = t - T(0.27),
    iconS =
      1 -
      0.14 * press +
      (relAge > 0 ? 0.1 * sin(relAge * 18) * exp(-relAge * 6) : 0);
  const picture = () => {
    const g = c.createLinearGradient(0, -300, 0, -130);
    g.addColorStop(0, '#ff8f66');
    g.addColorStop(0.55, '#ffcf82');
    g.addColorStop(1, '#fff0c9');
    c.fillStyle = g;
    c.fillRect(-150, -300, 300, 170);
    const rise = smooth((t - T(6.8)) / 7),
      sy = -186 - 16 * rise;
    c.save();
    c.translate(40, sy);
    c.rotate(t * 0.12);
    al(0.2);
    c.fillStyle = '#fff6dc';
    for (let k = 0; k < 10; k++) {
      c.rotate(TAU / 10);
      c.beginPath();
      c.moveTo(34, -4);
      c.lineTo(86, 0);
      c.lineTo(34, 4);
      c.closePath();
      c.fill();
    }
    al(1);
    c.restore();
    disc(40, sy, 44, 'rgba(255,246,220,.32)');
    disc(40, sy, 29, '#fff6dc');
    for (let k = 0; k < 2; k++) {
      const x = -190 + ((t * (5 + k * 3) + 120 + k * 170) % 380),
        y = -272 + k * 26;
      c.beginPath();
      c.ellipse(x, y, 24, 6, 0, 0, TAU);
      c.ellipse(x + 14, y - 5, 14, 6, 0, 0, TAU);
      c.fillStyle = 'rgba(255,250,235,.8)';
      c.fill();
    }
    c.beginPath();
    c.moveTo(-150, -175);
    c.bezierCurveTo(-90, -215, -30, -150, 40, -178);
    c.bezierCurveTo(90, -198, 120, -170, 150, -185);
    c.lineTo(150, -130);
    c.lineTo(-150, -130);
    c.closePath();
    c.fillStyle = TEAL;
    c.fill();
    c.beginPath();
    c.moveTo(-150, -152);
    c.bezierCurveTo(-80, -172, -20, -136, 60, -152);
    c.bezierCurveTo(100, -160, 130, -141, 150, -147);
    c.lineTo(150, -130);
    c.lineTo(-150, -130);
    c.closePath();
    c.fillStyle = '#1d5f66';
    c.fill();
    c.beginPath();
    c.moveTo(-70, -130);
    c.bezierCurveTo(-30, -140, -76, -148, -34, -156);
    c.strokeStyle = 'rgba(246,236,214,.8)';
    c.lineWidth = 2.5;
    c.lineCap = 'round';
    c.stroke();
    box(72, -165, 14, 11, 1, CREAM);
    poly([
      [69, -165],
      [79, -175],
      [89, -165],
    ]);
    c.fillStyle = CORAL;
    c.fill();
  };
  if (vis(0, 0, 470)) {
    box(-166, -338, 360, 720, 52, 'rgba(0,0,0,.35)');
    rr(-180, -360, 360, 720, 52);
    c.fillStyle = INK;
    c.fill();
    c.strokeStyle = STEEL;
    c.lineWidth = 4;
    c.stroke();
    c.save();
    rr(-166, -346, 332, 692, 40);
    c.fillStyle = CREAM;
    c.fill();
    c.clip();
    label('Library', -148, -322, 22, INK, 'Georgia', 'left');
    disc(138, -322, 11, CORAL);
    disc(138, -325, 4, CREAM);
    c.beginPath();
    c.arc(138, -311, 7, PI, TAU);
    c.fillStyle = CREAM;
    c.fill();

    c.save();
    rr(-150, -300, 300, 170, 14);
    c.fillStyle = FRAME;
    c.fill();
    c.clip();
    if (bloom > 0.001) {
      picture();
      for (let gx = 0; gx < 10; gx++)
        for (let gy = 0; gy < 6; gy++) {
          const order =
              hypot((gx - 4.5) / 5, (gy - 2.5) / 3) * 0.6 +
              H(gx * 7 + gy * 13) * 0.25,
            s = 1 - outCubic((bloom * 1.5 - order) * 4);
          if (s <= 0.002) continue;
          const w = 30.6 * s,
            h = 28.9 * s;
          box(
            -135 + gx * 30 - w / 2,
            -285.8 + gy * 28.333 - h / 2,
            w,
            h,
            7 * (1 - s),
            FRAME,
          );
        }
    }
    if (bloom < 0.999) {
      const sx = -260 + ((t * 90) % 560);
      al(0.06 * (1 - bloom));
      poly([
        [sx, -130],
        [sx + 60, -300],
        [sx + 110, -300],
        [sx + 50, -130],
      ]);
      c.fillStyle = CREAM;
      c.fill();
      al((1 - bloom) * 0.5);
      ring(0, -215, 38 * iconS, CREAM, 3);
      al(1 - bloom);
      c.save();
      c.translate(0, -215);
      c.scale(iconS, iconS);
      poly([
        [18.4, 0],
        [-12, -15.2],
        [-12, 15.2],
      ]);
      c.fillStyle = CREAM;
      c.fill();
      c.restore();
      al(1);
    }
    c.restore();

    const prog = clamp(0.04 * bloom + clamp((t - T(6.95)) / 90));
    box(-150, -121, 300, 5, 2.5, 'rgba(10,18,36,.15)');
    box(-150, -121, 300 * prog, 5, 2.5, CORAL);
    disc(-150 + 300 * prog, -118.5, 6 * bloom, CORAL);

    const bx = [-150, -48, 38],
      bw = [92, 76, 76];
    for (let k = 0; k < 3; k++) {
      const b = sin(PI * R(1.56 + k * 0.045, 1.68 + k * 0.045));
      c.save();
      c.translate(bx[k] + bw[k] / 2, -81);
      c.scale(1 + 0.12 * b, 1 + 0.12 * b);
      rr(-bw[k] / 2, -19, bw[k], 38, 19);
      if (k === 0) {
        c.fillStyle = INK;
        c.fill();
        poly([
          [-24, -8],
          [-24, 8],
          [-11, 0],
        ]);
        c.fillStyle = CREAM;
        c.fill();
        box(-3, -3.5, 30, 7, 3.5, CREAM);
      } else {
        c.strokeStyle = INK;
        c.lineWidth = 2.5;
        c.stroke();
        c.beginPath();
        if (k === 1) {
          c.moveTo(0, -9);
          c.lineTo(0, 4);
          c.moveTo(-6, -1);
          c.lineTo(0, 5);
          c.lineTo(6, -1);
          c.moveTo(-9, 10);
          c.lineTo(9, 10);
        } else {
          c.moveTo(0, -8);
          c.lineTo(0, 8);
          c.moveTo(-8, 0);
          c.lineTo(8, 0);
        }
        c.lineCap = c.lineJoin = 'round';
        c.stroke();
      }
      al(0.35 * b);
      rr(-bw[k] / 2, -19, bw[k], 38, 19);
      c.fillStyle = CORAL;
      c.fill();
      al(1);
      c.restore();
    }

    label('Up next', -150, -36, 15, 'rgba(10,18,36,.55)', 'Arial', 'left');
    const thumbs = [TEAL, GOLD, CORAL, '#5b6bd6', '#3fb6a0'];
    for (let k = 0; k < 5; k++) {
      const y0 = -14 + k * 62,
        b = sin(PI * R(1.74 + k * 0.035, 1.87 + k * 0.035)),
        dx = 9 * b;
      box(-150 + dx, y0, 66, 46, 8, thumbs[k]);
      poly([
        [-123 + dx, y0 + 14],
        [-123 + dx, y0 + 32],
        [-108 + dx, y0 + 23],
      ]);
      c.fillStyle = 'rgba(10,18,36,.75)';
      c.fill();
      box(-72 + dx, y0 + 9, 110 + 70 * H(k + 3), 9, 4.5, INK);
      box(-72 + dx, y0 + 28, 70 + 40 * H(k + 9), 6, 3, 'rgba(10,18,36,.35)');
      al(b);
      box(-158, y0 + 8, 4, 30, 2, CORAL);
      al(1);
    }
    box(-166, 297, 332, 1.5, 0, 'rgba(10,18,36,.14)');
    box(-106, 312, 20, 20, 5, 'rgba(10,18,36,.4)');
    disc(0, 322, 11, CORAL);
    ring(96, 322, 10, 'rgba(10,18,36,.4)', 3);

    for (let k = 0; k < 3; k++) {
      const age = (t - tapT - k * 0.14) / 1.1;
      if (age > 0 && age < 1) {
        al(0.7 * (1 - age));
        ring(0, -215, 30 + 250 * outCubic(age), CORAL, 3 / z);
      }
      const age2 = (t - T(0.99) - k * 0.2) / 1.6;
      if (age2 > 0 && age2 < 1) {
        al(0.55 * (1 - age2));
        ring(0, -215, 20 + 640 * outCubic(age2), CORAL, 3.5 / z);
      }
    }
    al(1);
    c.restore();
  }

  if (vis(4500, -150, 1000)) {
    const MT = [
      [3740, 330],
      [3790, -80],
      [3900, -250],
      [4030, -120],
      [4260, -560],
      [4420, -330],
      [4620, -700],
      [4800, -360],
      [4940, -470],
      [5090, -200],
      [5205, -80],
      [5260, 330],
    ];
    const g = c.createLinearGradient(0, -700, 0, 330);
    g.addColorStop(0, '#3d568a');
    g.addColorStop(1, '#1a294b');
    poly(MT);
    c.fillStyle = g;
    c.fill();
    for (let k = 2; k <= 8; k += 2) {
      poly([MT[k], MT[k + 1], [MT[k + 1][0], 330], [MT[k][0] + 20, 330]]);
      c.fillStyle = 'rgba(8,14,30,.28)';
      c.fill();
      const a = MT[k],
        l = MT[k - 1],
        r = MT[k + 1],
        L = [mix(a[0], l[0], 0.24), mix(a[1], l[1], 0.24)],
        Rr = [mix(a[0], r[0], 0.24), mix(a[1], r[1], 0.24)];
      poly([
        a,
        L,
        [mix(L[0], Rr[0], 0.3), mix(L[1], Rr[1], 0.3) + 20],
        [mix(L[0], Rr[0], 0.55), mix(L[1], Rr[1], 0.55) - 8],
        [mix(L[0], Rr[0], 0.78), mix(L[1], Rr[1], 0.78) + 14],
        Rr,
      ]);
      c.fillStyle = '#e9eef7';
      c.fill();
    }
    c.save();
    poly(MT);
    c.clip();
    c.lineWidth = 3;
    for (let k = 0; k < 5; k++) {
      c.beginPath();
      for (let x = 3700; x <= 5300; x += 50) {
        const y =
          (k < 2 ? -160 - k * 60 : 160 + (k - 2) * 28) +
          12 * sin(x / 140 + k * 2);
        if (x === 3700) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.strokeStyle = 'rgba(143,163,199,.14)';
      c.stroke();
    }

    box(3700, -10, 1600, 220, 0, '#060b18');
    box(3700, 188, 1600, 22, 0, '#0c152b');
    for (let x = 3800; x <= 5220; x += 85) {
      box(x - 3, -10, 6, 198, 0, 'rgba(246,236,214,.07)');
      al(0.18 + 0.82 * max(0, sin(x * 0.011 + t * 4)) ** 6);
      disc(x, 8, 5, GOLD);
      al(1);
    }
    c.strokeStyle = 'rgba(143,163,199,.55)';
    c.lineWidth = 5;
    c.strokeRect(3690, -10, 1620, 220);
    c.restore();
    poly(MT);
    c.strokeStyle = 'rgba(143,163,199,.5)';
    c.lineWidth = 3;
    c.lineJoin = 'round';
    c.stroke();
  }

  layers(0, M);
  for (let k = 0; k < 6; k++) {
    const ph = (t / 6.5 + k / 6) % 1,
      uu = 18 - 10 * ph,
      q = cr(uu);
    if (!vis(q[0], q[1], 80)) continue;
    const tg = tanAt(uu),
      a = atan2(tg[1], tg[0]),
      s = min(1.25 / z, 3.2);
    c.save();
    c.translate(q[0] + (sin(a) * 15) / z, q[1] - (cos(a) * 15) / z);
    c.rotate(a);
    c.scale(s, s);
    al(smooth(ph * 9) * smooth((1 - ph) * 9));
    c.beginPath();
    c.moveTo(-11, 0);
    c.lineTo(-4, 0);
    c.lineTo(-1, -8);
    c.lineTo(2, 8);
    c.lineTo(5, 0);
    c.lineTo(11, 0);
    c.strokeStyle = MINT;
    c.lineWidth = 2.4;
    c.lineCap = c.lineJoin = 'round';
    c.stroke();
    disc(18, 0, 2.8, MINT);
    disc(26, 0, 2.8, GOLD);
    disc(34, 0, 2.8, CORAL);
    al(1);
    c.restore();
  }

  if (vis(1400, 200, 320)) {
    const hx = 1400,
      hy = 200,
      ht = tanAt(8),
      ha = atan2(ht[1], ht[0]);
    disc(hx + 14, hy + 20, 236, 'rgba(0,0,0,.3)');
    disc(hx, hy, 230, '#182d52');
    ring(hx, hy, 222, STEEL, 5);
    c.save();
    c.translate(hx, hy);
    c.rotate(t * 0.15);
    c.setLineDash([22, 16]);
    ring(0, 0, 186, 'rgba(246,236,214,.32)', 3);
    c.setLineDash([]);
    c.restore();
    for (let k = 0; k < 2; k++) {
      const a = ha + k * PI;
      line(
        hx + cos(a) * 96,
        hy + sin(a) * 96,
        hx + cos(a) * 222,
        hy + sin(a) * 222,
        'rgba(246,236,214,.3)',
        12,
      );
    }
    const lamps = [MINT, GOLD, CORAL];
    for (let k = 0; k < 3; k++) {
      const a = -PI / 2 + (k - 1) * 0.44,
        lx = hx + cos(a) * 150,
        ly = hy + sin(a) * 150;
      al(0.3 * flash);
      disc(lx, ly, 40, lamps[k]);
      al(0.32 + 0.68 * flash);
      box(lx - 21, ly - 21, 42, 42, 11, lamps[k]);
      al(1);
      disc(lx, ly, 6, 'rgba(10,18,36,.6)');
    }
    disc(hx, hy, 80, INK);
    ring(hx, hy, 80, 'rgba(246,236,214,.4)', 3);
    c.save();
    c.translate(hx, hy);
    c.rotate(ha + hubSpin);
    box(-72, -11, 144, 22, 11, '#2a4573');
    box(-72, -3, 144, 6, 3, 'rgba(246,236,214,.5)');
    disc(-62, 0, 6, CORAL);
    disc(62, 0, 6, CORAL);
    c.restore();
  }

  if (vis(2800, -590, 520)) {
    c.save();
    c.translate(2800, -520);
    const puffs = [
      [-250, 30, 140],
      [-110, -90, 170],
      [90, -120, 180],
      [260, 10, 150],
    ];
    for (let pass = 0; pass < 2; pass++) {
      c.fillStyle = pass ? '#e9eef7' : '#b4c2dc';
      for (let k = 0; k < 4; k++) {
        c.beginPath();
        c.arc(
          puffs[k][0],
          puffs[k][1] + (pass ? 0 : 16),
          puffs[k][2] * (1 + 0.015 * sin(t * 0.9 + k * 1.7)),
          0,
          TAU,
        );
        c.fill();
      }
      rr(-380, 20 + (pass ? 0 : 16), 760, 150, 75);
      c.fill();
    }
    const verified = R(3.32, 3.42);
    rr(-120, -62, 240, 124, 62);
    c.fillStyle = '#0c1830';
    c.fill();
    c.strokeStyle = STEEL;
    c.lineWidth = 5;
    c.stroke();
    al(sin(PI * R(3.3, 3.7)) * 0.9);
    c.strokeStyle = MINT;
    c.lineWidth = 7;
    c.stroke();
    al(1);

    const ga = R(3.14, 3.2) * (1 - R(3.5, 3.6));
    if (ga > 0.01) {
      al(ga);
      box(-84, -152, 40, 30, 6, INK);
      disc(-72, -137, 5, CORAL);
      box(-63, -141, 13, 3, 1.5, CREAM);
      box(-63, -135, 9, 3, 1.5, CREAM);
      rr(46, -152, 40, 27, 4);
      c.strokeStyle = INK;
      c.lineWidth = 4;
      c.stroke();
      box(60, -125, 12, 6, 0, INK);
      c.setLineDash([7, 6]);
      line(-36, -137, mix(-36, 38, smooth(R(3.2, 3.32))), -137, INK, 3.5);
      c.setLineDash([]);
      const s = outBack(verified);
      if (s > 0.01) {
        c.save();
        c.translate(1, -137);
        c.scale(s, s);
        disc(0, 0, 15, '#1c8f70');
        c.beginPath();
        c.moveTo(-7, 0);
        c.lineTo(-2, 6);
        c.lineTo(8, -6);
        c.strokeStyle = CREAM;
        c.lineWidth = 3.5;
        c.lineCap = c.lineJoin = 'round';
        c.stroke();
        c.restore();
      }
      al(1);
    }
    c.restore();

    c.save();
    rr(2683, -579, 234, 118, 59);
    c.clip();
    layers(10.5, 11.5);
    const sc = R(3.14, 3.42),
      sa = sin(PI * sc);
    if (sa > 0.01) {
      const bx = 2800 + 96 * sin(sc * PI * 3 - PI / 2);
      al(0.22 * sa);
      box(bx - 26, -582, 52, 124, 0, MINT);
      al(sa);
      box(bx - 1.5, -582, 3, 124, 0, MINT);
      al(1);
    }
    c.restore();
  }

  if (vis(5700, -92, 200)) {
    c.save();
    c.translate(5700, -60 - 8 * fileLift);
    c.scale(1 + 0.12 * fileLift, 1 + 0.12 * fileLift);
    al(0.3 * fileLift);
    box(-9, -61, 18, 64, 4, GOLD);
    al(1);
    box(-6, -58, 12, 58, 2, GOLD);
    for (let k = 0; k < 6; k++)
      box(-4.6, -53 + k * 9, 1.8, 4, 0.6, 'rgba(10,18,36,.55)');
    poly([
      [-0.5, -33],
      [-0.5, -25],
      [4.5, -29],
    ]);
    c.fillStyle = INK;
    c.fill();
    c.restore();
  }
  const NB = 9,
    du = 17 / z / sLen,
    lead = 5 * (1 - smooth(R(6.0, 6.1))),
    sAng = atan2(sTan[1], sTan[0]),
    riding = t >= T(5.58) && t < T(7.0);
  if (riding)
    for (let j = NB - 1; j >= 0; j--) {
      const slot = cr(S + (j + lead) * du),
        a = outCubic(R(5.6 + j * 0.008, 5.68 + j * 0.008)),
        f = R(5.72 + j * 0.022, 5.8 + j * 0.022),
        d = R(6.74 + j * 0.012, 6.86 + j * 0.012),
        sz = 11 / z;
      if (a > 0 && f < 1) {
        al(a * (1 - f));
        c.save();
        c.translate(mix(sPos[0], slot[0], a), mix(sPos[1], slot[1], a));
        c.rotate(sAng);
        rr(-sz / 2, -sz / 2, sz, sz, sz * 0.22);
        c.strokeStyle = CREAM;
        c.lineWidth = 1.6 / z;
        c.stroke();
        c.restore();
      }
      if (f > 0 && d < 1) {
        const k = outCubic(f),
          gx = (j * 3 + 1) % 10,
          gy = (j * 2) % 6,
          de = smooth(d),
          x = mix(mix(5700, slot[0], k), -135 + gx * 30, de),
          y = mix(
            mix(-136, slot[1], k) - (sin(PI * k) * 5) / z,
            -285.8 + gy * 28.333,
            de,
          ),
          s = mix(sz, 27, de) * (0.4 + 0.6 * k);
        c.save();
        c.translate(x, y);
        c.rotate(sAng * (1 - de));
        al(0.22 * (1 - de));
        box(-s * 0.85, -s * 0.85, s * 1.7, s * 1.7, s * 0.4, j ? MINT : GOLD);
        al(1 - de * de);
        box(-s / 2, -s / 2, s, s, s * 0.22, j ? MINT : GOLD);
        disc(-s * 0.18, 0, s * 0.1, INK);
        disc(s * 0.18, 0, s * 0.1, INK);
        c.restore();
      }
    }
  al(1);

  const tokA = tokIn * (1 - R(5.6, 5.72));
  if (tokA > 0.004) {
    const r = mix(16, 15 / z, smooth(R(0.86, 1.14))),
      ang = sAng * smooth(R(1.0, 1.14)) + hubSpin,
      dx = sTan[0] / sLen,
      dy = sTan[1] / sLen;
    for (let k = 0; k < 2; k++) {
      const ph = (t * 0.8 + k * 0.5) % 1;
      al(0.5 * (1 - ph) * tokA);
      ring(sPos[0], sPos[1], r * (1.4 + 2.6 * ph), CORAL, 2 / z);
    }

    const bp = outBack(R(2.78, 2.87)) * (1 - R(5.08, 5.18));
    if (bp > 0.01) {
      const bx = sPos[0] - (dx * 32) / z,
        by = sPos[1] - (dy * 32) / z - 22 / z,
        s = bp / z;
      al(0.5 * tokA);
      line(sPos[0], sPos[1], bx, by, CREAM, 1.5 / z);
      al(tokA);
      c.save();
      c.translate(bx, by);
      c.scale(s, s);
      box(-13, -9.5, 26, 19, 4, CREAM);
      disc(-6, -1, 3.6, CORAL);
      box(0, -4, 9, 2.4, 1.2, INK);
      box(0, 1, 6, 2.4, 1.2, INK);
      const tk = outBack(R(3.34, 3.42));
      if (tk > 0.01) {
        disc(12, -9, 6 * tk, '#1c8f70');
        ring(12, -9, 6 * tk, CREAM, 1.2);
      }
      c.restore();
    }
    al(0.16 * tokA);
    disc(sPos[0], sPos[1], r * 2.2, CORAL);
    al(0.24 * tokA);
    disc(sPos[0], sPos[1], r * 1.55, CORAL);
    al(tokA);
    c.save();
    c.translate(sPos[0], sPos[1]);
    c.rotate(ang);
    poly([
      [r * 1.15, 0],
      [-r * 0.75, -r * 0.95],
      [-r * 0.75, r * 0.95],
    ]);
    c.fillStyle = CORAL;
    c.fill();
    c.strokeStyle = CREAM;
    c.lineWidth = 2 / z;
    c.lineJoin = 'round';
    c.stroke();
    c.restore();
    al(1);
  }

  for (let k = 0; k < 2; k++) {
    const a1 = (t - T(7.2) - k * 0.22) / 1.3,
      a2 = (t - T(7.44) - k * 0.22) / 1.3;
    if (a1 > 0 && a1 < 1) {
      al(0.8 * (1 - a1));
      ring(0, 0, 380 + 260 * outCubic(a1), GOLD, 4 / z);
    }
    if (a2 > 0 && a2 < 1) {
      al(0.8 * (1 - a2));
      ring(5900, -90, 480 + 300 * outCubic(a2), GOLD, 4 / z);
    }
  }
  if (gold > 0.01)
    for (let k = 0; k < 6; k++) {
      const ph = (t * 0.2 + k / 6) % 1,
        a = cr(M * ph),
        b = cr(M * (1 - ph));
      al(sin(PI * ph) * gold);
      disc(a[0], a[1], 7 / z, CORAL);
      disc(b[0], b[1], 7 / z, MINT);
    }
  al(1);

  const fa = R(0, 0.05) * (1 - R(0.38, 0.44));
  if (fa > 0.004) {
    const k1 = smooth(R(0.03, 0.19)),
      k2 = smooth(R(0.27, 0.42)),
      fx = mix(mix(150, 10, k1), 190, k2),
      fy = -215 + mix(mix(190, 14, k1), 230, k2),
      hover = 1 - k1 + k2;
    al(0.2 * fa * (1 - 0.6 * hover));
    c.save();
    c.translate(fx + 10 + 26 * hover, fy + 14 + 30 * hover);
    c.rotate(-0.6);
    box(-36, -30, 72, 560, 36, '#000');
    c.restore();
    al(fa);
    c.save();
    c.translate(fx, fy);
    c.rotate(-0.6);
    c.scale(1 + 0.06 * press, 1 - 0.04 * press);
    const g = c.createLinearGradient(-36, 0, 36, 0);
    g.addColorStop(0, '#f6c9aa');
    g.addColorStop(1, '#d99576');
    rr(-36, -30, 72, 560, 36);
    c.fillStyle = g;
    c.fill();
    al(fa * 0.85);
    box(-23, -22, 46, 42, 17, '#fbe6d6');
    al(fa * 0.25);
    c.strokeStyle = '#8a4f38';
    c.lineWidth = 2.5;
    c.lineCap = 'round';
    for (let k = 0; k < 2; k++) {
      c.beginPath();
      c.arc(0, 150 + k * 14, 26, PI * 0.2, PI * 0.8);
      c.stroke();
    }
    c.restore();
    al(1);
  }

  c.restore();

  const vg = c.createRadialGradient(640, 360, 300, 640, 360, 820);
  vg.addColorStop(0, 'rgba(3,6,14,0)');
  vg.addColorStop(1, 'rgba(3,6,14,.55)');
  c.globalAlpha = 1;
  c.fillStyle = vg;
  c.fillRect(0, 0, 1280, 720);
}

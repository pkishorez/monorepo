const W = 1280;
const H = 720;
const TAU = Math.PI * 2;
const PI = Math.PI;

const clamp = (x, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
const smoother = (t) => {
  const x = clamp(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
const easeOut = (t) => {
  const x = clamp(t);
  return 1 - (1 - x) * (1 - x) * (1 - x);
};
const easeOutBack = (t, s = 1.35) => {
  const x = clamp(t) - 1;
  return 1 + (s + 1) * x * x * x + s * x * x;
};
const step = (a, b, x) => smooth((x - a) / (b - a));
const stepSmooth = (a, b, x) => smoother((x - a) / (b - a));
const sigmoid = (z) => 1 / (1 + Math.exp(-clamp(z, -24, 24)));

const fract = (x) => x - Math.floor(x);
const hash = (n) => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453123);

const BLUE_CORE = '#eefcff';
const BLUE_MID = '#5be0ff';
const BLUE_DEEP = '#1b9ae6';
const ORANGE_CORE = '#fff6e3';
const ORANGE_MID = '#ff9848';
const ORANGE_DEEP = '#eb5a24';
const ERR_COL = '#ff496c';
const BOUND_CORE = '#fff8ea';
const GOLD_ACCENT = '#ffd67a';

const OPT_THETA = -0.66;
const OPT_BIAS = 0.0;
const WILD_THETA = 0.88;
const WILD_BIAS = -0.18;

const HIDDEN_UNITS = Object.freeze(
  [0.575, 0.605, 0.568, 0.602, 0.582].map((d, k) => {
    const a = -PI / 2 + (k * TAU) / 5 + 0.14;
    return Object.freeze({
      k,
      a,
      ux: Math.cos(a),
      uy: Math.sin(a),
      d,
    });
  }),
);
const NN_GAIN = 11.0;
const NN_THRESH = 4.5;

function evalFenceField(x, y, t, breathAmp = 0.011) {
  let sum = 0;
  for (let k = 0; k < 5; k++) {
    const h = HIDDEN_UNITS[k];
    const dk = h.d + breathAmp * Math.sin(t * 1.35 + k * 1.28);
    const z = dk - (x * h.ux + y * h.uy);
    sum += sigmoid(NN_GAIN * z);
  }
  return sum - NN_THRESH;
}

function fenceRadiusAt(phi, t, breathAmp = 0.011) {
  const cx = Math.cos(phi);
  const cy = Math.sin(phi);
  let lo = 0.12;
  let hi = 1.05;
  for (let it = 0; it < 11; it++) {
    const mid = 0.5 * (lo + hi);
    if (evalFenceField(mid * cx, mid * cy, t, breathAmp) > 0) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

const TRAIN_FLIES = Object.freeze(
  Array.from({ length: 56 }, (_, idx) => {
    const cls = idx % 2;
    const sub = Math.floor(idx / 2);
    const h1 = hash(idx * 7.13 + 1.2);
    const h2 = hash(idx * 13.71 + 4.9);
    const h3 = hash(idx * 19.37 + 9.1);
    const h4 = hash(idx * 23.89 + 2.7);
    const h5 = hash(idx * 31.11 + 6.4);

    const uX = Math.cos(OPT_THETA);
    const uY = Math.sin(OPT_THETA);
    const vX = -uY;
    const vY = uX;

    let dist = 0.17 + 0.62 * Math.pow(h1, 0.88);
    let along = (h2 * 2 - 1) * 0.68;

    if (idx === 0) {
      dist = 0.48;
      along = 0.12;
    } else if (idx === 1) {
      dist = 0.45;
      along = 0.18;
    }
    const sign = cls === 1 ? 1 : -1;
    let lx = sign * dist * uX + along * vX + (cls === 1 ? 0.12 : -0.12);
    let ly = sign * dist * uY + along * vY;
    lx = clamp(lx, -1.36, 1.36);
    ly = clamp(ly, -0.78, 0.78);

    const proj = lx * uX + ly * uY + OPT_BIAS;
    if (cls === 1 && proj < 0.15) {
      lx += (0.17 - proj) * uX;
      ly += (0.17 - proj) * uY;
    } else if (cls === 0 && proj > -0.15) {
      lx += (-0.17 - proj) * uX;
      ly += (-0.17 - proj) * uY;
    }

    const golden = sub * 2.3999632297;
    let rr, ra;
    if (cls === 0) {
      rr = 0.065 + 0.35 * Math.sqrt((sub + 0.55) / 28);
      ra = golden + (h3 - 0.5) * 0.28;
    } else {
      rr = 0.7 + 0.2 * h4;
      ra = (sub / 28) * TAU + (h5 - 0.5) * 0.17;
    }
    const rx = rr * Math.cos(ra);
    const ry = rr * Math.sin(ra);

    const mx = (h3 * 2 - 1) * 1.65;
    const my = (h4 * 2 - 1) * 0.92;

    return Object.freeze({
      idx,
      cls,
      lx,
      ly,
      rx,
      ry,
      mx,
      my,
      phase: h5 * TAU,
      size: 0.85 + 0.35 * h1,
      speed: 0.7 + 0.7 * h2,
      swirlDir: cls === 1 ? 1 : -1,
    });
  }),
);

const TEST_FLIES = Object.freeze(
  [
    { x: -0.23, y: 0.19, cls: 0, sx: -1.9, sy: 0.95, delay: 0.0 },
    { x: 0.83, y: 0.33, cls: 1, sx: 1.95, sy: 0.92, delay: 0.07 },
    { x: 0.16, y: -0.26, cls: 0, sx: 1.85, sy: -0.65, delay: 0.14 },
    { x: -0.85, y: -0.28, cls: 1, sx: -1.95, sy: -0.55, delay: 0.21 },
    { x: -0.06, y: -0.03, cls: 0, sx: -1.65, sy: 1.15, delay: 0.28 },
    { x: 0.25, y: 0.84, cls: 1, sx: 1.45, sy: 1.25, delay: 0.35 },
    { x: 0.31, y: 0.15, cls: 0, sx: 1.92, sy: 0.42, delay: 0.42 },
    { x: -0.51, y: 0.73, cls: 1, sx: -1.72, sy: 1.18, delay: 0.49 },
    { x: 0.53, y: -0.69, cls: 1, sx: 1.88, sy: -1.02, delay: 0.56 },
    { x: -0.47, y: -0.21, cls: 1, sx: -1.85, sy: -0.98, delay: 0.65 },
  ].map((f, idx) =>
    Object.freeze({
      ...f,
      idx,
      phase: hash(idx * 17.3 + 5.1) * TAU,
    }),
  ),
);

const STARS = Object.freeze(
  Array.from({ length: 42 }, (_, k) =>
    Object.freeze({
      x: hash(k * 9.7 + 1.1) * W,
      y: hash(k * 15.3 + 2.3) * H,
      r: 0.9 + hash(k * 21.1 + 3.7) * 2.1,
      phase: hash(k * 5.9 + 7.1) * TAU,
      warm: k % 3 === 0,
    }),
  ),
);

const REEDS = Object.freeze(
  Array.from({ length: 24 }, (_, k) =>
    Object.freeze({
      x: (k / 23) * (W + 140) - 70 + (hash(k * 4.3) - 0.5) * 45,
      h: 95 + hash(k * 11.7 + 2.1) * 165,
      lean: (hash(k * 17.9 + 5.4) - 0.5) * 85,
      w: 2.2 + hash(k * 8.1) * 3.4,
      phase: hash(k * 6.7) * TAU,
      layer: k % 2,
    }),
  ),
);

const GD_STEPS = Object.freeze([
  { th: WILD_THETA, b: WILD_BIAS },
  { th: 0.34, b: -0.1 },
  { th: -0.14, b: -0.045 },
  { th: -0.49, b: -0.012 },
  { th: OPT_THETA, b: OPT_BIAS },
]);

function computeLinearLoss(th, b) {
  const nx = Math.cos(th);
  const ny = Math.sin(th);
  let total = 0;
  for (let k = 0; k < TRAIN_FLIES.length; k++) {
    const f = TRAIN_FLIES[k];
    const yTrue = f.cls === 1 ? 1 : -1;
    const margin = yTrue * (f.lx * nx + f.ly * ny + b);

    const z = -5.2 * margin;
    total += z > 15 ? z : Math.log(1 + Math.exp(z));
  }
  return total / TRAIN_FLIES.length;
}

const LOSS_SAMPLES = Object.freeze(
  Array.from({ length: 65 }, (_, idx) => {
    const s = -0.28 + (idx / 64) * 1.66;
    const th = lerp(WILD_THETA, OPT_THETA, s);
    const b = lerp(WILD_BIAS, OPT_BIAS, s);
    return Object.freeze({ s, loss: computeLinearLoss(th, b) });
  }),
);
const LOSS_MIN = Math.min(...LOSS_SAMPLES.map((d) => d.loss));
const LOSS_MAX = Math.max(...LOSS_SAMPLES.map((d) => d.loss));

function lossAtS(s) {
  const th = lerp(WILD_THETA, OPT_THETA, s);
  const b = lerp(WILD_BIAS, OPT_BIAS, s);
  return computeLinearLoss(th, b);
}

function wordU(words, scenes, lineIdx, needle, fallbackU) {
  if (!Array.isArray(words) || words.length === 0) return fallbackU;
  let lineStart = 0;
  let lineDur = 6;
  if (Array.isArray(scenes) && scenes.length > lineIdx) {
    for (let k = 0; k < lineIdx; k++) {
      lineStart += (scenes[k]?.frames || 360) / 60;
    }
    lineDur = Math.max(0.5, (scenes[lineIdx]?.frames || 360) / 60);
  }
  const target = needle.toLowerCase();
  for (let k = 0; k < words.length; k++) {
    const entry = words[k];
    if (!entry || entry[2] !== lineIdx) continue;
    const clean = String(entry[1] || '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    if (clean === target || clean.startsWith(target)) {
      const frac = (entry[0] - lineStart) / lineDur;
      if (Number.isFinite(frac) && frac >= 0 && frac <= 1) {
        return clamp(frac, 0.02, 0.95);
      }
    }
  }
  return fallbackU;
}

function traceRoundedRect(c, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.lineTo(x + w - rad, y);
  c.quadraticCurveTo(x + w, y, x + w, y + rad);
  c.lineTo(x + w, y + h - rad);
  c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  c.lineTo(x + rad, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - rad);
  c.lineTo(x, y + rad);
  c.quadraticCurveTo(x, y, x + rad, y);
  c.closePath();
}

function drawFirefly(c, x, y, cls, t, phase, opts = {}) {
  const {
    scale = 1,
    alpha = 1,
    wingVis = 0,
    heading = 0,
    neutralMix = 0,
    errorStrength = 0,
    checkStrength = 0,
    haloBoost = 1,
    isHero = false,
  } = opts;

  if (alpha <= 0.005 || scale <= 0.01) return;

  const pulse = 0.88 + 0.12 * Math.sin(t * 2.4 + phase);
  const coreCol =
    neutralMix > 0.65 ? '#f5f8ff' : cls === 1 ? ORANGE_CORE : BLUE_CORE;
  const midCol =
    neutralMix > 0.65 ? '#c6d6ee' : cls === 1 ? ORANGE_MID : BLUE_MID;
  const deepCol =
    neutralMix > 0.65 ? '#7590b8' : cls === 1 ? ORANGE_DEEP : BLUE_DEEP;

  c.save();
  c.translate(x, y);
  c.globalAlpha = alpha;

  const outerR = (isHero ? 36 : 22) * scale * pulse * haloBoost;
  if (isHero || haloBoost > 1.15) {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, outerR);
    g.addColorStop(0, midCol + '66');
    g.addColorStop(0.42, deepCol + '28');
    g.addColorStop(1, deepCol + '00');
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, outerR, 0, TAU);
    c.fill();
  } else {
    c.fillStyle = deepCol;
    c.globalAlpha = alpha * 0.14 * pulse;
    c.beginPath();
    c.arc(0, 0, outerR, 0, TAU);
    c.fill();

    c.fillStyle = midCol;
    c.globalAlpha = alpha * 0.28 * pulse;
    c.beginPath();
    c.arc(0, 0, outerR * 0.52, 0, TAU);
    c.fill();
    c.globalAlpha = alpha;
  }

  if (wingVis > 0.03) {
    c.save();
    c.rotate(heading);
    const flap = Math.sin(t * 24 + phase * 3.1);
    const wingLen = (isHero ? 15 : 10.5) * scale * wingVis;
    const wingSpread = 0.55 + 0.42 * flap;

    c.globalAlpha = alpha * wingVis * 0.46;
    c.fillStyle = cls === 1 ? '#ffe8c2' : '#d6f5ff';
    for (let side = -1; side <= 1; side += 2) {
      c.save();
      c.scale(1, side);
      c.rotate(-0.45 - wingSpread * 0.52);
      c.beginPath();
      c.ellipse(0, -wingLen * 0.55, wingLen * 0.34, wingLen * 0.65, 0, 0, TAU);
      c.fill();
      c.restore();
    }

    c.globalAlpha = alpha * wingVis * 0.72;
    c.fillStyle = '#0c1528';
    c.beginPath();
    c.ellipse(
      4.8 * scale * wingVis,
      0,
      4.2 * scale * wingVis,
      2.3 * scale * wingVis,
      0,
      0,
      TAU,
    );
    c.fill();
    c.restore();
  }

  const bodyR = (isHero ? 7.2 : 4.9) * scale * (0.94 + 0.08 * pulse);
  c.fillStyle = midCol;
  c.beginPath();
  c.arc(0, 0, bodyR, 0, TAU);
  c.fill();

  c.fillStyle = coreCol;
  c.beginPath();
  c.arc(0, 0, bodyR * 0.56, 0, TAU);
  c.fill();

  if (neutralMix > 0.05 && neutralMix <= 0.65) {
    c.strokeStyle = '#ffffff';
    c.globalAlpha = alpha * neutralMix * 0.8;
    c.lineWidth = 1.6 * scale;
    c.beginPath();
    c.arc(0, 0, bodyR * 1.45, 0, TAU);
    c.stroke();
  }

  if (errorStrength > 0.02) {
    const errPulse = 0.5 + 0.5 * Math.sin(t * 9.5 + phase);
    const r1 = (11 + 5.5 * errPulse) * scale;
    c.globalAlpha = alpha * errorStrength * (0.55 + 0.4 * errPulse);
    c.strokeStyle = ERR_COL;
    c.lineWidth = (2.1 + 0.9 * errPulse) * scale;
    c.beginPath();
    c.arc(0, 0, r1, 0, TAU);
    c.stroke();

    c.globalAlpha = alpha * errorStrength * 0.18;
    c.fillStyle = ERR_COL;
    c.beginPath();
    c.arc(0, 0, r1 * 0.85, 0, TAU);
    c.fill();
  }

  if (checkStrength > 0.02) {
    const ringR = (13 + 7 * easeOut(checkStrength)) * scale;
    c.globalAlpha = alpha * checkStrength * 0.85;
    c.strokeStyle = cls === 1 ? ORANGE_MID : BLUE_MID;
    c.lineWidth = 2.0 * scale;
    c.beginPath();
    c.arc(0, 0, ringR, 0, TAU);
    c.stroke();

    c.globalAlpha = alpha * smooth(checkStrength * 1.3);
    c.strokeStyle = coreCol;
    c.lineWidth = 2.2 * scale;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const ox = 11 * scale;
    const oy = -11 * scale;
    c.beginPath();
    c.moveTo(ox - 4.2 * scale, oy + 0.3 * scale);
    c.lineTo(ox - 1.2 * scale, oy + 3.4 * scale);
    c.lineTo(ox + 4.8 * scale, oy - 3.6 * scale);
    c.stroke();
  }

  c.restore();
}

function drawTrail(c, pts, col, alpha, width = 2.4) {
  if (alpha <= 0.01 || pts.length < 2) return;
  c.save();
  c.lineCap = 'round';
  for (let k = 0; k < pts.length - 1; k++) {
    const frac = 1 - k / (pts.length - 1);
    c.globalAlpha = alpha * frac * frac * 0.45;
    c.strokeStyle = col;
    c.lineWidth = width * frac;
    c.beginPath();
    c.moveTo(pts[k][0], pts[k][1]);
    c.lineTo(pts[k + 1][0], pts[k + 1][1]);
    c.stroke();
  }
  c.restore();
}

function drawLivingAxes(c, cx, cy, S, alpha, t, labelAlpha = 1) {
  if (alpha <= 0.005) return;
  const xMin = cx - 1.54 * S;
  const xMax = cx + 1.54 * S;
  const yTop = cy - 0.94 * S;
  const yBot = cy + 0.94 * S;

  c.save();

  c.globalAlpha = alpha * 0.11;
  c.strokeStyle = '#8db8e6';
  c.lineWidth = 1;
  for (let gx = -1.2; gx <= 1.21; gx += 0.4) {
    const px = cx + gx * S;
    c.beginPath();
    c.moveTo(px, yTop);
    c.lineTo(px, yBot);
    c.stroke();
  }
  for (let gy = -0.8; gy <= 0.81; gy += 0.4) {
    const py = cy - gy * S;
    c.beginPath();
    c.moveTo(xMin, py);
    c.lineTo(xMax, py);
    c.stroke();
  }

  c.globalAlpha = alpha * 0.24;
  c.fillStyle = '#a8cef5';
  for (let gx = -1.2; gx <= 1.21; gx += 0.4) {
    for (let gy = -0.8; gy <= 0.81; gy += 0.4) {
      c.beginPath();
      c.arc(cx + gx * S, cy - gy * S, 1.4, 0, TAU);
      c.fill();
    }
  }

  const axisX0 = xMin;
  const axisY0 = yBot;
  const drawProg = smooth(alpha * 1.15);

  const axGradX = c.createLinearGradient(axisX0, axisY0, xMax, axisY0);
  axGradX.addColorStop(0, 'rgba(155, 198, 240, 0.25)');
  axGradX.addColorStop(0.5, 'rgba(218, 236, 255, 0.62)');
  axGradX.addColorStop(1, 'rgba(255, 212, 148, 0.78)');

  c.globalAlpha = alpha * 0.85;
  c.strokeStyle = axGradX;
  c.lineWidth = 1.9;
  c.lineCap = 'round';
  const curXMax = lerp(axisX0, xMax, drawProg);
  c.beginPath();
  c.moveTo(axisX0, axisY0);
  c.lineTo(curXMax, axisY0);
  c.stroke();

  if (drawProg > 0.8) {
    c.beginPath();
    c.moveTo(curXMax - 8, axisY0 - 4.5);
    c.lineTo(curXMax, axisY0);
    c.lineTo(curXMax - 8, axisY0 + 4.5);
    c.stroke();
  }

  const axGradY = c.createLinearGradient(axisX0, axisY0, axisX0, yTop);
  axGradY.addColorStop(0, 'rgba(155, 198, 240, 0.25)');
  axGradY.addColorStop(0.5, 'rgba(218, 236, 255, 0.62)');
  axGradY.addColorStop(1, 'rgba(130, 224, 255, 0.82)');

  c.strokeStyle = axGradY;
  const curYTop = lerp(axisY0, yTop, drawProg);
  c.beginPath();
  c.moveTo(axisX0, axisY0);
  c.lineTo(axisX0, curYTop);
  c.stroke();

  if (drawProg > 0.8) {
    c.beginPath();
    c.moveTo(axisX0 - 4.5, curYTop + 8);
    c.lineTo(axisX0, curYTop);
    c.lineTo(axisX0 + 4.5, curYTop + 8);
    c.stroke();
  }

  if (labelAlpha > 0.02) {
    c.globalAlpha = alpha * labelAlpha * 0.82;
    c.font = '600 17px Arial';
    c.fillStyle = '#d5e6f8';
    c.textAlign = 'right';
    c.textBaseline = 'top';
    c.fillText('Brightness', xMax - 2, axisY0 + 11);

    c.textAlign = 'left';
    c.textBaseline = 'bottom';
    c.fillText('Speed', axisX0 + 12, yTop + 14);
  }

  c.restore();
}

function drawLinearBoundary(c, cx, cy, S, th, b, t, opts = {}) {
  const {
    lineAlpha = 1,
    washAlpha = 0,
    drawProgress = 1,
    strain = 0,
    scanWave = 0,
    regionLabels = 0,
  } = opts;

  if (lineAlpha <= 0.005 && washAlpha <= 0.005) return;

  const nx = Math.cos(th);
  const ny = Math.sin(th);

  const p0x = cx + -b * nx * S;
  const p0y = cy - -b * ny * S;

  const cnx = nx;
  const cny = -ny;

  const normalAngle = Math.atan2(cny, cnx);

  const clipX = cx - 1.54 * S;
  const clipY = cy - 0.94 * S;
  const clipW = 3.08 * S;
  const clipH = 1.88 * S;

  c.save();
  traceRoundedRect(c, clipX, clipY, clipW, clipH, 14);
  c.clip();

  if (washAlpha > 0.005) {
    c.save();
    c.translate(p0x, p0y);
    c.rotate(normalAngle);

    const span = 1200;
    const depth = 1100;

    const oGrad = c.createLinearGradient(0, 0, depth * 0.55, 0);
    oGrad.addColorStop(0, 'rgba(255, 142, 66, 0.27)');
    oGrad.addColorStop(0.45, 'rgba(242, 98, 38, 0.14)');
    oGrad.addColorStop(1, 'rgba(215, 76, 26, 0.04)');
    c.globalAlpha = washAlpha;
    c.fillStyle = oGrad;
    c.fillRect(0, -span, depth, span * 2);

    const bGrad = c.createLinearGradient(0, 0, -depth * 0.55, 0);
    bGrad.addColorStop(0, 'rgba(72, 210, 255, 0.25)');
    bGrad.addColorStop(0.45, 'rgba(30, 152, 232, 0.13)');
    bGrad.addColorStop(1, 'rgba(18, 108, 196, 0.04)');
    c.fillStyle = bGrad;
    c.fillRect(-depth, -span, depth, span * 2);

    for (let side = -1; side <= 1; side += 2) {
      c.strokeStyle = side > 0 ? ORANGE_MID : BLUE_MID;
      for (let band = 1; band <= 4; band++) {
        const dist = side * (band * 56 + 12 * Math.sin(t * 0.9 + band));
        c.globalAlpha = washAlpha * (0.14 - band * 0.025);
        c.lineWidth = 1.4;
        c.beginPath();
        for (let k = 0; k <= 24; k++) {
          const yy = -620 + (k / 24) * 1240;
          const wave = Math.sin(yy * 0.012 + t * 1.3 + band * 1.4) * 7.5;
          const xx = dist + wave;
          if (k === 0) c.moveTo(xx, yy);
          else c.lineTo(xx, yy);
        }
        c.stroke();
      }
    }

    if (regionLabels > 0.02) {
      c.save();
      c.rotate(-normalAngle);
      const off = 112;
      const ox = clamp(p0x + cnx * off, clipX + 68, clipX + clipW - 68);
      const oy = clamp(p0y + cny * off, clipY + 34, clipY + clipH - 34);
      const bx = clamp(p0x - cnx * off, clipX + 68, clipX + clipW - 68);
      const by = clamp(p0y - cny * off, clipY + 34, clipY + clipH - 34);

      c.globalAlpha = washAlpha * regionLabels * 0.85;
      c.font = '700 18px Arial';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#ffc58f';
      c.fillText('Orange', ox, oy);
      c.fillStyle = '#9eeaff';
      c.fillText('Blue', bx, by);
      c.restore();
    }

    c.restore();
  }

  if (lineAlpha > 0.005) {
    c.save();
    c.translate(p0x, p0y);
    c.rotate(normalAngle);

    const halfLen = 580 * easeOut(drawProgress);
    const segs = 36;
    const traceFilament = () => {
      c.beginPath();
      for (let k = 0; k <= segs; k++) {
        const frac = (k / segs) * 2 - 1;
        const yy = frac * halfLen;
        const microWave = Math.sin(frac * 5.2 + t * 2.4) * 2.1;

        const bow = strain * (1 - frac * frac) * 22 * Math.sin(t * 5.5);
        const xx = microWave + bow;
        if (k === 0) c.moveTo(xx, yy);
        else c.lineTo(xx, yy);
      }
    };

    const glowCol = strain > 0.25 ? '#ff7c70' : '#ffe3ad';

    c.globalAlpha = lineAlpha * (0.18 + 0.1 * strain);
    c.strokeStyle = glowCol;
    c.lineWidth = 16;
    c.lineCap = 'round';
    traceFilament();
    c.stroke();

    c.globalAlpha = lineAlpha * 0.52;
    c.strokeStyle = strain > 0.35 ? '#ffb09e' : '#ffe9bf';
    c.lineWidth = 5.5;
    traceFilament();
    c.stroke();

    c.globalAlpha = lineAlpha * 0.96;
    c.strokeStyle = BOUND_CORE;
    c.lineWidth = 2.4;
    traceFilament();
    c.stroke();

    if (scanWave > 0.01 && scanWave < 0.99) {
      const sy = lerp(-halfLen * 0.82, halfLen * 0.82, scanWave);
      const sg = c.createRadialGradient(0, sy, 0, 0, sy, 48);
      sg.addColorStop(0, 'rgba(255, 250, 224, 0.95)');
      sg.addColorStop(0.4, 'rgba(130, 232, 255, 0.45)');
      sg.addColorStop(1, 'rgba(130, 232, 255, 0)');
      c.globalAlpha = lineAlpha * Math.sin(scanWave * PI);
      c.fillStyle = sg;
      c.beginPath();
      c.arc(0, sy, 48, 0, TAU);
      c.fill();
    }

    c.restore();
  }

  c.restore();
}

function drawCostValley(c, x0, y0, w, h, alpha, curS, t, opts = {}) {
  if (alpha <= 0.005) return;
  const {
    gradArrowAlpha = 0,
    probeDelta = 0,
    stepTrail = [],
    settledPulse = 0,
  } = opts;

  c.save();
  c.globalAlpha = alpha;

  const mapX = (s) => x0 + ((s + 0.28) / 1.66) * w;
  const mapY = (loss) => {
    const norm = clamp(
      (loss - LOSS_MIN) / Math.max(0.001, LOSS_MAX - LOSS_MIN),
      0,
      1.05,
    );
    return y0 + h - 28 - norm * (h - 68);
  };

  const valleyGrad = c.createLinearGradient(x0, y0, x0, y0 + h);
  valleyGrad.addColorStop(0, 'rgba(255, 92, 118, 0.18)');
  valleyGrad.addColorStop(0.55, 'rgba(255, 160, 88, 0.08)');
  valleyGrad.addColorStop(1, 'rgba(42, 185, 240, 0.0)');

  c.beginPath();
  for (let k = 0; k < LOSS_SAMPLES.length; k++) {
    const pt = LOSS_SAMPLES[k];
    const px = mapX(pt.s);
    const py = mapY(pt.loss);
    if (k === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.lineTo(x0 + w, y0 + h);
  c.lineTo(x0, y0 + h);
  c.closePath();
  c.fillStyle = valleyGrad;
  c.fill();

  c.strokeStyle = 'rgba(180, 212, 245, 0.12)';
  c.lineWidth = 1;
  for (let k = 4; k < LOSS_SAMPLES.length - 3; k += 4) {
    const pt = LOSS_SAMPLES[k];
    const px = mapX(pt.s);
    const py = mapY(pt.loss);
    c.beginPath();
    c.moveTo(px, py + 4);
    c.lineTo(px, y0 + h - 14);
    c.stroke();
  }

  c.strokeStyle = 'rgba(165, 200, 236, 0.28)';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(x0, y0 + h - 14);
  c.lineTo(x0 + w, y0 + h - 14);
  c.stroke();

  const curveGrad = c.createLinearGradient(x0, y0, x0 + w, y0 + h);
  curveGrad.addColorStop(0, '#ff6884');
  curveGrad.addColorStop(0.52, '#ffae66');
  curveGrad.addColorStop(0.82, '#7ce6ff');
  curveGrad.addColorStop(1, '#a9c8ff');

  c.strokeStyle = curveGrad;
  c.lineWidth = 8;
  c.globalAlpha = alpha * 0.2;
  c.lineCap = 'round';
  c.beginPath();
  for (let k = 0; k < LOSS_SAMPLES.length; k++) {
    const px = mapX(LOSS_SAMPLES[k].s);
    const py = mapY(LOSS_SAMPLES[k].loss);
    if (k === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.stroke();

  c.globalAlpha = alpha * 0.92;
  c.lineWidth = 2.8;
  c.stroke();

  for (let k = 0; k < stepTrail.length - 1; k++) {
    const sA = stepTrail[k];
    const sB = stepTrail[k + 1];
    const ax = mapX(sA);
    const ay = mapY(lossAtS(sA));
    const bx = mapX(sB);
    const by = mapY(lossAtS(sB));
    const mx = 0.5 * (ax + bx);
    const my = Math.min(ay, by) - 18;

    c.globalAlpha = alpha * 0.45;
    c.strokeStyle = GOLD_ACCENT;
    c.lineWidth = 1.7;
    c.setLineDash([4, 4]);
    c.beginPath();
    c.moveTo(ax, ay);
    c.quadraticCurveTo(mx, my, bx, by);
    c.stroke();
    c.setLineDash([]);

    c.globalAlpha = alpha * 0.55;
    c.fillStyle = GOLD_ACCENT;
    c.beginPath();
    c.arc(ax, ay, 3.6, 0, TAU);
    c.fill();
  }

  const activeS = curS + probeDelta;
  const curLoss = lossAtS(activeS);
  const orbX = mapX(activeS);
  const orbY = mapY(curLoss);

  const ds = 0.025;
  const slopeLoss = (lossAtS(activeS + ds) - lossAtS(activeS - ds)) / (2 * ds);
  const dxPx = (w / 1.66) * ds * 2;
  const dyPx = mapY(lossAtS(activeS + ds)) - mapY(lossAtS(activeS - ds));
  const tangLen = Math.hypot(dxPx, dyPx) || 1;
  const tx = dxPx / tangLen;
  const ty = dyPx / tangLen;

  if (gradArrowAlpha > 0.02) {
    const slopeMag = clamp(Math.abs(slopeLoss) * 0.55, 0.06, 1.0);

    c.globalAlpha = alpha * gradArrowAlpha * 0.48;
    c.strokeStyle = '#d7ecff';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(orbX - tx * 54, orbY - ty * 54);
    c.lineTo(orbX + tx * 54, orbY + ty * 54);
    c.stroke();

    const dir = slopeLoss <= 0 ? 1 : -1;
    const arrowLen = (34 + 62 * slopeMag) * easeOut(gradArrowAlpha);
    const ex = orbX + dir * tx * arrowLen;
    const ey = orbY + dir * ty * arrowLen;

    c.globalAlpha = alpha * gradArrowAlpha * 0.94;
    c.strokeStyle = GOLD_ACCENT;
    c.lineWidth = 3.2;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(orbX, orbY);
    c.lineTo(ex, ey);
    c.stroke();

    const ang = Math.atan2(ey - orbY, ex - orbX);
    c.beginPath();
    c.moveTo(ex - 11 * Math.cos(ang - 0.45), ey - 11 * Math.sin(ang - 0.45));
    c.lineTo(ex, ey);
    c.lineTo(ex - 11 * Math.cos(ang + 0.45), ey - 11 * Math.sin(ang + 0.45));
    c.stroke();

    if (slopeMag > 0.14) {
      c.font = '600 15px Arial';
      c.fillStyle = GOLD_ACCENT;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText('Gradient', ex + 10, ey - 10);
    }
  }

  if (settledPulse > 0.02) {
    const rr = 14 + 34 * settledPulse;
    c.globalAlpha = alpha * (1 - settledPulse) * 0.7;
    c.strokeStyle = BLUE_MID;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(orbX, orbY, rr, 0, TAU);
    c.stroke();
  }

  const errRatio = clamp(
    (curLoss - LOSS_MIN) / Math.max(0.001, LOSS_MAX - LOSS_MIN),
  );
  const orbGlowCol =
    errRatio > 0.45 ? ERR_COL : errRatio > 0.18 ? ORANGE_MID : BLUE_MID;

  const og = c.createRadialGradient(orbX, orbY, 0, orbX, orbY, 32);
  og.addColorStop(0, orbGlowCol + 'aa');
  og.addColorStop(0.45, orbGlowCol + '38');
  og.addColorStop(1, orbGlowCol + '00');
  c.globalAlpha = alpha;
  c.fillStyle = og;
  c.beginPath();
  c.arc(orbX, orbY, 32, 0, TAU);
  c.fill();

  c.fillStyle = orbGlowCol;
  c.beginPath();
  c.arc(orbX, orbY, 9.5, 0, TAU);
  c.fill();

  c.fillStyle = '#fffaf2';
  c.beginPath();
  c.arc(orbX, orbY, 4.6, 0, TAU);
  c.fill();

  c.globalAlpha = alpha * 0.8;
  c.font = '600 17px Arial';
  c.fillStyle = '#d5e6f8';
  c.textAlign = 'center';
  c.textBaseline = 'top';
  c.fillText('Cost', x0 + w * 0.5, y0 + h - 4);

  c.restore();
}

function drawBiomorphicFence(c, cx, cy, S, t, opts = {}) {
  const {
    unitsAppear = 0,
    fenceWeld = 0,
    fieldAlpha = 0,
    raysFade = 0,
    rippleBoost = 0,
  } = opts;

  if (unitsAppear <= 0.005 && fenceWeld <= 0.005) return;

  const clipX = cx - 1.54 * S;
  const clipY = cy - 0.94 * S;
  const clipW = 3.08 * S;
  const clipH = 1.88 * S;

  const N = 96;
  const contour = Array.from({ length: N });
  const breath = 0.011 + 0.005 * rippleBoost;
  for (let k = 0; k < N; k++) {
    const phi = (k / N) * TAU;
    const r = fenceRadiusAt(phi, t, breath);
    contour[k] = [
      cx + r * Math.cos(phi) * S,
      cy - r * Math.sin(phi) * S,
      r,
      phi,
    ];
  }

  const traceContour = (scaleFactor = 1, waveAmp = 0) => {
    c.beginPath();
    for (let k = 0; k < N; k++) {
      const [, , r, phi] = contour[k];
      const rr =
        r * scaleFactor +
        (waveAmp > 0
          ? waveAmp * Math.sin(phi * 5 + t * 1.9 + scaleFactor * 6)
          : 0);
      const px = cx + rr * Math.cos(phi) * S;
      const py = cy - rr * Math.sin(phi) * S;
      if (k === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
  };

  c.save();
  traceRoundedRect(c, clipX, clipY, clipW, clipH, 14);
  c.clip();

  if (fieldAlpha > 0.005) {
    const outerG = c.createRadialGradient(cx, cy, 0.48 * S, cx, cy, 1.55 * S);
    outerG.addColorStop(0, 'rgba(255, 142, 68, 0.25)');
    outerG.addColorStop(0.55, 'rgba(236, 98, 38, 0.14)');
    outerG.addColorStop(1, 'rgba(180, 62, 22, 0.04)');
    c.globalAlpha = fieldAlpha;
    c.fillStyle = outerG;
    c.fillRect(clipX, clipY, clipW, clipH);

    c.strokeStyle = ORANGE_MID;
    for (let band = 1; band <= 3; band++) {
      const sc = 1 + band * 0.15 + 0.015 * Math.sin(t * 1.1 + band * 1.3);
      c.globalAlpha = fieldAlpha * (0.15 - band * 0.032);
      c.lineWidth = 1.4;
      traceContour(sc, 0.008);
      c.stroke();
    }

    c.save();
    traceContour(1, 0);
    c.clip();

    c.globalAlpha = fieldAlpha * 0.82;
    c.fillStyle = '#09182e';
    c.fillRect(clipX, clipY, clipW, clipH);

    const innerG = c.createRadialGradient(cx, cy, 0, cx, cy, 0.65 * S);
    innerG.addColorStop(0, 'rgba(84, 220, 255, 0.24)');
    innerG.addColorStop(0.75, 'rgba(38, 168, 240, 0.28)');
    innerG.addColorStop(1, 'rgba(122, 232, 255, 0.36)');
    c.globalAlpha = fieldAlpha;
    c.fillStyle = innerG;
    c.fillRect(clipX, clipY, clipW, clipH);

    c.strokeStyle = BLUE_MID;
    for (let band = 1; band <= 3; band++) {
      const sc = 1 - band * 0.18 + 0.014 * Math.sin(t * 1.3 - band);
      c.globalAlpha = fieldAlpha * (0.17 - band * 0.035);
      c.lineWidth = 1.3;
      traceContour(sc, 0.006);
      c.stroke();
    }
    c.restore();
  }

  const rayVis = clamp(1 - raysFade);
  if (unitsAppear > 0.01 && rayVis > 0.01) {
    for (let k = 0; k < 5; k++) {
      const h = HIDDEN_UNITS[k];
      const uAppear = step(k * 0.14, k * 0.14 + 0.36, unitsAppear);
      if (uAppear <= 0.01) continue;

      const dk = h.d + 0.011 * Math.sin(t * 1.35 + k * 1.28);

      const slideD = lerp(1.18, dk, easeOutBack(uAppear, 0.9));
      const p0x = cx + slideD * h.ux * S;
      const p0y = cy - slideD * h.uy * S;

      const tx = -h.uy;
      const ty = -h.ux;
      const edgeHalf = lerp(420, 145, fenceWeld) * uAppear;

      const wedgeAlpha = uAppear * rayVis * (1 - fenceWeld * 0.85) * 0.16;
      if (wedgeAlpha > 0.005) {
        c.save();
        c.translate(p0x, p0y);
        c.rotate(Math.atan2(-h.uy, h.ux));
        const wg = c.createLinearGradient(0, 0, 120, 0);
        wg.addColorStop(0, 'rgba(255, 162, 82, 0.45)');
        wg.addColorStop(1, 'rgba(255, 162, 82, 0)');
        c.globalAlpha = wedgeAlpha;
        c.fillStyle = wg;
        c.fillRect(0, -edgeHalf, 120, edgeHalf * 2);
        c.restore();
      }

      c.globalAlpha = uAppear * rayVis * (0.85 - 0.35 * fenceWeld);
      c.strokeStyle = '#ffdf9e';
      c.lineWidth = 2.4;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(p0x - tx * edgeHalf, p0y - ty * edgeHalf);
      c.lineTo(p0x + tx * edgeHalf, p0y + ty * edgeHalf);
      c.stroke();

      const nodeR = slideD + 0.14;
      const nx = cx + nodeR * h.ux * S;
      const ny = cy - nodeR * h.uy * S;
      const nodeAlpha = uAppear * rayVis * (1 - fenceWeld * 0.65);

      if (nodeAlpha > 0.02) {
        c.globalAlpha = nodeAlpha * 0.5;
        c.strokeStyle = GOLD_ACCENT;
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(nx, ny);
        c.lineTo(p0x, p0y);
        c.stroke();

        c.globalAlpha = nodeAlpha * 0.92;
        c.fillStyle = '#11223e';
        c.beginPath();
        c.arc(nx, ny, 16, 0, TAU);
        c.fill();
        c.strokeStyle = GOLD_ACCENT;
        c.lineWidth = 2;
        c.stroke();

        c.strokeStyle = '#fff5dc';
        c.lineWidth = 1.9;
        c.beginPath();
        for (let m = -5; m <= 5; m++) {
          const sx = nx + m * 1.7;
          const sy = ny - (sigmoid(m * 0.85) - 0.5) * 14;
          if (m === -5) c.moveTo(sx, sy);
          else c.lineTo(sx, sy);
        }
        c.stroke();
      }
    }
  }

  if (fenceWeld > 0.01) {
    const weldEase = easeOut(fenceWeld);

    c.globalAlpha = weldEase * 0.24;
    c.strokeStyle = '#ffe2a6';
    c.lineWidth = 18;
    traceContour(1, 0);
    c.stroke();

    c.globalAlpha = weldEase * 0.58;
    c.strokeStyle = '#d7f4ff';
    c.lineWidth = 6.2;
    traceContour(1, 0);
    c.stroke();

    c.globalAlpha = weldEase * 0.96;
    c.strokeStyle = BOUND_CORE;
    c.lineWidth = 2.6;
    traceContour(1, 0);
    c.stroke();

    const weldFlare = Math.sin(clamp(fenceWeld) * PI);
    if (weldFlare > 0.03) {
      for (let k = 0; k < 5; k++) {
        const midAng = HIDDEN_UNITS[k].a + PI / 5;
        const vr = fenceRadiusAt(midAng, t, breath);
        const vx = cx + vr * Math.cos(midAng) * S;
        const vy = cy - vr * Math.sin(midAng) * S;
        const sg = c.createRadialGradient(vx, vy, 0, vx, vy, 26 * weldFlare);
        sg.addColorStop(0, 'rgba(255, 248, 224, 0.95)');
        sg.addColorStop(0.45, 'rgba(255, 206, 114, 0.45)');
        sg.addColorStop(1, 'rgba(255, 206, 114, 0)');
        c.globalAlpha = weldFlare;
        c.fillStyle = sg;
        c.beginPath();
        c.arc(vx, vy, 26 * weldFlare, 0, TAU);
        c.fill();
      }
    }
  }

  c.restore();
}

export default function draw(c, state) {
  const { t = 0, p = 0, scenes = [], words = [] } = state || {};

  const w0Bright = wordU(words, scenes, 0, 'bright', 0.3);
  const w0Fast = wordU(words, scenes, 0, 'fast', 0.52);
  const w0Map = wordU(words, scenes, 0, 'lands', 0.72);

  const w1Color = wordU(words, scenes, 1, 'predict', 0.12);
  const w1Line = wordU(words, scenes, 1, 'line', 0.52);
  const w1Orange = wordU(words, scenes, 1, 'right', 0.72);

  const w2Mistakes = wordU(words, scenes, 2, 'mistakes', 0.08);
  const w2Loss = wordU(words, scenes, 2, 'loss', 0.34);
  const w2Turn = wordU(words, scenes, 2, 'way', 0.72);

  const w3Grad = wordU(words, scenes, 3, 'gradient', 0.05);
  const w3Down = wordU(words, scenes, 3, 'downhill', 0.44);
  const w3Measure = wordU(words, scenes, 3, 'measure', 0.66);
  const w3Turn = wordU(words, scenes, 3, 'turn', 0.8);

  const w4Ring = wordU(words, scenes, 4, 'ring', 0.14);
  const w4Angle = wordU(words, scenes, 4, 'angle', 0.36);
  const w4Never = wordU(words, scenes, 4, 'never', 0.68);

  const w5Hidden = wordU(words, scenes, 5, 'hidden', 0.05);
  const w5Combine = wordU(words, scenes, 5, 'combine', 0.34);
  const w5Join = wordU(words, scenes, 5, 'join', 0.56);
  const w5Centre = wordU(words, scenes, 5, 'centre', 0.8);

  const w6Fresh = wordU(words, scenes, 6, 'fresh', 0.06);
  const w6Never = wordU(words, scenes, 6, 'never', 0.32);
  const w6Predict = wordU(words, scenes, 6, 'predict', 0.6);

  const mapMorph = stepSmooth(w0Map - 0.05, 1.02, p);
  const meadowVis = 1 - stepSmooth(w0Map - 0.08, w0Map + 0.28, p);
  const axesAlpha = stepSmooth(w0Map - 0.02, w0Map + 0.26, p);

  const colorShimmer =
    step(1 + w1Color, 1 + w1Color + 0.12, p) *
    (1 - step(1 + w1Color + 0.22, 1 + w1Color + 0.38, p));
  const lineDrawProg = step(1 + w1Line - 0.08, 1 + w1Line + 0.18, p);
  const linWashIn = stepSmooth(1 + w1Orange - 0.06, 1 + w1Orange + 0.24, p);

  const errReveal = step(2 + w2Mistakes - 0.04, 2 + w2Mistakes + 0.16, p);
  const valleyIn = stepSmooth(2 + w2Loss - 0.04, 2 + w2Loss + 0.28, p);
  const valleyOut = stepSmooth(3.92, 4.18, p);
  const valleyAlpha = valleyIn * (1 - valleyOut);

  const probeWindow =
    step(2 + w2Turn, 2 + w2Turn + 0.08, p) * (1 - step(2.94, 3.04, p));
  const probeDelta =
    probeWindow * (-0.14 * Math.sin(clamp((p - (2 + w2Turn)) / 0.24) * TAU));

  const gd1 = stepSmooth(3 + w3Down - 0.06, 3 + w3Down + 0.14, p);
  const gd2 = stepSmooth(3 + w3Measure - 0.02, 3 + w3Measure + 0.12, p);
  const gd3 = stepSmooth(3 + w3Turn - 0.04, 3 + w3Turn + 0.11, p);
  const gd4 = stepSmooth(3 + w3Turn + 0.08, 3.96, p);

  let gdS = 0;
  let linTheta = WILD_THETA;
  let linBias = WILD_BIAS;
  const gdPairs = [
    [gd1, 0, 1, 0.35],
    [gd2, 1, 2, 0.66],
    [gd3, 2, 3, 0.89],
    [gd4, 3, 4, 1.0],
  ];
  let prevS = 0;
  for (let k = 0; k < gdPairs.length; k++) {
    const [wgt, iA, iB, targetS] = gdPairs[k];
    if (wgt > 0) {
      linTheta = lerp(GD_STEPS[iA].th, GD_STEPS[iB].th, wgt);
      linBias = lerp(GD_STEPS[iA].b, GD_STEPS[iB].b, wgt);
      gdS = lerp(prevS, targetS, wgt);
    }
    prevS = targetS;
  }

  const wildSpring =
    step(1 + w1Line, 1 + w1Line + 0.28, p) *
    (1 - step(1 + w1Line + 0.15, 1.98, p));
  linTheta += Math.sin(t * 9.5) * 0.045 * wildSpring * (1 - gd1);

  linTheta += probeDelta * (OPT_THETA - WILD_THETA);
  linBias += probeDelta * (OPT_BIAS - WILD_BIAS);

  const ringMorph = stepSmooth(4 + w4Ring - 0.08, 4 + w4Ring + 0.3, p);
  const sweepProgress = stepSmooth(4 + w4Angle - 0.06, 4 + w4Never + 0.18, p);
  const sweepAngle =
    OPT_THETA + 3.45 * sweepProgress + 0.42 * Math.sin(sweepProgress * PI * 3);
  const sweepBias = OPT_BIAS + 0.24 * Math.sin(sweepProgress * PI * 4);

  const useSweep = stepSmooth(4 + w4Angle - 0.08, 4 + w4Angle + 0.04, p);
  const activeTheta = lerp(linTheta, sweepAngle, useSweep);
  const activeBias = lerp(linBias, sweepBias, useSweep);

  const lineStrain =
    stepSmooth(4 + w4Never - 0.06, 4 + w4Never + 0.16, p) *
    (1 - stepSmooth(5.02, 5.22, p));

  const linearFadeOut = stepSmooth(5 + w5Hidden, 5 + w5Hidden + 0.28, p);
  const unitsAppear = stepSmooth(5 + w5Hidden + 0.02, 5 + w5Combine + 0.22, p);
  const fenceWeld = stepSmooth(5 + w5Join - 0.08, 5 + w5Join + 0.28, p);
  const fenceFieldAlpha = stepSmooth(5 + w5Join - 0.04, 5 + w5Join + 0.3, p);
  const raysFade = stepSmooth(5 + w5Centre - 0.05, 6.14, p);

  const trainDim = stepSmooth(6 + w6Fresh - 0.02, 6 + w6Fresh + 0.28, p);
  const testRelease = stepSmooth(6 + w6Fresh, 6 + w6Never + 0.32, p);
  const testRevealBase = 6 + w6Predict - 0.06;

  const chartCx = lerp(640, 408, valleyAlpha);
  const chartCy = lerp(364, 368, valleyAlpha);
  const chartS = lerp(246, 186, valleyAlpha);

  const hero0Mx = 520 + 62 * Math.sin(t * 0.72);
  const hero0My = 345 + 34 * Math.cos(t * 0.94);
  const hero1Mx = 760 + 55 * Math.cos(t * 0.68);
  const hero1My =
    390 -
    95 * stepSmooth(w0Fast - 0.06, w0Fast + 0.22, p) +
    22 * Math.sin(t * 1.1);

  const trackHero1 = stepSmooth(w0Fast - 0.14, w0Fast + 0.08, p);
  const macroFocusX = lerp(hero0Mx, hero1Mx, trackHero1);
  const macroFocusY = lerp(hero0My, hero1My, trackHero1);

  let camZoom = lerp(2.25, 1.0, mapMorph);
  let camFx = lerp(macroFocusX, 640, mapMorph);
  let camFy = lerp(macroFocusY, 360, mapMorph);

  const s1Push = stepSmooth(1.05, 1.55, p) * (1 - stepSmooth(1.92, 2.28, p));
  camZoom += 0.065 * s1Push;

  const s3Lean =
    stepSmooth(3 + w3Grad, 3 + w3Grad + 0.22, p) *
    (1 - stepSmooth(3 + w3Measure, 3.92, p));
  camZoom += 0.06 * s3Lean;
  camFx += 58 * s3Lean;

  const s4StrainZoom =
    stepSmooth(4 + w4Never - 0.08, 4.92, p) * (1 - stepSmooth(4.96, 5.26, p));
  camZoom += 0.1 * s4StrainZoom;

  const s5Wide =
    stepSmooth(5.02, 5.25, p) *
    (1 - stepSmooth(5 + w5Join + 0.12, 5 + w5Centre + 0.08, p));
  const s5Macro =
    stepSmooth(5 + w5Centre - 0.08, 5.96, p) * (1 - stepSmooth(6.0, 6.26, p));
  camZoom += -0.055 * s5Wide + 0.24 * s5Macro;
  camFx += 72 * s5Macro;
  camFy += -28 * s5Macro;

  const s6EndPull = stepSmooth(6.72, 7.0, p);
  camZoom += -0.075 * s6EndPull;

  camFx += Math.sin(t * 0.43) * 5.5;
  camFy += Math.cos(t * 0.37) * 4.0;

  const bgGrad = c.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#050b18');
  bgGrad.addColorStop(0.55, '#09152b');
  bgGrad.addColorStop(1, '#071120');
  c.fillStyle = bgGrad;
  c.fillRect(0, 0, W, H);

  const warmAuraX = 860 + Math.sin(t * 0.25) * 90;
  const warmAura = c.createRadialGradient(
    warmAuraX,
    290,
    10,
    warmAuraX,
    290,
    520,
  );
  warmAura.addColorStop(0, 'rgba(220, 102, 42, 0.085)');
  warmAura.addColorStop(0.55, 'rgba(65, 38, 66, 0.045)');
  warmAura.addColorStop(1, 'rgba(6, 12, 26, 0)');
  c.fillStyle = warmAura;
  c.fillRect(0, 0, W, H);

  const coolAuraX = 360 + Math.cos(t * 0.22) * 80;
  const coolAura = c.createRadialGradient(
    coolAuraX,
    420,
    10,
    coolAuraX,
    420,
    500,
  );
  coolAura.addColorStop(0, 'rgba(34, 148, 214, 0.095)');
  coolAura.addColorStop(0.55, 'rgba(18, 68, 122, 0.04)');
  coolAura.addColorStop(1, 'rgba(6, 12, 26, 0)');
  c.fillStyle = coolAura;
  c.fillRect(0, 0, W, H);

  for (let k = 0; k < STARS.length; k++) {
    const st = STARS[k];
    const tw = 0.22 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.4 + st.phase));
    const sx = (st.x - (camFx - 640) * 0.12 + W) % W;
    const sy = (st.y - (camFy - 360) * 0.12 + H) % H;
    c.globalAlpha = tw * 0.55;
    c.fillStyle = st.warm ? '#ffe1b2' : '#bde8ff';
    c.beginPath();
    c.arc(sx, sy, st.r, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;

  c.save();
  c.translate(W * 0.5, H * 0.5);
  c.scale(camZoom, camZoom);
  c.translate(-camFx, -camFy);

  if (meadowVis > 0.01) {
    c.save();
    const dropY = (1 - meadowVis) * 210;
    c.translate(0, dropY);
    for (let k = 0; k < REEDS.length; k++) {
      const rd = REEDS[k];
      const sway = Math.sin(t * 1.15 + rd.phase) * 14;
      const baseY = H + 25;
      const tipX = rd.x + rd.lean + sway;
      const tipY = baseY - rd.h;
      const ctrlX = rd.x + rd.lean * 0.35 + sway * 0.45;
      const ctrlY = baseY - rd.h * 0.55;

      c.globalAlpha = meadowVis * (rd.layer ? 0.52 : 0.32);
      c.strokeStyle = rd.layer ? '#0b1c2d' : '#10263b';
      c.lineWidth = rd.w;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(rd.x, baseY);
      c.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
      c.stroke();
    }
    c.restore();
  }

  drawLivingAxes(
    c,
    chartCx,
    chartCy,
    chartS,
    axesAlpha,
    t,
    1 - 0.25 * valleyAlpha,
  );

  const linAlpha = lineDrawProg * (1 - linearFadeOut);
  const linWashAlpha = linWashIn * (1 - linearFadeOut);
  if (linAlpha > 0.005 || linWashAlpha > 0.005) {
    const scanWave = clamp((p - (3 + w3Measure - 0.02)) / 0.14);
    const regionLabelVis =
      step(1 + w1Orange, 1 + w1Orange + 0.18, p) *
      (1 - step(2 + w2Loss, 2 + w2Loss + 0.2, p));

    drawLinearBoundary(
      c,
      chartCx,
      chartCy,
      chartS,
      activeTheta,
      activeBias,
      t,
      {
        lineAlpha: linAlpha,
        washAlpha: linWashAlpha,
        drawProgress: lineDrawProg,
        strain: lineStrain,
        scanWave:
          p > 3 + w3Measure - 0.02 && p < 3 + w3Measure + 0.15 ? scanWave : 0,
        regionLabels: regionLabelVis,
      },
    );

    const pivotVis =
      stepSmooth(3 + w3Grad, 3 + w3Grad + 0.16, p) *
      (1 - stepSmooth(3.85, 4.02, p));
    if (pivotVis > 0.01) {
      const p0x = chartCx + -activeBias * Math.cos(activeTheta) * chartS;
      const p0y = chartCy - -activeBias * Math.sin(activeTheta) * chartS;
      c.save();
      c.translate(p0x, p0y);
      c.globalAlpha = pivotVis * 0.55;
      c.strokeStyle = GOLD_ACCENT;
      c.lineWidth = 1.6;
      c.setLineDash([4, 5]);
      c.beginPath();
      c.arc(0, 0, 26, 0, TAU);
      c.stroke();
      c.setLineDash([]);

      const nx = Math.cos(activeTheta);
      const ny = -Math.sin(activeTheta);
      c.globalAlpha = pivotVis * 0.85;
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(nx * 32, ny * 32);
      c.stroke();
      c.fillStyle = GOLD_ACCENT;
      c.beginPath();
      c.arc(nx * 32, ny * 32, 3.6, 0, TAU);
      c.fill();
      c.restore();
    }
  }

  drawBiomorphicFence(c, chartCx, chartCy, chartS, t, {
    unitsAppear,
    fenceWeld,
    fieldAlpha: fenceFieldAlpha,
    raysFade,
    rippleBoost: testRelease,
  });

  const evalTrainPos = (f, evalP, evalT) => {
    const eMap = stepSmooth(w0Map - 0.05, 1.02, evalP);
    const eRing = stepSmooth(4 + w4Ring - 0.08, 4 + w4Ring + 0.3, evalP);

    let mPx, mPy;
    if (f.idx === 0) {
      mPx = 520 + 62 * Math.sin(evalT * 0.72);
      mPy = 345 + 34 * Math.cos(evalT * 0.94);
    } else if (f.idx === 1) {
      mPx = 760 + 55 * Math.cos(evalT * 0.68);
      mPy =
        390 -
        95 * stepSmooth(w0Fast - 0.06, w0Fast + 0.22, evalP) +
        22 * Math.sin(evalT * 1.1);
    } else {
      mPx = 640 + f.mx * 350 + Math.sin(evalT * f.speed + f.phase) * 34;
      mPy = 360 + f.my * 255 + Math.cos(evalT * f.speed * 0.85 + f.phase) * 26;
    }

    let wx, wy;
    if (eRing <= 0.001) {
      wx = f.lx;
      wy = f.ly;
    } else if (eRing >= 0.999) {
      wx = f.rx;
      wy = f.ry;
    } else {
      const curl = Math.sin(eRing * PI) * 0.32 * f.swirlDir;
      const dx = f.rx - f.lx;
      const dy = f.ry - f.ly;
      wx = lerp(f.lx, f.rx, eRing) - dy * curl;
      wy = lerp(f.ly, f.ry, eRing) + dx * curl;
    }

    const breathX = Math.sin(evalT * 1.15 + f.phase) * 0.011;
    const breathY = Math.cos(evalT * 1.05 + f.phase * 1.3) * 0.011;
    const cPx = chartCx + (wx + breathX) * chartS;
    const cPy = chartCy - (wy + breathY) * chartS;

    const arcLift = Math.sin(eMap * PI) * 48 * (f.cls === 1 ? -1 : 1);
    const px = lerp(mPx, cPx, eMap);
    const py = lerp(mPy, cPy, eMap) + arcLift;

    return { px, py, wx: wx + breathX, wy: wy + breathY };
  };

  const brightVis =
    stepSmooth(w0Bright - 0.05, w0Bright + 0.08, p) *
    (1 - stepSmooth(w0Map - 0.04, w0Map + 0.12, p));
  if (brightVis > 0.01) {
    const h0 = evalTrainPos(TRAIN_FLIES[0], p, t);
    c.save();
    c.translate(h0.px, h0.py);
    const pulseR = 26 + 10 * Math.sin(t * 3.8);

    c.globalAlpha = brightVis * 0.72;
    c.strokeStyle = '#ffcf7d';
    c.lineWidth = 1.6;
    c.setLineDash([6, 5]);
    c.beginPath();
    c.arc(0, 0, pulseR, 0, TAU);
    c.stroke();
    c.setLineDash([]);

    for (let r = 0; r < 8; r++) {
      const ang = (r / 8) * TAU + t * 0.45;
      c.globalAlpha = brightVis * 0.55;
      c.beginPath();
      c.moveTo(Math.cos(ang) * (pulseR + 4), Math.sin(ang) * (pulseR + 4));
      c.lineTo(Math.cos(ang) * (pulseR + 12), Math.sin(ang) * (pulseR + 12));
      c.stroke();
    }

    c.globalAlpha = brightVis * 0.85;
    c.strokeStyle = 'rgba(255, 214, 138, 0.45)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-26, 36);
    c.lineTo(36, 36);
    c.stroke();
    c.strokeStyle = ORANGE_MID;
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(-26, 36);
    c.lineTo(-26 + 52 * easeOut(brightVis), 36);
    c.stroke();

    c.font = '600 11px Arial';
    c.fillStyle = '#ffe5b8';
    c.textAlign = 'center';
    c.textBaseline = 'top';
    c.fillText('Brightness', 5, 42);
    c.restore();
  }

  const fastVis =
    stepSmooth(w0Fast - 0.05, w0Fast + 0.08, p) *
    (1 - stepSmooth(w0Map - 0.02, w0Map + 0.14, p));
  if (fastVis > 0.01) {
    const h1 = evalTrainPos(TRAIN_FLIES[1], p, t);

    c.save();
    for (let k = 1; k <= 4; k++) {
      const prev = evalTrainPos(
        TRAIN_FLIES[1],
        Math.max(0, p - k * 0.018),
        t - k * 0.1,
      );
      c.globalAlpha = fastVis * (0.45 - k * 0.09);
      c.strokeStyle = BLUE_MID;
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(prev.px, prev.py, 7 + k * 2.5, 0, TAU);
      c.stroke();
    }

    c.globalAlpha = fastVis * 0.85;
    c.strokeStyle = BLUE_MID;
    c.lineWidth = 2.2;
    c.lineCap = 'round';
    const ax = h1.px + 28;
    const ayBot = h1.py + 18;
    const ayTop = h1.py - 26 * easeOut(fastVis);
    c.beginPath();
    c.moveTo(ax, ayBot);
    c.lineTo(ax, ayTop);
    c.lineTo(ax - 5, ayTop + 7);
    c.moveTo(ax, ayTop);
    c.lineTo(ax + 5, ayTop + 7);
    c.stroke();

    c.font = '600 11px Arial';
    c.fillStyle = '#c8f4ff';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText('Speed', ax + 8, (ayBot + ayTop) * 0.5);
    c.restore();
  }

  const linearErrActive = errReveal * (1 - linearFadeOut);
  const nx = Math.cos(activeTheta);
  const ny = Math.sin(activeTheta);

  const costX0 = 805;
  const costY0 = 175;
  const costW = 395;
  const costH = 385;
  const curOrbX = costX0 + ((gdS + probeDelta + 0.28) / 1.66) * costW;
  const curOrbLoss = lossAtS(gdS + probeDelta);
  const curOrbNorm = clamp(
    (curOrbLoss - LOSS_MIN) / Math.max(0.001, LOSS_MAX - LOSS_MIN),
    0,
    1.05,
  );
  const curOrbY = costY0 + costH - 28 - curOrbNorm * (costH - 68);
  const errorFlowAlpha =
    valleyAlpha * (1 - stepSmooth(3 + w3Grad, 3 + w3Down, p));

  if (linearErrActive > 0.01) {
    c.save();
    for (let k = 0; k < TRAIN_FLIES.length; k++) {
      const f = TRAIN_FLIES[k];
      const pos = evalTrainPos(f, p, t);
      const signed = pos.wx * nx + pos.wy * ny + activeBias;
      const predCls = signed >= 0 ? 1 : 0;
      if (predCls === f.cls) continue;

      const errDist = Math.abs(signed);
      const errWeight = clamp(errDist * 2.2, 0.25, 1.0);

      const footWx = pos.wx - signed * nx;
      const footWy = pos.wy - signed * ny;
      const footPx = chartCx + footWx * chartS;
      const footPy = chartCy - footWy * chartS;

      const pulse = 0.65 + 0.35 * Math.sin(t * 8.5 + f.phase);
      c.globalAlpha = linearErrActive * errWeight * 0.58 * pulse;
      c.strokeStyle = ERR_COL;
      c.lineWidth = 1.4 + errWeight * 1.4;
      c.beginPath();
      c.moveTo(pos.px, pos.py);
      c.lineTo(footPx, footPy);
      c.stroke();

      c.fillStyle = ERR_COL;
      c.beginPath();
      c.arc(footPx, footPy, 2.6, 0, TAU);
      c.fill();

      if (errorFlowAlpha > 0.04 && k % 3 === 0) {
        const flowT = fract(t * 0.68 + k * 0.137);
        const mx = 0.5 * (pos.px + curOrbX);
        const my = Math.min(pos.py, curOrbY) - 65 - (k % 5) * 14;
        const omt = 1 - flowT;
        const sx =
          omt * omt * pos.px + 2 * omt * flowT * mx + flowT * flowT * curOrbX;
        const sy =
          omt * omt * pos.py + 2 * omt * flowT * my + flowT * flowT * curOrbY;
        const env = Math.sin(flowT * PI);
        c.globalAlpha = errorFlowAlpha * env * 0.78;
        c.fillStyle = '#ff6b86';
        c.beginPath();
        c.arc(sx, sy, 3.1, 0, TAU);
        c.fill();
      }
    }
    c.restore();
  }

  const inFlightWing = clamp(
    meadowVis +
      Math.sin(mapMorph * PI) * 0.95 +
      Math.sin(ringMorph * PI) * 0.95,
    0,
    1,
  );
  const trailStrength = Math.max(
    Math.sin(mapMorph * PI),
    Math.sin(ringMorph * PI),
  );

  for (let k = 0; k < TRAIN_FLIES.length; k++) {
    const f = TRAIN_FLIES[k];
    const pos = evalTrainPos(f, p, t);
    const prevPos = evalTrainPos(f, Math.max(0, p - 0.012), t - 0.07);
    const vx = pos.px - prevPos.px;
    const vy = pos.py - prevPos.py;
    const heading = Math.atan2(vy, vx);

    if (trailStrength > 0.05 && (k % 2 === 0 || k < 6)) {
      const pts = [];
      for (let s = 0; s < 6; s++) {
        const tp = evalTrainPos(f, Math.max(0, p - s * 0.015), t - s * 0.075);
        pts.push([tp.px, tp.py]);
      }
      drawTrail(
        c,
        pts,
        f.cls === 1 ? ORANGE_MID : BLUE_MID,
        trailStrength * (1 - trainDim * 0.7),
        2.3,
      );
    }

    let errStrength = 0;
    if (linearErrActive > 0.01) {
      const signed = pos.wx * nx + pos.wy * ny + activeBias;
      const predCls = signed >= 0 ? 1 : 0;
      if (predCls !== f.cls) {
        errStrength =
          linearErrActive * clamp(Math.abs(signed) * 3.0, 0.35, 1.0);
      }
    }

    if (linearFadeOut > 0.01 && fenceWeld < 0.95) {
      const fenceVal = evalFenceField(pos.wx, pos.wy, t);
      const fencePred = fenceVal > 0 ? 0 : 1;
      if (fencePred !== f.cls) {
        errStrength = Math.max(errStrength, (1 - fenceWeld) * 0.7);
      }
    }

    const wavePos = (pos.wx + 1.4) / 2.8;
    const shimmerHit =
      colorShimmer * Math.exp(-Math.pow((wavePos - fract(t * 0.75)) * 4.5, 2));

    const isHero = (k === 0 || k === 1) && mapMorph < 0.85;
    const baseScale =
      f.size * lerp(1, 0.84, valleyAlpha) * lerp(1, 0.78, trainDim);
    const alpha = lerp(1, 0.28, trainDim);

    drawFirefly(c, pos.px, pos.py, f.cls, t, f.phase, {
      scale: baseScale,
      alpha,
      wingVis: isHero ? Math.max(0.85, inFlightWing) : inFlightWing,
      heading,
      neutralMix: shimmerHit * 0.85,
      errorStrength: errStrength * (1 - trainDim),
      isHero,
    });
  }

  if (valleyAlpha > 0.005) {
    const gradArrowAlpha =
      stepSmooth(3 + w3Grad - 0.03, 3 + w3Grad + 0.14, p) *
      (1 - stepSmooth(3.84, 3.98, p));
    const settledPulse =
      p > 3.84 && p < 4.18 ? easeOut(clamp((p - 3.84) / 0.28)) : 0;

    const trail = [0];
    if (gd1 > 0.85) trail.push(0.35);
    if (gd2 > 0.85) trail.push(0.66);
    if (gd3 > 0.85) trail.push(0.89);
    if (gd4 > 0.85) trail.push(1.0);

    drawCostValley(
      c,
      costX0 + (1 - valleyAlpha) * 70,
      costY0,
      costW,
      costH,
      valleyAlpha,
      gdS,
      t,
      {
        gradArrowAlpha,
        probeDelta,
        stepTrail: trail,
        settledPulse,
      },
    );
  }

  if (p > 5.95) {
    for (let k = 0; k < TEST_FLIES.length; k++) {
      const tf = TEST_FLIES[k];
      const enterStart = 6 + w6Fresh - 0.03 + tf.delay * 0.34;
      const flight = stepSmooth(enterStart, enterStart + 0.28, p);
      if (flight <= 0.005) continue;

      const evalTestPos = (fl, evalT) => {
        const arc = Math.sin(fl * PI) * 0.32 * (k % 2 ? 1 : -1);
        const wx = lerp(tf.sx, tf.x, fl) + arc * 0.35;
        const wy = lerp(tf.sy, tf.y, fl) + arc;
        const bx = Math.sin(evalT * 1.4 + tf.phase) * 0.009 * fl;
        const by = Math.cos(evalT * 1.2 + tf.phase) * 0.009 * fl;
        return {
          wx: wx + bx,
          wy: wy + by,
          px: chartCx + (wx + bx) * chartS,
          py: chartCy - (wy + by) * chartS,
        };
      };

      const pos = evalTestPos(flight, t);
      const prevFl = stepSmooth(enterStart, enterStart + 0.28, p - 0.014);
      const prevPos = evalTestPos(prevFl, t - 0.08);
      const heading = Math.atan2(pos.py - prevPos.py, pos.px - prevPos.px);

      const flyTrail = Math.sin(flight * PI);
      if (flyTrail > 0.04) {
        const pts = [];
        for (let s = 0; s < 7; s++) {
          const fls = stepSmooth(enterStart, enterStart + 0.28, p - s * 0.015);
          const tp = evalTestPos(fls, t - s * 0.08);
          pts.push([tp.px, tp.py]);
        }
        drawTrail(c, pts, '#e4f0ff', flyTrail * 0.85, 3.0);
      }

      const revealP = testRevealBase + k * 0.028;
      const reveal = stepSmooth(revealP, revealP + 0.14, p);
      const fenceVal = evalFenceField(tf.x, tf.y, 0, 0);
      const predCls = fenceVal > 0 ? 0 : 1;
      const isCorrect = predCls === tf.cls;

      if (reveal > 0.02 && reveal < 0.96) {
        const ripR = 14 + 44 * easeOut(reveal);
        c.save();
        c.globalAlpha = (1 - reveal) * 0.65;
        c.strokeStyle = isCorrect
          ? tf.cls === 1
            ? ORANGE_MID
            : BLUE_MID
          : ERR_COL;
        c.lineWidth = 2.1;
        c.beginPath();
        c.arc(pos.px, pos.py, ripR, 0, TAU);
        c.stroke();
        c.restore();
      }

      drawFirefly(c, pos.px, pos.py, tf.cls, t, tf.phase, {
        scale: Math.max(0.05, 1.32 * easeOutBack(clamp(flight * 1.4), 0.7)),
        alpha: clamp(flight * 2.2),
        wingVis: 0.25 + 0.75 * (1 - flight * 0.8),
        heading,
        neutralMix: 1 - reveal,
        checkStrength: isCorrect ? reveal : 0,
        errorStrength: !isCorrect ? reveal * 0.88 : 0,
        haloBoost: 1.28,
        isHero: true,
      });
    }
  }

  c.restore();

  const vig = c.createRadialGradient(
    W * 0.5,
    H * 0.5,
    H * 0.42,
    W * 0.5,
    H * 0.5,
    W * 0.66,
  );
  vig.addColorStop(0, 'rgba(4, 8, 18, 0)');
  vig.addColorStop(1, 'rgba(3, 6, 14, 0.46)');
  c.fillStyle = vig;
  c.fillRect(0, 0, W, H);
}

const PI = Math.PI;
const TAU = PI * 2;
const { sin, cos, abs, min, max, floor, hypot, atan2, pow } = Math;

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const smoother = (t) => {
  const x = clamp(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
const easeOut = (t) => 1 - pow(1 - clamp(t), 3);
const easeOutBack = (t, s = 1.45) => {
  const x = clamp(t) - 1;
  return 1 + (s + 1) * x * x * x + s * x * x;
};
const seg = (x, a, b) => clamp((x - a) / max(1e-6, b - a));
const pulse = (x, a, b) => sin(seg(x, a, b) * PI);

const PAL = {
  bgCore: '#0f2748',
  bgMid: '#081830',
  bgEdge: '#040c1a',
  gridFine: 'rgba(130, 188, 240, 0.065)',
  gridMajor: 'rgba(138, 198, 248, 0.14)',
  gridCross: 'rgba(166, 216, 255, 0.28)',
  chalk: '#e8f4ff',
  chalkSoft: '#9bc4e8',
  chalkDim: '#4d77a1',
  chalkFaint: 'rgba(155, 196, 232, 0.22)',
  navyFill: '#0b1c36',
  navyCard: '#0e2444',
  navyDeep: '#071326',
  gold: '#ffba49',
  goldHot: '#ffe4a8',
  goldGlow: 'rgba(255, 186, 73, 0.24)',
  cyan: '#48e5d8',
  cyanHot: '#b9fff8',
  cyanDim: '#1b6d78',
  cyanGlow: 'rgba(72, 229, 216, 0.22)',
  coral: '#ff6b6b',
  coralHot: '#ffb8b8',
  coralGlow: 'rgba(255, 107, 107, 0.24)',
  violet: '#9d8cff',
  violetSoft: '#c8bfff',
  violetFill: '#151b3d',
  violetGlow: 'rgba(157, 140, 255, 0.22)',
};

function rr(c, x, y, w, h, r) {
  const R = min(max(0, r), w * 0.5, h * 0.5);
  c.beginPath();
  c.moveTo(x + R, y);
  c.arcTo(x + w, y, x + w, y + h, R);
  c.arcTo(x + w, y + h, x, y + h, R);
  c.arcTo(x, y + h, x, y, R);
  c.arcTo(x, y, x + w, y, R);
  c.closePath();
}

function chamferRect(c, x, y, w, h, ch) {
  const k = min(ch, w * 0.4, h * 0.4);
  c.beginPath();
  c.moveTo(x + k, y);
  c.lineTo(x + w - k, y);
  c.lineTo(x + w, y + k);
  c.lineTo(x + w, y + h - k);
  c.lineTo(x + w - k, y + h);
  c.lineTo(x + k, y + h);
  c.lineTo(x, y + h - k);
  c.lineTo(x, y + k);
  c.closePath();
}

function drawLabel(
  c,
  text,
  x,
  y,
  size,
  color,
  align = 'center',
  font = 'monospace',
  weight = 'bold',
) {
  c.fillStyle = color;
  c.font = `${weight} ${size}px ${font}`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(text, x, y);
}

function samplePolyline(pts, tNorm) {
  const t = clamp(tNorm);
  const segs = [];
  let total = 0;
  for (let k = 0; k < pts.length - 1; k++) {
    const dx = pts[k + 1][0] - pts[k][0];
    const dy = pts[k + 1][1] - pts[k][1];
    const len = hypot(dx, dy);
    segs.push({
      x0: pts[k][0],
      y0: pts[k][1],
      x1: pts[k + 1][0],
      y1: pts[k + 1][1],
      len,
      acc: total,
    });
    total += len;
  }
  if (total < 1e-6) return { x: pts[0][0], y: pts[0][1], angle: 0 };
  const d = t * total;
  let s = segs[segs.length - 1];
  for (let k = 0; k < segs.length; k++) {
    if (d <= segs[k].acc + segs[k].len || k === segs.length - 1) {
      s = segs[k];
      break;
    }
  }
  const f = s.len > 1e-6 ? clamp((d - s.acc) / s.len) : 0;
  return {
    x: lerp(s.x0, s.x1, f),
    y: lerp(s.y0, s.y1, f),
    angle: atan2(s.y1 - s.y0, s.x1 - s.x0),
  };
}

function evalBezier(p0, p1, p2, p3, tNorm) {
  const t = clamp(tNorm);
  const mt = 1 - t;
  const x =
    mt * mt * mt * p0[0] +
    3 * mt * mt * t * p1[0] +
    3 * mt * t * t * p2[0] +
    t * t * t * p3[0];
  const y =
    mt * mt * mt * p0[1] +
    3 * mt * mt * t * p1[1] +
    3 * mt * t * t * p2[1] +
    t * t * t * p3[1];
  const dx =
    3 * mt * mt * (p1[0] - p0[0]) +
    6 * mt * t * (p2[0] - p1[0]) +
    3 * t * t * (p3[0] - p2[0]);
  const dy =
    3 * mt * mt * (p1[1] - p0[1]) +
    6 * mt * t * (p2[1] - p1[1]) +
    3 * t * t * (p3[1] - p2[1]);
  return { x, y, angle: atan2(dy, dx) };
}

function drawRoundedPolyline(c, pts, radius = 16) {
  if (pts.length < 2) return;
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let k = 1; k < pts.length - 1; k++) {
    c.arcTo(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], radius);
  }
  const last = pts[pts.length - 1];
  c.lineTo(last[0], last[1]);
}

function evalRoundedPath(pts, tNorm) {
  const t = clamp(tNorm);

  const dt = min(0.028, t, 1 - t);
  const a = samplePolyline(pts, t - dt);
  const b = samplePolyline(pts, t);
  const d = samplePolyline(pts, t + dt);
  const x = a.x * 0.22 + b.x * 0.56 + d.x * 0.22;
  const y = a.y * 0.22 + b.y * 0.56 + d.y * 0.22;
  const a2 = samplePolyline(pts, clamp(t + 0.01));
  const a1 = samplePolyline(pts, clamp(t - 0.01));
  return { x, y, angle: atan2(a2.y - a1.y, a2.x - a1.x) };
}

function drawPathTrail(c, evalFn, tHead, span, color, width = 4, steps = 16) {
  const t0 = max(0, tHead - span);
  const t1 = clamp(tHead);
  if (t1 - t0 < 0.004) return;
  c.save();
  c.lineCap = 'round';
  for (let k = 0; k < steps; k++) {
    const f0 = k / steps;
    const f1 = (k + 1) / steps;
    const p0 = evalFn(lerp(t0, t1, f0));
    const p1 = evalFn(lerp(t0, t1, f1));
    c.beginPath();
    c.moveTo(p0.x, p0.y);
    c.lineTo(p1.x, p1.y);
    c.strokeStyle = color;
    c.globalAlpha = f1 * f1 * 0.78;
    c.lineWidth = lerp(1.2, width, f1);
    c.stroke();
  }
  c.restore();
}

function evalCamera(keys, p) {
  if (p <= keys[0][0]) return { x: keys[0][1], y: keys[0][2], z: keys[0][3] };
  const last = keys[keys.length - 1];
  if (p >= last[0]) return { x: last[1], y: last[2], z: last[3] };
  for (let k = 0; k < keys.length - 1; k++) {
    const a = keys[k];
    const b = keys[k + 1];
    if (p >= a[0] && p <= b[0]) {
      const f = smoother((p - a[0]) / max(1e-6, b[0] - a[0]));
      return {
        x: lerp(a[1], b[1], f),
        y: lerp(a[2], b[2], f),
        z: lerp(a[3], b[3], f),
      };
    }
  }
  return { x: last[1], y: last[2], z: last[3] };
}

function drawGear(
  c,
  x,
  y,
  rOuter,
  rInner,
  teeth,
  angle,
  strokeCol,
  fillCol,
  lineW = 1.6,
) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.beginPath();
  const step = TAU / teeth;
  for (let k = 0; k < teeth; k++) {
    const a0 = k * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.45;
    const a3 = a0 + step * 0.67;
    if (k === 0) c.moveTo(cos(a0) * rInner, sin(a0) * rInner);
    else c.lineTo(cos(a0) * rInner, sin(a0) * rInner);
    c.lineTo(cos(a1) * rOuter, sin(a1) * rOuter);
    c.lineTo(cos(a2) * rOuter, sin(a2) * rOuter);
    c.lineTo(cos(a3) * rInner, sin(a3) * rInner);
  }
  c.closePath();
  if (fillCol) {
    c.fillStyle = fillCol;
    c.fill();
  }
  if (strokeCol) {
    c.strokeStyle = strokeCol;
    c.lineWidth = lineW;
    c.stroke();
  }
  c.restore();
}

function drawHatching(
  c,
  x,
  y,
  w,
  h,
  step = 10,
  color = 'rgba(155,196,232,0.12)',
  lineW = 1,
) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.strokeStyle = color;
  c.lineWidth = lineW;
  c.beginPath();
  const maxSpan = w + h;
  for (let d = -h; d < maxSpan; d += step) {
    c.moveTo(x + d, y);
    c.lineTo(x + d + h, y + h);
  }
  c.stroke();
  c.restore();
}

function drawCornerBrackets(c, x, y, w, h, len, color, lineW = 2) {
  c.strokeStyle = color;
  c.lineWidth = lineW;
  c.lineCap = 'square';
  c.beginPath();

  c.moveTo(x, y + len);
  c.lineTo(x, y);
  c.lineTo(x + len, y);

  c.moveTo(x + w - len, y);
  c.lineTo(x + w, y);
  c.lineTo(x + w, y + len);

  c.moveTo(x + w, y + h - len);
  c.lineTo(x + w, y + h);
  c.lineTo(x + w - len, y + h);

  c.moveTo(x + len, y + h);
  c.lineTo(x, y + h);
  c.lineTo(x, y + h - len);
  c.stroke();
}

function drawMessageEnvelope(
  c,
  x,
  y,
  kind,
  scale = 1,
  angle = 0,
  alpha = 1,
  showLabel = true,
) {
  if (alpha <= 0.01 || scale <= 0.01) return;
  const isBack = kind === 'Back';
  const isReady = kind === 'Ready';
  const accent = isBack ? PAL.coral : isReady ? PAL.goldHot : PAL.gold;
  const border = isBack ? PAL.coralHot : PAL.goldHot;
  const glowCol = isBack ? PAL.coralGlow : PAL.goldGlow;

  c.save();
  c.globalAlpha *= alpha;
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);

  const W = 58;
  const H = 38;

  rr(c, -W / 2 - 9, -H / 2 - 9, W + 18, H + 18, 12);
  c.fillStyle = glowCol;
  c.fill();
  rr(c, -W / 2 - 4, -H / 2 - 4, W + 8, H + 8, 8);
  c.fillStyle = glowCol;
  c.fill();

  chamferRect(c, -W / 2, -H / 2, W, H, 5);
  c.fillStyle = isBack ? '#2c1220' : '#261d12';
  c.fill();
  c.strokeStyle = accent;
  c.lineWidth = 2.2;
  c.stroke();

  c.beginPath();
  c.moveTo(-W / 2 + 3, H / 2 - 3);
  c.lineTo(-8, 2);
  c.moveTo(W / 2 - 3, H / 2 - 3);
  c.lineTo(8, 2);
  c.strokeStyle = isBack ? 'rgba(255,150,150,0.45)' : 'rgba(255,214,132,0.45)';
  c.lineWidth = 1.4;
  c.stroke();

  c.beginPath();
  c.moveTo(-W / 2 + 2, -H / 2 + 2);
  c.lineTo(0, 4);
  c.lineTo(W / 2 - 2, -H / 2 + 2);
  c.closePath();
  c.fillStyle = isBack ? 'rgba(255,107,107,0.28)' : 'rgba(255,186,73,0.28)';
  c.fill();
  c.strokeStyle = border;
  c.lineWidth = 1.6;
  c.stroke();

  c.beginPath();
  c.arc(0, 2, 8.5, 0, TAU);
  c.fillStyle = accent;
  c.fill();

  c.fillStyle = '#091529';
  c.strokeStyle = '#091529';
  c.lineWidth = 2;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (kind === 'Play') {
    c.beginPath();
    c.moveTo(-2.5, -2.5);
    c.lineTo(4.2, 2);
    c.lineTo(-2.5, 6.5);
    c.closePath();
    c.fill();
  } else if (kind === 'Ready' || kind === 'Finished') {
    c.beginPath();
    c.moveTo(-4, 2);
    c.lineTo(-1, 5);
    c.lineTo(4.5, -1.5);
    c.stroke();
  } else if (kind === 'Back') {
    c.beginPath();
    c.moveTo(4, 2);
    c.lineTo(-3.5, 2);
    c.moveTo(-0.5, -1.5);
    c.lineTo(-3.8, 2);
    c.lineTo(-0.5, 5.5);
    c.stroke();
  }

  if (showLabel) {
    c.rotate(-angle);
    rr(c, -30, 24, 60, 17, 5);
    c.fillStyle = 'rgba(7, 19, 38, 0.88)';
    c.fill();
    c.strokeStyle = accent;
    c.lineWidth = 1;
    c.stroke();
    drawLabel(c, kind, 0, 33, 11.5, border, 'center', 'monospace');
  }
  c.restore();
}

function drawFilmCartridge(c, x, y, scale = 1, alpha = 1, glow = 1) {
  if (alpha <= 0.01 || scale <= 0.01) return;
  c.save();
  c.globalAlpha *= alpha;
  c.translate(x, y);
  c.scale(scale, scale);

  const W = 44;
  const H = 30;
  if (glow > 0) {
    rr(c, -W / 2 - 7, -H / 2 - 7, W + 14, H + 14, 9);
    c.fillStyle = `rgba(157, 140, 255, ${0.26 * glow})`;
    c.fill();
  }
  rr(c, -W / 2, -H / 2, W, H, 4);
  c.fillStyle = '#1b1d45';
  c.fill();
  c.strokeStyle = PAL.violetSoft;
  c.lineWidth = 2;
  c.stroke();

  c.fillStyle = PAL.cyan;
  for (let k = -1; k <= 1; k++) {
    c.fillRect(k * 12 - 2.5, -H / 2 + 3, 5, 3.2);
    c.fillRect(k * 12 - 2.5, H / 2 - 6.2, 5, 3.2);
  }

  c.strokeStyle = 'rgba(200,191,255,0.5)';
  c.lineWidth = 1;
  c.strokeRect(-14, -6, 28, 12);
  c.beginPath();
  c.moveTo(-3.5, -3.8);
  c.lineTo(4.5, 0);
  c.lineTo(-3.5, 3.8);
  c.closePath();
  c.fillStyle = PAL.cyanHot;
  c.fill();
  c.restore();
}

function drawHeroPlayButton(
  c,
  x,
  y,
  {
    t,
    alpha = 1,
    tapPress = 0,
    tapRipple = 0,
    fold = 0,
    housingOpen = 0,
    lessonNum = 1,
    showPips = false,
    snapshotScan = 1,
  },
) {
  if (alpha <= 0.01) return;
  c.save();
  c.globalAlpha *= alpha;
  c.translate(x, y);

  const frameAlpha = clamp(1 - housingOpen * 1.45) * clamp(snapshotScan * 1.4);
  if (frameAlpha > 0.01) {
    c.save();
    c.globalAlpha *= frameAlpha;
    const fw = 248;
    const fh = 152;
    const expand = housingOpen * 38;
    rr(
      c,
      -fw / 2 - expand,
      -fh / 2 - expand * 0.6,
      fw + expand * 2,
      fh + expand * 1.2,
      14,
    );
    c.fillStyle = 'rgba(11, 28, 54, 0.72)';
    c.fill();
    c.strokeStyle = 'rgba(155, 196, 232, 0.34)';
    c.lineWidth = 1.5;
    c.stroke();

    drawCornerBrackets(
      c,
      -fw / 2 + 8,
      -fh / 2 + 8,
      fw - 16,
      fh - 16,
      16,
      PAL.chalkSoft,
      2,
    );

    const tag = lessonNum === 1 ? '01' : '02';
    rr(c, fw / 2 - 46, -fh / 2 + 12, 32, 20, 5);
    c.fillStyle =
      lessonNum === 2
        ? 'rgba(72, 229, 216, 0.18)'
        : 'rgba(155, 196, 232, 0.14)';
    c.fill();
    c.strokeStyle = lessonNum === 2 ? PAL.cyan : PAL.chalkSoft;
    c.lineWidth = 1.2;
    c.stroke();
    drawLabel(
      c,
      tag,
      fw / 2 - 30,
      -fh / 2 + 22.5,
      12,
      lessonNum === 2 ? PAL.cyanHot : PAL.chalk,
      'center',
      'monospace',
    );

    if (showPips) {
      const py = fh / 2 - 18;

      c.beginPath();
      c.moveTo(-24, py);
      c.lineTo(24, py);
      c.strokeStyle = 'rgba(155, 196, 232, 0.35)';
      c.lineWidth = 1.5;
      c.stroke();

      c.beginPath();
      c.arc(-24, py, 5.5, 0, TAU);
      c.fillStyle = PAL.gold;
      c.fill();

      c.beginPath();
      c.arc(0, py, 9, 0, TAU);
      c.fillStyle = 'rgba(72, 229, 216, 0.22)';
      c.fill();
      c.beginPath();
      c.arc(0, py, 5.5, 0, TAU);
      c.fillStyle = PAL.cyan;
      c.fill();

      c.beginPath();
      c.arc(24, py, 4.5, 0, TAU);
      c.fillStyle = PAL.navyDeep;
      c.fill();
      c.strokeStyle = PAL.chalkDim;
      c.lineWidth = 1.5;
      c.stroke();
    }
    c.restore();
  }

  if (tapRipple > 0 && tapRipple < 1) {
    const r1 = lerp(24, 138, easeOut(tapRipple));
    const r2 = lerp(14, 96, easeOut(clamp(tapRipple * 1.15 - 0.1)));
    c.save();
    c.beginPath();
    c.arc(0, 0, r1, 0, TAU);
    c.strokeStyle = PAL.gold;
    c.globalAlpha *= (1 - tapRipple) * 0.72;
    c.lineWidth = lerp(3.5, 0.8, tapRipple);
    c.stroke();
    if (tapRipple > 0.1) {
      c.beginPath();
      c.arc(0, 0, r2, 0, TAU);
      c.strokeStyle = PAL.cyan;
      c.globalAlpha = alpha * (1 - tapRipple) * 0.55;
      c.lineWidth = 2;
      c.stroke();
    }
    c.restore();
  }

  const hAlpha = clamp(1 - housingOpen * 1.05);
  const pressScale = 1 - tapPress * 0.12;
  if (hAlpha > 0.01) {
    c.save();
    c.globalAlpha *= hAlpha;
    c.scale(pressScale, pressScale);
    const openR = housingOpen * 72;

    const rCompass = 54 + openR * 1.1;
    c.save();
    c.rotate(t * 0.12 + housingOpen * 0.6);
    c.beginPath();
    c.arc(0, 0, rCompass, 0, TAU);
    c.setLineDash([6, 6]);
    c.strokeStyle = 'rgba(155, 196, 232, 0.42)';
    c.lineWidth = 1.3;
    c.stroke();
    c.setLineDash([]);
    for (let k = 0; k < 12; k++) {
      const a = (k * TAU) / 12;
      c.beginPath();
      c.moveTo(cos(a) * (rCompass - 3), sin(a) * (rCompass - 3));
      c.lineTo(cos(a) * (rCompass + 4), sin(a) * (rCompass + 4));
      c.strokeStyle = k % 3 === 0 ? PAL.chalk : 'rgba(155, 196, 232, 0.45)';
      c.lineWidth = k % 3 === 0 ? 1.8 : 1;
      c.stroke();
    }
    c.restore();

    const breathe = 1 + sin(t * 2.4) * 0.035;
    c.beginPath();
    c.arc(0, 0, (44 + openR * 0.4) * breathe, 0, TAU);
    c.fillStyle = 'rgba(255, 186, 73, 0.11)';
    c.fill();

    c.beginPath();
    c.arc(0, 0, 39 + openR * 0.35, 0, TAU);
    c.fillStyle = PAL.navyCard;
    c.fill();
    c.strokeStyle = lessonNum === 2 ? PAL.cyan : PAL.chalk;
    c.lineWidth = 2.4;
    c.stroke();

    c.beginPath();
    c.arc(0, 0, 34 + openR * 0.35, -PI * 0.82, -PI * 0.18);
    c.strokeStyle = 'rgba(232, 244, 255, 0.36)';
    c.lineWidth = 1.6;
    c.stroke();
    c.restore();
  }

  c.save();
  c.scale(pressScale, pressScale);

  const stage1 = smoother(seg(fold, 0.0, 0.48));
  const stage2 = smoother(seg(fold, 0.42, 1.0));

  if (fold < 0.99) {
    const W = lerp(16, 58, stage1);
    const H = lerp(12, 38, stage1);

    c.beginPath();
    c.arc(0, 0, lerp(28, 34, stage1), 0, TAU);
    c.fillStyle = 'rgba(255, 186, 73, 0.18)';
    c.fill();

    if (stage1 > 0.02) {
      c.save();
      c.globalAlpha *= stage1;
      chamferRect(c, -W / 2, -H / 2, W, H, 5);
      c.fillStyle = '#261d12';
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2.2;
      c.stroke();

      c.beginPath();
      c.moveTo(-W / 2 + 3, H / 2 - 3);
      c.lineTo(-8, 2);
      c.moveTo(W / 2 - 3, H / 2 - 3);
      c.lineTo(8, 2);
      c.strokeStyle = `rgba(255, 214, 132, ${0.45 * stage2})`;
      c.lineWidth = 1.4;
      c.stroke();
      c.restore();
    }

    const ax = lerp(-12, -W / 2 + 2, stage1);
    const ay = lerp(-17, -H / 2 + 2, stage1);
    const bx = lerp(-12, W / 2 - 2, stage1);
    const by = lerp(17, -H / 2 + 2, stage1);

    const apexLiftX = lerp(18, 0, stage1);
    const apexLiftY = lerp(0, -H / 2 - 22, stage1);
    const cx = apexLiftX;
    const cy = lerp(apexLiftY, 4, stage2);

    c.beginPath();
    c.moveTo(ax, ay);
    c.lineTo(bx, by);
    c.lineTo(cx, cy);
    c.closePath();

    const flapLight = 1 - sin(stage2 * PI) * 0.25;
    c.fillStyle =
      stage2 < 0.5
        ? `rgba(255, ${floor(186 * flapLight)}, ${floor(73 * flapLight)}, ${lerp(1, 0.85, stage2 * 2)})`
        : `rgba(255, 198, 98, ${lerp(0.85, 0.34, (stage2 - 0.5) * 2)})`;
    c.fill();
    c.strokeStyle = PAL.goldHot;
    c.lineWidth = lerp(2.2, 1.7, stage2);
    c.lineJoin = 'round';
    c.stroke();

    if (stage2 > 0.05 && stage2 < 0.95) {
      c.beginPath();
      c.moveTo(-W / 2 + 2, -H / 2 + 2);
      c.lineTo(W / 2 - 2, -H / 2 + 2);
      c.strokeStyle = `rgba(255, 240, 196, ${sin(stage2 * PI) * 0.9})`;
      c.lineWidth = 2.4;
      c.stroke();
    }

    if (stage2 > 0.55) {
      const sealS = easeOutBack(seg(stage2, 0.55, 1.0));
      c.save();
      c.translate(0, 2);
      c.scale(sealS, sealS);
      c.beginPath();
      c.arc(0, 0, 8.5, 0, TAU);
      c.fillStyle = PAL.gold;
      c.fill();
      c.beginPath();
      c.moveTo(-2.5, -4.5);
      c.lineTo(4.2, 0);
      c.lineTo(-2.5, 4.5);
      c.closePath();
      c.fillStyle = '#091529';
      c.fill();
      c.restore();
    }
  } else {
    drawMessageEnvelope(c, 0, 0, 'Play', 1, 0, 1, false);
  }
  c.restore();
  c.restore();
}

function drawWorker(c, x, y, t, presence, busyPulse, requestKick) {
  if (presence <= 0.01) return;
  const s = easeOutBack(clamp(presence), 1.25);
  c.save();
  c.translate(x, y);
  c.globalAlpha *= clamp(presence * 1.4);

  const bob = sin(t * 3.8) * 2.2 * presence;
  c.translate(0, bob);

  c.beginPath();
  c.arc(0, 0, 42 * s, 0, TAU);
  c.fillStyle = `rgba(72, 229, 216, ${0.12 + busyPulse * 0.14})`;
  c.fill();

  c.scale(s, s);

  c.save();
  c.rotate(t * 1.6);
  c.beginPath();
  c.arc(0, 0, 32, 0, TAU);
  c.setLineDash([10, 7]);
  c.strokeStyle = PAL.cyan;
  c.lineWidth = 2;
  c.stroke();
  c.setLineDash([]);

  for (let k = 0; k < 2; k++) {
    const a = k * PI;
    c.beginPath();
    c.arc(cos(a) * 32, sin(a) * 32, 3.2, 0, TAU);
    c.fillStyle = PAL.cyanHot;
    c.fill();
  }
  c.restore();

  const kick = requestKick * 5;
  rr(c, 22 - kick, -8, 18, 16, 4);
  c.fillStyle = PAL.navyCard;
  c.fill();
  c.strokeStyle = PAL.cyan;
  c.lineWidth = 1.8;
  c.stroke();
  c.beginPath();
  c.moveTo(40 - kick, -5);
  c.lineTo(45 - kick, 0);
  c.lineTo(40 - kick, 5);
  c.strokeStyle = PAL.cyanHot;
  c.lineWidth = 1.8;
  c.stroke();

  chamferRect(c, -23, -23, 46, 46, 10);
  c.fillStyle = '#0c2a3a';
  c.fill();
  c.strokeStyle = PAL.cyanHot;
  c.lineWidth = 2.2;
  c.stroke();

  drawGear(
    c,
    -6,
    -4,
    10.5,
    7.2,
    8,
    t * 2.8,
    PAL.cyan,
    'rgba(72,229,216,0.2)',
    1.4,
  );
  drawGear(
    c,
    8,
    6,
    8.5,
    5.8,
    6,
    -t * 3.7 + 0.3,
    PAL.goldHot,
    'rgba(255,228,168,0.22)',
    1.3,
  );

  c.beginPath();
  c.arc(-6, -4, 3, 0, TAU);
  c.fillStyle = PAL.cyanHot;
  c.fill();

  drawLabel(c, 'worker', 0, 44, 13, PAL.cyanHot, 'center', 'monospace');
  c.restore();
}

export default function draw(
  c,
  { t = 0, p = 0, duration = 42, scenes = [], words = [] },
) {
  const W = 1280;
  const H = 720;

  const lineStarts = [];
  const lineDurs = [];
  let accSec = 0;
  for (let k = 0; k < 7; k++) {
    lineStarts.push(accSec);
    const dur =
      scenes[k] && scenes[k].frames ? scenes[k].frames / 60 : duration / 7;
    lineDurs.push(max(0.5, dur));
    accSec += dur;
  }

  const cue = (lineIdx, regex, fallbackU, minU = 0.03, maxU = 0.93) => {
    if (words && words.length) {
      const start = lineStarts[lineIdx] || 0;
      const dur = lineDurs[lineIdx] || 5;
      for (let k = 0; k < words.length; k++) {
        const w = words[k];
        if (
          w &&
          w[2] === lineIdx &&
          typeof w[1] === 'string' &&
          regex.test(w[1])
        ) {
          const uFound = clamp((w[0] - start) / dur, minU, maxU);
          return lineIdx + uFound;
        }
      }
    }
    return lineIdx + clamp(fallbackU, minU, maxU);
  };

  const p0Tap = cue(0, /^tap/i, 0.08, 0.04, 0.22);
  const p0Fold = max(p0Tap + 0.16, cue(0, /^fold/i, 0.42, 0.3, 0.56));
  const p0Follow = max(p0Fold + 0.18, cue(0, /^follow/i, 0.68, 0.58, 0.78));
  const p0Mail = max(p0Follow + 0.14, cue(0, /^mailbox/i, 0.9, 0.82, 0.95));

  const p1Idle = cue(1, /^idle/i, 0.12, 0.04, 0.24);
  const p1Update = max(p1Idle + 0.12, cue(1, /^update/i, 0.28, 0.2, 0.4));
  const p1Loading = max(p1Update + 0.18, cue(1, /^loading/i, 0.58, 0.46, 0.68));
  const p1Nothing = max(p1Loading + 0.1, cue(1, /^nothing/i, 0.74, 0.66, 0.85));

  const p2Outline = cue(2, /^outline/i, 0.1, 0.04, 0.24);
  const p2Worker = max(p2Outline + 0.18, cue(2, /^worker/i, 0.38, 0.28, 0.52));
  const p2Asks = max(p2Worker + 0.18, cue(2, /^asks/i, 0.68, 0.58, 0.8));
  const p2Service = max(p2Asks + 0.1, cue(2, /^service/i, 0.84, 0.74, 0.94));

  const p3Arrives = cue(3, /^arrives/i, 0.14, 0.06, 0.25);
  const p3Ready = max(p3Arrives + 0.12, cue(3, /^ready/i, 0.3, 0.22, 0.44));
  const p3Update = max(p3Ready + 0.24, cue(3, /^update/i, 0.66, 0.56, 0.76));
  const p3Playing = max(p3Update + 0.12, cue(3, /^playing/i, 0.84, 0.76, 0.94));

  const p4RewEnd = cue(4, /^this/i, 0.22, 0.16, 0.28);
  const p4Back = max(p4RewEnd + 0.08, cue(4, /^back/i, 0.34, 0.26, 0.44));
  const p4Disappear = max(
    p4Back + 0.18,
    cue(4, /^disappear/i, 0.62, 0.52, 0.74),
  );
  const p4Scope = max(p4Disappear + 0.12, cue(4, /^scope/i, 0.84, 0.74, 0.94));

  const p5Pull = cue(5, /^pull/i, 0.04, 0.02, 0.12);
  const p5Course = max(p5Pull + 0.24, cue(5, /^course/i, 0.36, 0.26, 0.48));
  const p5Finish = max(p5Course + 0.2, cue(5, /^finish/i, 0.66, 0.56, 0.76));
  const p5Parent = max(p5Finish + 0.16, cue(5, /^parent/i, 0.88, 0.8, 0.95));

  const p6Next = cue(6, /^next/i, 0.18, 0.1, 0.28);
  const p6View = max(p6Next + 0.18, cue(6, /^view/i, 0.42, 0.32, 0.52));
  const p6Play = max(p6View + 0.22, cue(6, /^play/i, 0.72, 0.62, 0.82));

  const actorReveal = smoother(seg(p, p0Fold + 0.08, p0Follow + 0.16));

  const courseReveal =
    smoother(seg(p, p5Pull + 0.02, p5Course + 0.08)) *
    (1 - smoother(seg(p, p6View + 0.12, p6Play + 0.08)));

  const finalBlueprintFade = 1 - smoother(seg(p, p6View + 0.06, p6Play + 0.06));
  const worldAlpha = actorReveal * finalBlueprintFade;

  const tToLoad1 = smoother(seg(p, p1Loading - 0.08, p1Loading + 0.1));
  const tToPlay1 = smoother(seg(p, p3Update + 0.06, p3Playing));
  const tRew = smoother(seg(p, 4.0, p4RewEnd));
  const p4CancelStart = p4Back + 0.16;
  const p4CancelEnd = max(p4CancelStart + 0.08, p4Disappear - 0.02);
  const tBackToIdle = smoother(seg(p, p4CancelStart, p4CancelEnd));
  const tResumePlay = smoother(seg(p, p5Pull + 0.12, p5Course + 0.12));
  const tResetNext = smoother(seg(p, p6Next + 0.08, p6Next + 0.24));

  let statePos = 0;
  statePos += tToLoad1 * 1;
  statePos += tToPlay1 * 1;
  statePos -= tRew * 1;
  statePos -= tBackToIdle * 1;
  statePos += tResumePlay * 2;
  statePos -= tResetNext * 2;

  const idleWeight = clamp(1 - abs(statePos - 0));

  const playWeight = clamp(1 - abs(statePos - 2));
  const cleanLoadingWeight = p < 4.98 ? clamp(1 - abs(statePos - 1)) : 0;

  const scopeOutlineLit =
    p < 4.0
      ? smoother(seg(p, p2Outline - 0.04, p2Outline + 0.18)) * (1 - tToPlay1)
      : p < 4.98
        ? tRew * (1 - tBackToIdle)
        : 0;
  const workerPresence =
    p < 4.0
      ? smoother(seg(p, p2Worker - 0.02, p2Worker + 0.18)) *
        (1 - smoother(seg(p, p3Update + 0.04, p3Playing - 0.04)))
      : p < 4.98
        ? smoother(seg(p, 4.04, p4RewEnd)) *
          (1 - smoother(seg(p, p4CancelEnd - 0.04, p4Disappear + 0.14)))
        : 0;

  const scopeBreakFlash = pulse(p, p4CancelEnd - 0.05, p4Disappear + 0.18);
  const workerVanishRing = seg(p, p4CancelEnd - 0.02, p4Disappear + 0.22);

  const gearStep =
    smoother(seg(p, p1Update, p1Loading)) * (PI / 2) +
    smoother(seg(p, p3Update - 0.04, p3Playing - 0.04)) * (PI / 2) -
    tRew * (PI / 2) +
    smoother(seg(p, p4Back + 0.08, p4CancelEnd)) * (PI / 2);

  const playBarScene3 =
    smoother(seg(p, p3Playing - 0.04, 4.0)) * 0.45 * (1 - tRew);
  const playBarScene5 =
    p >= 4.98
      ? lerp(0.54, 1.0, smoother(seg(p, p5Pull + 0.14, p5Finish + 0.04))) *
        (1 - tResetNext)
      : 0;
  const playProgress = clamp(playBarScene3 + playBarScene5);

  const camKeys = [
    [0.0, 0, 0, 2.28],
    [p0Tap + 0.08, 0, 0, 2.48],
    [p0Fold + 0.12, -18, 0, 1.88],
    [p0Mail + 0.04, -225, 0, 1.48],

    [p1Idle + 0.08, -40, -52, 1.24],
    [p1Update + 0.1, -110, -14, 1.46],
    [p1Loading + 0.08, 40, -10, 1.22],
    [p1Nothing + 0.16, 285, 0, 1.18],

    [p2Outline + 0.12, 155, 0, 1.82],
    [p2Worker + 0.16, 175, 2, 1.64],
    [p2Service + 0.08, 355, 0, 1.24],

    [p3Arrives + 0.08, 290, 6, 1.32],
    [p3Ready + 0.14, 30, -125, 1.12],
    [p3Update + 0.04, -120, -10, 1.34],
    [p3Playing + 0.08, 60, 82, 1.38],

    [p4RewEnd + 0.02, 120, -4, 1.18],
    [p4Back + 0.1, -90, -12, 1.26],
    [p4Disappear + 0.06, 168, 0, 1.66],
    [p4Scope + 0.1, 205, -24, 1.44],

    [p5Course + 0.08, -18, -72, 0.78],
    [p5Finish + 0.08, 38, -58, 0.86],
    [p5Parent + 0.06, -10, -165, 0.94],

    [p6Next + 0.14, 72, -315, 1.26],
    [p6View + 0.14, 0, -42, 1.02],
    [p6Play + 0.14, 0, 0, 2.28],
    [7.0, 0, 0, 2.38],
  ];

  for (let k = 1; k < camKeys.length; k++) {
    if (camKeys[k][0] <= camKeys[k - 1][0] + 0.02) {
      camKeys[k][0] = camKeys[k - 1][0] + 0.02;
    }
  }

  const cam = evalCamera(camKeys, p);

  const breatheScale = 1 + sin(t * 0.65) * 0.008;
  const camX = cam.x + sin(t * 0.42) * 3.5;
  const camY = cam.y + cos(t * 0.37) * 2.5;
  const camZ = cam.z * breatheScale;

  const bgGrad = c.createRadialGradient(
    W * 0.5,
    H * 0.48,
    40,
    W * 0.5,
    H * 0.5,
    W * 0.76,
  );
  bgGrad.addColorStop(0, PAL.bgCore);
  bgGrad.addColorStop(0.56, PAL.bgMid);
  bgGrad.addColorStop(1, PAL.bgEdge);
  c.fillStyle = bgGrad;
  c.fillRect(0, 0, W, H);

  const rewFx = pulse(p, 4.0, p4RewEnd);
  if (rewFx > 0.01) {
    c.fillStyle = `rgba(72, 229, 216, ${rewFx * 0.07})`;
    c.fillRect(0, 0, W, H);
  }

  c.save();
  c.translate(W * 0.5, H * 0.5);
  c.scale(camZ, camZ);
  c.translate(-camX, -camY);

  const halfW = (W * 0.5) / camZ + 140;
  const halfH = (H * 0.5) / camZ + 140;
  const minX = camX - halfW;
  const maxX = camX + halfW;
  const minY = camY - halfH;
  const maxY = camY + halfH;

  const fineAlpha = clamp((camZ - 0.68) * 1.4);
  if (fineAlpha > 0.02) {
    const step = 32;
    const x0 = floor(minX / step) * step;
    const y0 = floor(minY / step) * step;
    c.beginPath();
    for (let gx = x0; gx <= maxX; gx += step) {
      c.moveTo(gx, minY);
      c.lineTo(gx, maxY);
    }
    for (let gy = y0; gy <= maxY; gy += step) {
      c.moveTo(minX, gy);
      c.lineTo(maxX, gy);
    }
    c.strokeStyle = `rgba(130, 188, 240, ${0.062 * fineAlpha})`;
    c.lineWidth = 1 / camZ;
    c.stroke();
  }

  {
    const step = 128;
    const x0 = floor(minX / step) * step;
    const y0 = floor(minY / step) * step;
    c.beginPath();
    for (let gx = x0; gx <= maxX; gx += step) {
      c.moveTo(gx, minY);
      c.lineTo(gx, maxY);
    }
    for (let gy = y0; gy <= maxY; gy += step) {
      c.moveTo(minX, gy);
      c.lineTo(maxX, gy);
    }
    c.strokeStyle = PAL.gridMajor;
    c.lineWidth = 1.15 / camZ;
    c.stroke();

    c.beginPath();
    const arm = 5 / camZ;
    for (let gx = x0; gx <= maxX; gx += step) {
      for (let gy = y0; gy <= maxY; gy += step) {
        c.moveTo(gx - arm, gy);
        c.lineTo(gx + arm, gy);
        c.moveTo(gx, gy - arm);
        c.lineTo(gx, gy + arm);
      }
    }
    c.strokeStyle = PAL.gridCross;
    c.lineWidth = 1.4 / camZ;
    c.stroke();
  }

  c.save();
  c.strokeStyle = 'rgba(155, 196, 232, 0.08)';
  c.lineWidth = 1.2 / camZ;
  for (const rad of [110, 220, 360]) {
    c.beginPath();
    c.arc(0, 0, rad, 0, TAU);
    c.stroke();
  }
  c.restore();

  if (courseReveal > 0.01) {
    c.save();
    c.globalAlpha *= courseReveal;

    const cx0 = -595;
    const cy0 = -410;
    const cw = 1015;
    const ch = 680;
    rr(c, cx0, cy0, cw, ch, 26);
    c.fillStyle = 'rgba(10, 25, 49, 0.52)';
    c.fill();
    c.strokeStyle = PAL.violet;
    c.lineWidth = 2.6;
    c.stroke();

    rr(c, cx0 + 7, cy0 + 7, cw - 14, ch - 14, 21);
    c.strokeStyle = 'rgba(157, 140, 255, 0.30)';
    c.lineWidth = 1.2;
    c.stroke();

    drawCornerBrackets(
      c,
      cx0 - 8,
      cy0 - 8,
      cw + 16,
      ch + 16,
      22,
      PAL.violetSoft,
      2.2,
    );

    rr(c, cx0 + 24, cy0 - 15, 152, 28, 7);
    c.fillStyle = '#141c3c';
    c.fill();
    c.strokeStyle = PAL.violet;
    c.lineWidth = 1.8;
    c.stroke();
    drawLabel(
      c,
      'COURSE ACTOR',
      cx0 + 100,
      cy0 - 1,
      13.5,
      PAL.violetSoft,
      'center',
      'monospace',
    );

    const sx = -568;
    const sy = -150;
    const sw = 128;
    const sh = 300;
    rr(c, sx, sy, sw, sh, 16);
    c.fillStyle = 'rgba(11, 28, 54, 0.78)';
    c.fill();
    c.setLineDash([7, 5]);
    c.strokeStyle = 'rgba(155, 196, 232, 0.36)';
    c.lineWidth = 1.6;
    c.stroke();
    c.setLineDash([]);
    drawLabel(
      c,
      'OUTLINE',
      sx + sw / 2,
      sy + 24,
      12.5,
      PAL.chalkDim,
      'center',
      'monospace',
    );

    for (let k = 0; k < 5; k++) {
      const ly = sy + 64 + k * 42;
      const done = k === 0 && p > p6Next;
      rr(c, sx + 18, ly, sw - 36, 22, 6);
      c.fillStyle =
        k === (p > p6Next ? 1 : 0)
          ? 'rgba(72, 229, 216, 0.16)'
          : 'rgba(155, 196, 232, 0.08)';
      c.fill();
      c.beginPath();
      c.arc(sx + 30, ly + 11, 4, 0, TAU);
      c.fillStyle = done
        ? PAL.gold
        : k === (p > p6Next ? 1 : 0)
          ? PAL.cyan
          : PAL.chalkDim;
      c.fill();
      c.fillStyle = 'rgba(155, 196, 232, 0.25)';
      c.fillRect(sx + 42, ly + 8.5, 52 - (k % 2) * 14, 5);
    }

    c.beginPath();
    c.moveTo(sx + sw / 2, sy);
    c.lineTo(sx + sw / 2, -325);
    c.lineTo(-195, -325);
    c.setLineDash([5, 6]);
    c.strokeStyle = 'rgba(157, 140, 255, 0.26)';
    c.lineWidth = 1.6;
    c.stroke();
    c.setLineDash([]);

    const parentGearRot =
      smoother(seg(p, p5Parent - 0.02, p6Next + 0.12)) * (PI / 2);
    const parentActive = pulse(p, p5Parent - 0.08, p6Next + 0.18);
    c.save();
    c.translate(-145, -325);
    c.beginPath();
    c.arc(0, 0, 44, 0, TAU);
    c.fillStyle = PAL.violetFill;
    c.fill();
    c.strokeStyle = parentActive > 0.05 ? PAL.gold : PAL.violet;
    c.lineWidth = 2.4;
    c.stroke();
    drawGear(
      c,
      0,
      0,
      34,
      27,
      12,
      parentGearRot + t * 0.08,
      'rgba(200,191,255,0.45)',
      null,
      1.5,
    );
    drawLabel(c, 'update', 0, 1, 13.5, PAL.chalk, 'center', 'monospace');
    c.restore();

    c.beginPath();
    c.moveTo(-101, -325);
    c.lineTo(14, -325);
    c.strokeStyle =
      parentActive > 0.05 ? PAL.gold : 'rgba(157, 140, 255, 0.45)';
    c.lineWidth = 3;
    c.stroke();

    const lessonSlide = easeOutBack(seg(p, p6Next - 0.04, p6Next + 0.22), 1.3);
    const trackX = 18;
    const trackY = -364;
    const trackW = 342;
    const trackH = 78;
    rr(c, trackX, trackY, trackW, trackH, 14);
    c.fillStyle = 'rgba(12, 24, 48, 0.88)';
    c.fill();
    c.strokeStyle = 'rgba(157, 140, 255, 0.45)';
    c.lineWidth = 1.8;
    c.stroke();

    c.beginPath();
    c.moveTo(trackX + 26, -325);
    c.lineTo(trackX + trackW - 26, -325);
    c.strokeStyle = 'rgba(155, 196, 232, 0.22)';
    c.lineWidth = 3;
    c.stroke();

    for (let k = 0; k < 3; k++) {
      const lx = trackX + 22 + k * 104;
      const ly = -352;
      const isDone = k === 0 && lessonSlide > 0.45;
      const isSelected =
        (k === 0 && lessonSlide < 0.5) || (k === 1 && lessonSlide >= 0.5);
      rr(c, lx, ly, 90, 54, 10);
      c.fillStyle = isSelected
        ? 'rgba(72, 229, 216, 0.16)'
        : isDone
          ? 'rgba(255, 186, 73, 0.10)'
          : PAL.navyDeep;
      c.fill();
      c.strokeStyle = isSelected
        ? PAL.cyan
        : isDone
          ? PAL.gold
          : 'rgba(155, 196, 232, 0.28)';
      c.lineWidth = isSelected ? 2 : 1.4;
      c.stroke();

      drawLabel(
        c,
        `0${k + 1}`,
        lx + 30,
        ly + 27,
        20,
        isSelected ? PAL.cyanHot : isDone ? PAL.gold : PAL.chalkSoft,
        'center',
        'monospace',
      );
      if (isDone) {
        c.beginPath();
        c.moveTo(lx + 57, ly + 27);
        c.lineTo(lx + 63, ly + 33);
        c.lineTo(lx + 74, ly + 20);
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2.6;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.stroke();
      } else {
        c.beginPath();
        c.moveTo(lx + 60, ly + 20);
        c.lineTo(lx + 72, ly + 27);
        c.lineTo(lx + 60, ly + 34);
        c.closePath();
        c.fillStyle = isSelected ? PAL.cyan : 'rgba(155, 196, 232, 0.35)';
        c.fill();
      }
    }

    const selX = lerp(trackX + 18, trackX + 18 + 104, lessonSlide);
    rr(c, selX, -356, 98, 62, 12);
    c.strokeStyle = PAL.cyanHot;
    c.lineWidth = 2.6;
    c.stroke();
    drawCornerBrackets(c, selX - 4, -360, 106, 70, 10, PAL.gold, 2);

    const downPulse = seg(p, p6Next + 0.1, p6View + 0.08);
    c.beginPath();
    c.moveTo(171, -286);
    c.lineTo(171, -225);
    c.strokeStyle =
      downPulse > 0 && downPulse < 1 ? PAL.cyan : 'rgba(157, 140, 255, 0.35)';
    c.lineWidth = 2.4;
    c.stroke();
    if (downPulse > 0.02 && downPulse < 0.98) {
      const py = lerp(-286, -225, smoother(downPulse));
      c.beginPath();
      c.arc(171, py, 6, 0, TAU);
      c.fillStyle = PAL.cyanHot;
      c.fill();
    }

    const emitPts = [
      [265, 148],
      [332, 148],
      [332, -264],
      [-145, -264],
      [-145, -281],
    ];
    drawRoundedPolyline(c, emitPts, 16);
    c.strokeStyle = 'rgba(255, 186, 73, 0.25)';
    c.lineWidth = 3.2;
    c.stroke();

    const finT = smoother(seg(p, p5Finish + 0.04, p5Parent + 0.02));
    if (finT > 0 && finT < 1) {
      drawPathTrail(
        c,
        (s) => evalRoundedPath(emitPts, s),
        finT,
        0.28,
        PAL.gold,
        4.5,
      );
    }

    c.restore();
  }

  if (worldAlpha > 0.01) {
    c.save();
    c.globalAlpha *= worldAlpha;

    const px = -410;
    const py = -225;
    const pw = 775;
    const ph = 450;

    rr(c, px, py, pw, ph, 22);
    c.fillStyle = 'rgba(11, 28, 54, 0.86)';
    c.fill();
    c.strokeStyle = PAL.chalkSoft;
    c.lineWidth = 2.6;
    c.stroke();

    rr(c, px + 7, py + 7, pw - 14, ph - 14, 17);
    c.strokeStyle = 'rgba(155, 196, 232, 0.24)';
    c.lineWidth = 1.1;
    c.stroke();

    drawHatching(
      c,
      px + 14,
      py + ph - 36,
      90,
      22,
      9,
      'rgba(155, 196, 232, 0.14)',
      1,
    );
    drawHatching(
      c,
      px + pw - 104,
      py + ph - 36,
      90,
      22,
      9,
      'rgba(155, 196, 232, 0.14)',
      1,
    );

    rr(c, px + 22, py - 14, 140, 26, 6);
    c.fillStyle = PAL.navyCard;
    c.fill();
    c.strokeStyle = PAL.chalkSoft;
    c.lineWidth = 1.6;
    c.stroke();
    drawLabel(
      c,
      'PLAYER ACTOR',
      px + 92,
      py - 1,
      13,
      PAL.chalk,
      'center',
      'monospace',
    );

    if (courseReveal > 0.02) {
      rr(c, 320, py - 8, 24, 16, 4);
      c.fillStyle = PAL.navyCard;
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 1.8;
      c.stroke();
    }

    c.beginPath();
    c.moveTo(px - 22, 0);
    c.lineTo(-208, 0);
    c.strokeStyle = 'rgba(155, 196, 232, 0.28)';
    c.lineWidth = 5;
    c.stroke();

    const stateRails = [
      [
        [-82, -16],
        [-30, -16],
        [-22, -146],
        [25, -146],
      ],

      [
        [-82, 0],
        [-30, 0],
        [-10, 0],
        [15, 0],
      ],

      [
        [-82, 16],
        [-30, 16],
        [-22, 148],
        [25, 148],
      ],
    ];
    const railWeights = [idleWeight, cleanLoadingWeight, playWeight];
    for (let k = 0; k < 3; k++) {
      const [p0, p1, p2, p3] = stateRails[k];
      const w = railWeights[k];
      c.beginPath();
      c.moveTo(p0[0], p0[1]);
      c.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]);
      c.strokeStyle =
        w > 0.2
          ? k === 1
            ? PAL.cyan
            : k === 2
              ? PAL.gold
              : PAL.chalk
          : 'rgba(155, 196, 232, 0.20)';
      c.lineWidth = lerp(2.2, 4.2, w);
      c.stroke();

      if (w > 0.5) {
        const beat = (t * 0.55 + k * 0.33) % 1;
        const pt = evalBezier(p0, p1, p2, p3, beat);
        c.beginPath();
        c.arc(pt.x, pt.y, 4.2, 0, TAU);
        c.fillStyle = k === 1 ? PAL.cyanHot : k === 2 ? PAL.goldHot : PAL.chalk;
        c.fill();
      }
    }

    const readyReturnPts = [
      [260, -68],
      [260, -204],
      [-305, -204],
      [-305, -60],
    ];
    drawRoundedPolyline(c, readyReturnPts, 18);
    c.strokeStyle = 'rgba(255, 186, 73, 0.22)';
    c.lineWidth = 3.2;
    c.stroke();

    for (let k = 0; k < 4; k++) {
      const cx = 190 - k * 145;
      c.beginPath();
      c.moveTo(cx + 5, -209);
      c.lineTo(cx - 4, -204);
      c.lineTo(cx + 5, -199);
      c.strokeStyle = 'rgba(255, 186, 73, 0.36)';
      c.lineWidth = 1.6;
      c.stroke();
    }

    const pipesLit = clamp(
      scopeOutlineLit + pulse(p, p2Asks, p3Arrives + 0.14),
    );
    for (const pyLine of [-18, 20]) {
      c.beginPath();
      c.moveTo(295, pyLine);
      c.lineTo(495, pyLine);
      c.setLineDash(pipesLit > 0.15 ? [] : [8, 8]);
      c.strokeStyle =
        pipesLit > 0.15
          ? pyLine < 0
            ? 'rgba(72, 229, 216, 0.45)'
            : 'rgba(157, 140, 255, 0.50)'
          : 'rgba(155, 196, 232, 0.18)';
      c.lineWidth = pipesLit > 0.15 ? 3.2 : 2;
      c.stroke();
      c.setLineDash([]);
    }

    c.beginPath();
    c.moveTo(438, -210);
    c.lineTo(438, 210);
    c.setLineDash([6, 8]);
    c.strokeStyle = 'rgba(155, 196, 232, 0.22)';
    c.lineWidth = 1.4;
    c.stroke();
    c.setLineDash([]);

    const portOpen = clamp(workerPresence);
    rr(c, 355, -36, 20, 74, 5);
    c.fillStyle = PAL.navyCard;
    c.fill();
    c.strokeStyle =
      scopeBreakFlash > 0.1
        ? PAL.coral
        : portOpen > 0.2
          ? PAL.cyan
          : PAL.chalkDim;
    c.lineWidth = 2;
    c.stroke();

    const gateGap = portOpen * 24;
    c.fillStyle =
      scopeBreakFlash > 0.1
        ? PAL.coral
        : portOpen > 0.2
          ? PAL.cyanDim
          : PAL.chalkDim;
    c.fillRect(360, -32, 10, 32 - gateGap);
    c.fillRect(360, 2 + gateGap, 10, 32 - gateGap);

    {
      const mx = -362;
      const my = -58;
      const mw = 114;
      const mh = 116;

      c.beginPath();
      c.moveTo(px - 16, -34);
      c.lineTo(mx, -22);
      c.lineTo(mx, 22);
      c.lineTo(px - 16, 34);
      c.strokeStyle = PAL.chalkSoft;
      c.lineWidth = 2;
      c.stroke();

      rr(c, mx, my, mw, mh, 12);
      c.fillStyle = PAL.navyCard;
      c.fill();
      c.strokeStyle = PAL.chalkSoft;
      c.lineWidth = 2;
      c.stroke();

      const playDocked = pulse(p, p0Mail - 0.04, p1Update + 0.06);
      const readyDocked = pulse(p, p3Ready + 0.22, p3Update + 0.04);
      const backDocked = pulse(p, p4Back + 0.04, p4Back + 0.16);
      const slotGlow = max(playDocked, readyDocked);

      for (let s = 0; s < 3; s++) {
        const sx = mx + 12 + s * 32;
        rr(c, sx, my + 16, 24, mh - 32, 5);
        c.fillStyle =
          s === 2 && backDocked > 0.2
            ? `rgba(255, 107, 107, ${0.35 * backDocked})`
            : s === 2 && slotGlow > 0.2
              ? `rgba(255, 186, 73, ${0.32 * slotGlow})`
              : 'rgba(7, 19, 38, 0.78)';
        c.fill();
        c.strokeStyle =
          s === 2 && backDocked > 0.2
            ? PAL.coral
            : s === 2 && slotGlow > 0.2
              ? PAL.gold
              : 'rgba(155, 196, 232, 0.26)';
        c.lineWidth = 1.4;
        c.stroke();
      }

      drawLabel(
        c,
        'MAILBOX',
        -305,
        76,
        13,
        PAL.chalkSoft,
        'center',
        'monospace',
      );
    }

    {
      const ux = -145;
      const uy = 0;
      const uPulse = max(
        pulse(p, p1Update - 0.02, p1Loading + 0.02),
        pulse(p, p3Update - 0.04, p3Playing - 0.02),
        pulse(p, p4Back + 0.06, p4CancelEnd + 0.04),
      );
      const isBackUpdate = pulse(p, p4Back + 0.06, p4CancelEnd + 0.04) > 0.2;

      c.save();
      c.translate(ux, uy);

      if (uPulse > 0.02) {
        c.beginPath();
        c.arc(0, 0, 74 + uPulse * 6, 0, TAU);
        c.fillStyle = isBackUpdate
          ? `rgba(255, 107, 107, ${0.14 * uPulse})`
          : `rgba(255, 186, 73, ${0.15 * uPulse})`;
        c.fill();
      }

      c.save();
      c.rotate(-t * 0.14);
      c.beginPath();
      c.arc(0, 0, 64, 0, TAU);
      c.setLineDash([7, 5]);
      c.strokeStyle =
        uPulse > 0.15
          ? isBackUpdate
            ? PAL.coral
            : PAL.gold
          : 'rgba(155, 196, 232, 0.42)';
      c.lineWidth = 1.8;
      c.stroke();
      c.setLineDash([]);
      c.restore();

      drawGear(
        c,
        0,
        0,
        54,
        46,
        16,
        gearStep + t * 0.06,
        uPulse > 0.15
          ? isBackUpdate
            ? PAL.coralHot
            : PAL.goldHot
          : PAL.chalkSoft,
        PAL.navyCard,
        1.8,
      );

      c.beginPath();
      c.arc(0, 0, 38, 0, TAU);
      c.fillStyle = PAL.navyDeep;
      c.fill();
      c.strokeStyle = 'rgba(155, 196, 232, 0.35)';
      c.lineWidth = 1.4;
      c.stroke();

      const armAngle = lerp(-0.52, 0.52, clamp(statePos / 2));
      c.save();
      c.rotate(armAngle);
      c.beginPath();
      c.moveTo(38, -5);
      c.lineTo(66, 0);
      c.lineTo(38, 5);
      c.closePath();
      c.fillStyle = isBackUpdate
        ? PAL.coral
        : cleanLoadingWeight > 0.5
          ? PAL.cyan
          : PAL.gold;
      c.fill();
      c.restore();

      drawLabel(c, 'update', 0, 1, 15.5, PAL.chalk, 'center', 'monospace');
      c.restore();
    }

    {
      const bx = 25;
      const by = -190;
      const bw = 200;
      const bh = 88;
      const active = idleWeight;

      if (active > 0.05) {
        rr(c, bx - 6, by - 6, bw + 12, bh + 12, 16);
        c.fillStyle = `rgba(155, 196, 232, ${0.11 * active})`;
        c.fill();
      }
      rr(c, bx, by, bw, bh, 12);
      c.fillStyle = active > 0.2 ? '#122b4d' : PAL.navyDeep;
      c.fill();
      c.strokeStyle = active > 0.2 ? PAL.chalk : 'rgba(155, 196, 232, 0.30)';
      c.lineWidth = lerp(1.5, 2.5, active);
      c.stroke();

      const gx = bx + 42;
      const gy = by + bh / 2;
      c.beginPath();
      c.arc(gx, gy, 20, 0, TAU);
      c.fillStyle =
        active > 0.2 ? 'rgba(255, 186, 73, 0.16)' : 'rgba(155, 196, 232, 0.07)';
      c.fill();
      c.strokeStyle = active > 0.2 ? PAL.gold : PAL.chalkDim;
      c.lineWidth = 1.6;
      c.stroke();

      c.beginPath();
      c.moveTo(gx - 5, gy - 8);
      c.lineTo(gx + 9, gy);
      c.lineTo(gx - 5, gy + 8);
      c.closePath();
      c.fillStyle = active > 0.2 ? PAL.gold : PAL.chalkDim;
      c.fill();

      const dotR = 4.5 + sin(t * 2.8) * 1 * active;
      c.beginPath();
      c.arc(bx + bw - 22, by + 22, dotR, 0, TAU);
      c.fillStyle = active > 0.2 ? PAL.cyan : 'rgba(155, 196, 232, 0.22)';
      c.fill();

      drawLabel(
        c,
        'Idle',
        bx + 78,
        by + bh / 2,
        20,
        active > 0.2 ? PAL.chalk : PAL.chalkDim,
        'left',
        'Arial',
      );
    }

    {
      const bx = 15;
      const by = -68;
      const bw = 280;
      const bh = 136;
      const active = cleanLoadingWeight;
      const scopeHot = clamp(scopeOutlineLit + scopeBreakFlash);

      if (scopeHot > 0.02 || active > 0.1) {
        rr(c, bx - 10, by - 10, bw + 20, bh + 20, 20);
        c.fillStyle =
          scopeBreakFlash > 0.15
            ? `rgba(255, 107, 107, ${0.2 * scopeBreakFlash})`
            : `rgba(72, 229, 216, ${0.12 * max(active * 0.5, scopeHot)})`;
        c.fill();
      }

      rr(c, bx, by, bw, bh, 14);
      c.fillStyle = active > 0.15 ? '#0b253a' : PAL.navyDeep;
      c.fill();
      c.strokeStyle =
        scopeBreakFlash > 0.15
          ? PAL.coral
          : active > 0.15
            ? PAL.cyan
            : 'rgba(155, 196, 232, 0.28)';
      c.lineWidth = lerp(1.6, 2.8, max(active, scopeHot));
      c.stroke();

      if (scopeHot > 0.02) {
        c.save();
        c.globalAlpha *= scopeHot;
        const expand = scopeBreakFlash * 9;
        rr(
          c,
          bx - 5 - expand,
          by - 5 - expand,
          bw + 10 + expand * 2,
          bh + 10 + expand * 2,
          17,
        );
        c.setLineDash([12, 8]);
        c.lineDashOffset = -t * 34;
        c.strokeStyle = scopeBreakFlash > 0.2 ? PAL.coralHot : PAL.cyanHot;
        c.lineWidth = 2.4;
        c.stroke();
        c.setLineDash([]);

        const pinOffset =
          lerp(14, 0, smoother(scopeOutlineLit)) + scopeBreakFlash * 16;
        const pinCol = scopeBreakFlash > 0.2 ? PAL.coralHot : PAL.cyanHot;
        drawCornerBrackets(
          c,
          bx - 9 - pinOffset,
          by - 9 - pinOffset,
          bw + 18 + pinOffset * 2,
          bh + 18 + pinOffset * 2,
          16,
          pinCol,
          3.2,
        );

        const scopeTagA = max(
          pulse(p, p2Outline - 0.02, p2Service + 0.16),
          pulse(p, p4Disappear - 0.06, p4Scope + 0.16),
        );
        if (scopeTagA > 0.05) {
          c.save();
          c.globalAlpha *= scopeTagA;
          rr(c, bx + bw - 74, by - 22, 62, 20, 5);
          c.fillStyle = scopeBreakFlash > 0.2 ? '#341320' : '#092a38';
          c.fill();
          c.strokeStyle = scopeBreakFlash > 0.2 ? PAL.coral : PAL.cyan;
          c.lineWidth = 1.4;
          c.stroke();
          drawLabel(
            c,
            'scope',
            bx + bw - 43,
            by - 11.5,
            11.5,
            scopeBreakFlash > 0.2 ? PAL.coralHot : PAL.cyanHot,
            'center',
            'monospace',
          );
          c.restore();
        }
        c.restore();
      }

      const wx = 176;
      const wy = 4;
      if (workerPresence > 0.02) {
        const corners = [
          [bx + 12, by + 12],
          [bx + bw - 12, by + 12],
          [bx + bw - 12, by + bh - 12],
          [bx + 12, by + bh - 12],
        ];
        c.save();
        c.strokeStyle =
          scopeBreakFlash > 0.2 ? PAL.coral : 'rgba(72, 229, 216, 0.42)';
        c.lineWidth = 1.4;
        c.setLineDash([4, 4]);
        for (const [cx, cy] of corners) {
          c.beginPath();
          c.moveTo(cx, cy);

          c.lineTo(lerp(cx, wx, workerPresence), lerp(cy, wy, workerPresence));
          c.stroke();
        }
        c.setLineDash([]);
        c.restore();
      }

      drawLabel(
        c,
        'Loading',
        bx + 20,
        by + 24,
        17,
        active > 0.15 ? PAL.cyanHot : PAL.chalkDim,
        'left',
        'Arial',
      );

      if (active > 0.15) {
        c.save();
        c.translate(bx + 54, by + 76);
        c.rotate(t * 2.1);
        c.beginPath();
        c.arc(0, 0, 17, 0, PI * 1.45);
        c.strokeStyle = PAL.cyan;
        c.lineWidth = 2.6;
        c.lineCap = 'round';
        c.stroke();
        c.restore();
      }

      const reqKick = pulse(p, p2Asks - 0.04, p2Asks + 0.1);
      const workerBusy = clamp(
        pulse(p, p2Asks - 0.02, p3Arrives + 0.16) +
          (p >= 4.0 && p < p4CancelEnd ? 0.6 : 0),
      );
      drawWorker(c, wx, wy, t, workerPresence, workerBusy, reqKick);

      const absorbRing = seg(p, p3Arrives + 0.04, p3Arrives + 0.24);
      if (absorbRing > 0.01 && absorbRing < 0.99 && p < 3.9) {
        c.save();
        c.beginPath();
        c.arc(wx, wy, lerp(16, 56, easeOut(absorbRing)), 0, TAU);
        c.strokeStyle = PAL.goldHot;
        c.globalAlpha *= 1 - absorbRing;
        c.lineWidth = lerp(3, 0.8, absorbRing);
        c.stroke();
        c.restore();
      }

      if (workerVanishRing > 0.01 && workerVanishRing < 0.99) {
        c.save();
        const rV = lerp(14, 62, easeOut(workerVanishRing));
        c.beginPath();
        c.arc(wx, wy, rV, 0, TAU);
        c.setLineDash([6, 6]);
        c.strokeStyle = PAL.coralHot;
        c.globalAlpha *= (1 - workerVanishRing) * 0.9;
        c.lineWidth = lerp(3, 0.8, workerVanishRing);
        c.stroke();
        c.setLineDash([]);

        for (let k = 0; k < 6; k++) {
          const a = (k * TAU) / 6 + 0.3;
          const d0 = lerp(10, 44, easeOut(workerVanishRing));
          const d1 = d0 + lerp(10, 2, workerVanishRing);
          c.beginPath();
          c.moveTo(wx + cos(a) * d0, wy + sin(a) * d0);
          c.lineTo(wx + cos(a) * d1, wy + sin(a) * d1);
          c.strokeStyle = PAL.cyanHot;
          c.lineWidth = 2;
          c.stroke();
        }
        c.restore();
      }
    }

    {
      const bx = 25;
      const by = 102;
      const bw = 240;
      const bh = 92;
      const active = playWeight;

      if (active > 0.05) {
        rr(c, bx - 6, by - 6, bw + 12, bh + 12, 16);
        c.fillStyle = `rgba(255, 186, 73, ${0.12 * active})`;
        c.fill();
      }
      rr(c, bx, by, bw, bh, 12);
      c.fillStyle = active > 0.2 ? '#12263e' : PAL.navyDeep;
      c.fill();
      c.strokeStyle = active > 0.2 ? PAL.gold : 'rgba(155, 196, 232, 0.30)';
      c.lineWidth = lerp(1.5, 2.5, active);
      c.stroke();

      drawLabel(
        c,
        'Playing',
        bx + 18,
        by + 22,
        17,
        active > 0.2 ? PAL.goldHot : PAL.chalkDim,
        'left',
        'Arial',
      );

      const reelSpin = active > 0.08 ? t * 3.4 - tRew * 10 : 0.4;
      for (let r = 0; r < 2; r++) {
        const rx = bx + 38 + r * 42;
        const ry = by + 60;
        c.save();
        c.translate(rx, ry);
        c.rotate(reelSpin);
        c.beginPath();
        c.arc(0, 0, 15, 0, TAU);
        c.fillStyle = PAL.navyDeep;
        c.fill();
        c.strokeStyle = active > 0.2 ? PAL.cyan : PAL.chalkDim;
        c.lineWidth = 1.8;
        c.stroke();
        for (let sp = 0; sp < 3; sp++) {
          const a = (sp * TAU) / 3;
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(cos(a) * 12, sin(a) * 12);
          c.strokeStyle = active > 0.2 ? PAL.goldHot : PAL.chalkDim;
          c.lineWidth = 1.8;
          c.stroke();
        }
        c.restore();
      }

      const barX = bx + 106;
      const barW = 116;

      for (let k = 0; k < 10; k++) {
        const eqH =
          active > 0.2 ? 5 + abs(sin(t * 7.2 + k * 0.9)) * 18 * active : 3;
        c.fillStyle =
          active > 0.2
            ? k % 2
              ? PAL.cyan
              : PAL.gold
            : 'rgba(155,196,232,0.18)';
        c.fillRect(barX + k * 11.5, by + 56 - eqH, 6.5, eqH);
      }

      rr(c, barX, by + 67, barW, 8, 4);
      c.fillStyle = 'rgba(7, 19, 38, 0.9)';
      c.fill();
      if (playProgress > 0.01) {
        rr(c, barX, by + 67, max(8, barW * playProgress), 8, 4);
        c.fillStyle = PAL.gold;
        c.fill();
      }

      const finBurst = seg(p, p5Finish - 0.02, p5Finish + 0.24);
      if (finBurst > 0.01 && finBurst < 0.99) {
        c.save();
        c.beginPath();
        c.arc(barX + barW, by + 71, lerp(4, 34, easeOut(finBurst)), 0, TAU);
        c.strokeStyle = PAL.goldHot;
        c.globalAlpha *= 1 - finBurst;
        c.lineWidth = 2.6;
        c.stroke();
        c.restore();
      }
    }

    {
      const sx = 495;
      const sy = -108;
      const sw = 140;
      const sh = 216;
      const srvActive = clamp(
        smoother(seg(p, p2Service - 0.08, p2Service + 0.08)) *
          (1 - smoother(seg(p, p3Arrives + 0.12, p3Update))) +
          pulse(p, 4.04, p4CancelEnd + 0.14) * 0.85,
      );

      if (srvActive > 0.04) {
        chamferRect(c, sx - 8, sy - 8, sw + 16, sh + 16, 18);
        c.fillStyle = `rgba(157, 140, 255, ${0.15 * srvActive})`;
        c.fill();
      }

      chamferRect(c, sx, sy, sw, sh, 14);
      c.fillStyle = srvActive > 0.15 ? PAL.violetFill : '#0a162b';
      c.fill();
      c.strokeStyle =
        srvActive > 0.15 ? PAL.violetSoft : 'rgba(155, 196, 232, 0.28)';
      c.lineWidth = lerp(1.6, 2.5, srvActive);
      c.stroke();

      drawCornerBrackets(
        c,
        sx + 10,
        sy + 10,
        sw - 20,
        sh - 20,
        12,
        srvActive > 0.15 ? PAL.violet : PAL.chalkFaint,
        1.5,
      );

      const spoolRot = srvActive > 0.1 ? t * 3.2 : 0.2;
      for (let k = 0; k < 2; k++) {
        const cy = sy + 64 + k * 74;
        const cx = sx + sw / 2;
        c.save();
        c.translate(cx, cy);
        c.rotate(k === 0 ? spoolRot : -spoolRot);
        c.beginPath();
        c.arc(0, 0, 26, 0, TAU);
        c.fillStyle = PAL.navyDeep;
        c.fill();
        c.strokeStyle =
          srvActive > 0.15 ? PAL.violetSoft : 'rgba(155, 196, 232, 0.26)';
        c.lineWidth = 2;
        c.stroke();

        for (let a = 0; a < 4; a++) {
          const ang = (a * TAU) / 4;
          c.beginPath();
          c.arc(cos(ang) * 13, sin(ang) * 13, 4.2, 0, TAU);
          c.fillStyle =
            srvActive > 0.15 ? PAL.cyan : 'rgba(155, 196, 232, 0.2)';
          c.fill();
        }
        c.beginPath();
        c.arc(0, 0, 5, 0, TAU);
        c.fillStyle = srvActive > 0.15 ? PAL.violetSoft : PAL.chalkDim;
        c.fill();
        c.restore();
      }

      rr(c, sx + 26, sy + sh - 26, sw - 52, 7, 3.5);
      c.fillStyle = srvActive > 0.15 ? PAL.cyan : 'rgba(155, 196, 232, 0.16)';
      c.fill();

      drawLabel(
        c,
        'SERVICE',
        sx + sw / 2,
        sy + sh + 22,
        13.5,
        srvActive > 0.15 ? PAL.violetSoft : PAL.chalkDim,
        'center',
        'monospace',
      );
    }

    if (p >= p0Follow && p <= p1Loading + 0.04) {
      const toMailPts = [
        [0, 0],
        [-95, 78],
        [-385, 78],
        [-438, 0],
        [-305, 0],
      ];
      if (p < p1Update) {
        const f = smoother(seg(p, p0Follow, p0Mail));
        const pos = evalRoundedPath(toMailPts, f);
        drawPathTrail(
          c,
          (s) => evalRoundedPath(toMailPts, s),
          f,
          0.26,
          PAL.gold,
          4,
        );
        const dockBounce =
          f >= 0.98 ? 1 + pulse(p, p0Mail - 0.02, p0Mail + 0.1) * 0.08 : 1;
        drawMessageEnvelope(
          c,
          pos.x,
          pos.y,
          'Play',
          dockBounce,
          sin(f * PI) * -0.08,
          1,
          f > 0.22,
        );
      } else {
        const f = smoother(seg(p, p1Update, p1Loading - 0.04));
        const x = lerp(-305, -145, f);
        const fadeOut = 1 - smoother(seg(f, 0.72, 1.0));
        drawMessageEnvelope(
          c,
          x,
          0,
          'Play',
          lerp(1, 0.55, f),
          0,
          fadeOut,
          fadeOut > 0.4,
        );
      }
    }

    {
      const reqT = smoother(seg(p, p2Asks - 0.02, p2Service + 0.04));
      if (reqT > 0.01 && reqT < 0.99) {
        const rx = lerp(225, 495, reqT);
        const ry = -18;

        c.beginPath();
        c.moveTo(max(225, rx - 88), ry);
        c.lineTo(rx, ry);
        c.strokeStyle = PAL.cyan;
        c.lineWidth = 4;
        c.lineCap = 'round';
        c.stroke();

        c.save();
        c.translate(rx, ry);
        c.beginPath();
        c.moveTo(14, 0);
        c.lineTo(-10, -9);
        c.lineTo(-5, 0);
        c.lineTo(-10, 9);
        c.closePath();
        c.fillStyle = PAL.cyanHot;
        c.fill();
        c.restore();
      }
    }

    {
      const fileT = smoother(seg(p, 2.94, p3Arrives + 0.14));
      if (fileT > 0.01 && fileT < 0.99 && p < 3.95) {
        const fx = lerp(495, 212, fileT);
        const fy = 20;
        const fadeEnd = 1 - smoother(seg(fileT, 0.85, 1.0));
        c.beginPath();
        c.moveTo(min(495, fx + 74), fy);
        c.lineTo(fx, fy);
        c.strokeStyle = PAL.violetSoft;
        c.lineWidth = 3.6;
        c.stroke();
        drawFilmCartridge(
          c,
          fx,
          fy,
          lerp(0.9, 1.05, sin(fileT * PI)),
          fadeEnd,
          1,
        );
      }
    }

    {
      const readyLoopPts = [
        [260, -68],
        [260, -204],
        [-305, -204],
        [-305, 0],
        [-145, 0],
      ];
      if (p >= p3Ready - 0.04 && p <= p3Playing + 0.02) {
        const f = smoother(seg(p, p3Ready - 0.04, p3Update + 0.1));
        const pos = evalRoundedPath(readyLoopPts, f);
        drawPathTrail(
          c,
          (s) => evalRoundedPath(readyLoopPts, s),
          f,
          0.24,
          PAL.goldHot,
          4.2,
        );
        const fadeEnd = 1 - smoother(seg(f, 0.88, 1.0));
        drawMessageEnvelope(
          c,
          pos.x,
          pos.y,
          'Ready',
          lerp(0.82, 1.0, min(1, f * 4)),
          0,
          fadeEnd,
          fadeEnd > 0.4,
        );
      } else if (p >= 4.0 && p <= p4RewEnd) {
        const f = 1 - smoother(seg(p, 4.0, p4RewEnd));
        const pos = evalRoundedPath(readyLoopPts, f);
        drawMessageEnvelope(
          c,
          pos.x,
          pos.y,
          'Ready',
          0.85,
          0,
          rewFx * 0.72,
          false,
        );
      }
    }

    if (p >= 4.02 && p <= p4Scope + 0.18) {
      const rewPull = smoother(seg(p, 4.02, p4RewEnd));
      const creep = smoother(seg(p, p4RewEnd, p4Disappear + 0.14));
      const fx = p < p4RewEnd ? lerp(250, 482, rewPull) : lerp(482, 384, creep);
      const hitDissolve = seg(p, p4Disappear + 0.08, p4Scope + 0.08);
      if (hitDissolve < 0.98) {
        drawFilmCartridge(
          c,
          fx,
          20,
          1 - hitDissolve * 0.45,
          1 - hitDissolve,
          1 - hitDissolve,
        );
      }

      if (hitDissolve > 0.02 && hitDissolve < 0.99) {
        c.save();
        for (let k = 0; k < 8; k++) {
          const a = -PI * 0.65 + (k / 7) * PI * 1.3;
          const dist = lerp(6, 42, easeOut(hitDissolve));
          const sx = 382 + cos(a) * dist;
          const sy = 20 + sin(a) * dist;
          c.beginPath();
          c.arc(sx, sy, lerp(3.4, 0.8, hitDissolve), 0, TAU);
          c.fillStyle = k % 2 ? PAL.violetSoft : PAL.coralHot;
          c.globalAlpha *= 1 - hitDissolve;
          c.fill();
        }
        c.restore();
      }
    }

    if (p >= p4Back - 0.08 && p <= p4CancelEnd + 0.08) {
      const backRip = seg(p, p4Back - 0.08, p4Back + 0.14);
      if (backRip > 0 && backRip < 1) {
        c.save();
        c.beginPath();
        c.arc(-452, 0, lerp(10, 56, easeOut(backRip)), 0, TAU);
        c.strokeStyle = PAL.coral;
        c.globalAlpha *= 1 - backRip;
        c.lineWidth = 3;
        c.stroke();
        c.restore();
      }

      const bT = smoother(seg(p, p4Back - 0.02, p4CancelEnd + 0.02));
      const bx = lerp(-452, -145, bT);
      const fadeEnd = 1 - smoother(seg(bT, 0.82, 1.0));
      c.beginPath();
      c.moveTo(max(-452, bx - 72), 0);
      c.lineTo(bx, 0);
      c.strokeStyle = PAL.coral;
      c.lineWidth = 4;
      c.stroke();
      drawMessageEnvelope(
        c,
        bx,
        0,
        'Back',
        lerp(0.85, 1.0, min(1, bT * 4)),
        0,
        fadeEnd,
        fadeEnd > 0.35,
      );
    }

    if (p >= p5Finish + 0.02 && p <= p6Next + 0.04) {
      const emitPts = [
        [265, 148],
        [332, 148],
        [332, -264],
        [-145, -264],
        [-145, -325],
      ];
      const f = smoother(seg(p, p5Finish + 0.04, p5Parent + 0.06));
      const pos = evalRoundedPath(emitPts, f);
      const fadeEnd = 1 - smoother(seg(f, 0.9, 1.0));
      drawMessageEnvelope(
        c,
        pos.x,
        pos.y,
        'Finished',
        1.05,
        0,
        fadeEnd * courseReveal,
        fadeEnd > 0.4,
      );
    }

    c.restore();
  }

  if (p < p0Follow) {
    const tapPress = pulse(p, p0Tap - 0.03, p0Tap + 0.14);
    const tapRipple = seg(p, p0Tap, p0Tap + 0.34);
    const fold = smoother(seg(p, p0Fold - 0.08, p0Follow - 0.01));
    const housingOpen = smoother(seg(p, p0Fold - 0.04, p0Follow));

    drawHeroPlayButton(c, 0, 0, {
      t,
      alpha: 1,
      tapPress,
      tapRipple,
      fold,
      housingOpen,
      lessonNum: 1,
      showPips: false,
      snapshotScan: 1,
    });
  }

  if (p >= p6View - 0.06) {
    const snapIn = smoother(seg(p, p6View - 0.04, p6Play + 0.06));
    const scanPos = smoother(seg(p, p6View - 0.02, p6Play - 0.02));
    const scanTop = -92;
    const scanH = 184;
    const sy = scanTop + scanH * scanPos;

    c.save();
    if (scanPos < 0.99) {
      c.beginPath();
      c.rect(-180, scanTop, 360, max(0, scanH * scanPos));
      c.clip();
    }
    drawHeroPlayButton(c, 0, 0, {
      t,
      alpha: snapIn,
      tapPress: 0,
      tapRipple: seg(p, p6Play + 0.06, p6Play + 0.28),
      fold: 0,
      housingOpen: 0,
      lessonNum: 2,
      showPips: true,
      snapshotScan: snapIn,
    });
    c.restore();

    const scanBeamAlpha = pulse(p, p6View - 0.02, p6Play + 0.02);
    if (scanBeamAlpha > 0.01) {
      c.save();
      const fw = 270;
      const grad = c.createLinearGradient(0, sy - 38, 0, sy + 6);
      grad.addColorStop(0, 'rgba(72, 229, 216, 0)');
      grad.addColorStop(1, `rgba(72, 229, 216, ${0.32 * scanBeamAlpha})`);
      c.fillStyle = grad;
      c.fillRect(-fw / 2, sy - 38, fw, 38);

      c.beginPath();
      c.moveTo(-fw / 2 - 12, sy);
      c.lineTo(fw / 2 + 12, sy);
      c.strokeStyle = `rgba(185, 255, 248, ${0.9 * scanBeamAlpha})`;
      c.lineWidth = 2.4;
      c.stroke();
      c.restore();
    }
  }

  c.restore();

  if (rewFx > 0.02) {
    c.save();
    c.globalAlpha = rewFx * 0.85;

    c.fillStyle = 'rgba(185, 255, 248, 0.04)';
    for (let y = 0; y < H; y += 16) {
      c.fillRect(0, y + ((t * 180) % 16), W, 2);
    }

    c.translate(W * 0.5, 76);
    rr(c, -42, -22, 84, 44, 22);
    c.fillStyle = 'rgba(7, 19, 38, 0.84)';
    c.fill();
    c.strokeStyle = PAL.cyan;
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = PAL.cyanHot;
    for (const ox of [-10, 10]) {
      c.beginPath();
      c.moveTo(ox + 8, -10);
      c.lineTo(ox - 10, 0);
      c.lineTo(ox + 8, 10);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  c.save();
  drawCornerBrackets(
    c,
    22,
    22,
    W - 44,
    H - 44,
    18,
    'rgba(155, 196, 232, 0.16)',
    1.5,
  );
  c.restore();
}

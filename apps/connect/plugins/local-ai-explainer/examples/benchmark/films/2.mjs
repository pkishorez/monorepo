const PI = Math.PI;
const TAU = PI * 2;
const { sin, cos, abs, min, max, pow, exp, floor } = Math;

const clamp = (x, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
const lerp = (a, b, t) => a + (b - a) * t;
const remap = (x, a, b) => clamp((x - a) / (b - a));
const smooth = (x) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};
const smoother = (x) => {
  const t = clamp(x);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
const easeOutCubic = (x) => 1 - pow(1 - clamp(x), 3);
const easeInOutCubic = (x) => {
  const t = clamp(x);
  return t < 0.5 ? 4 * t * t * t : 1 - pow(-2 * t + 2, 3) / 2;
};
const easeOutBack = (x, s = 1.45) => {
  const t = clamp(x) - 1;
  return 1 + (s + 1) * t * t * t + s * t * t;
};
const dampedWave = (t, freq, decay) =>
  t <= 0 ? 0 : sin(t * freq) * exp(-t * decay);

function mixRGB(a, b, t) {
  const k = clamp(t);
  return (
    'rgb(' +
    Math.round(lerp(a[0], b[0], k)) +
    ',' +
    Math.round(lerp(a[1], b[1], k)) +
    ',' +
    Math.round(lerp(a[2], b[2], k)) +
    ')'
  );
}

function flowTime(p, a, b, ramp = 0.07) {
  const w = min(ramp, (b - a) * 0.45);
  if (p <= a) return p;
  if (p < a + w) {
    const s = (p - a) / w;
    return a + w * (s - 0.5 * s * s);
  }
  if (p <= b - w) return a + 0.5 * w;
  if (p < b) {
    const s = (p - (b - w)) / w;
    return a + 0.5 * w + 0.5 * w * s * s;
  }
  return a + w + (p - b);
}

function pulseIntegral(p, a, b, ramp = 0.08) {
  const w = min(ramp, (b - a) * 0.45);
  if (p <= a) return 0;
  if (p < a + w) {
    const s = (p - a) / w;
    return 0.5 * w * s * s;
  }
  const midStart = a + w;
  const midEnd = b - w;
  const midArea = max(0, midEnd - midStart);
  if (p <= midEnd) return 0.5 * w + (p - midStart);
  if (p < b) {
    const s = (p - midEnd) / w;
    return 0.5 * w + midArea + w * (s - 0.5 * s * s);
  }
  return w + midArea;
}

function wordU(words, scenes, duration, lineIdx, target, fallbackU, occ = 0) {
  if (!words || !words.length || !scenes || !scenes[lineIdx]) return fallbackU;
  let totalF = 0;
  let startF = 0;
  for (let k = 0; k < scenes.length; k++) {
    const f = scenes[k].frames || 0;
    if (k < lineIdx) startF += f;
    totalF += f;
  }
  const durF = scenes[lineIdx].frames || 0;
  if (totalF <= 0 || durF <= 0) return fallbackU;
  const spf = duration > 0 ? duration / totalF : 1 / 60;
  const lineStart = startF * spf;
  const lineDur = durF * spf;
  let seen = 0;
  const want = target.toLowerCase();
  for (let k = 0; k < words.length; k++) {
    const entry = words[k];
    if (!entry || entry[2] !== lineIdx) continue;
    const clean = String(entry[1] || '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    if (clean === want) {
      if (seen === occ)
        return clamp((entry[0] - lineStart) / lineDur, 0.02, 0.96);
      seen++;
    }
  }
  return fallbackU;
}

function rrect(c, x, y, w, h, r = 0) {
  const rr = min(max(0, r), abs(w) * 0.5, abs(h) * 0.5);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.lineTo(x + w - rr, y);
  if (rr > 0) c.quadraticCurveTo(x + w, y, x + w, y + rr);
  c.lineTo(x + w, y + h - rr);
  if (rr > 0) c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  c.lineTo(x + rr, y + h);
  if (rr > 0) c.quadraticCurveTo(x, y + h, x, y + h - rr);
  c.lineTo(x, y + rr);
  if (rr > 0) c.quadraticCurveTo(x, y, x + rr, y);
  c.closePath();
}

function fillRRect(c, x, y, w, h, r, fill) {
  rrect(c, x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}

function strokeRRect(c, x, y, w, h, r, stroke, lw = 2) {
  rrect(c, x, y, w, h, r);
  c.strokeStyle = stroke;
  c.lineWidth = lw;
  c.stroke();
}

function fillCircle(c, x, y, r, fill) {
  if (r <= 0.1) return;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = fill;
  c.fill();
}

function worldToScreen(wx, wy, camX, camY, camZoom, camTilt) {
  const dx = (wx - camX) * camZoom;
  const dy = (wy - camY) * camZoom;
  const ct = cos(camTilt);
  const st = sin(camTilt);
  return [640 + dx * ct - dy * st, 360 + dx * st + dy * ct];
}

function sampleTrack(keys, p) {
  if (p <= keys[0][0]) return keys[0].slice(1);
  const last = keys[keys.length - 1];
  if (p >= last[0]) return last.slice(1);
  for (let k = 0; k < keys.length - 1; k++) {
    const a = keys[k];
    const b = keys[k + 1];
    if (p >= a[0] && p <= b[0]) {
      const s = smoother((p - a[0]) / max(0.0001, b[0] - a[0]));
      const out = [];
      for (let m = 1; m < a.length; m++) out.push(lerp(a[m], b[m], s));
      return out;
    }
  }
  return last.slice(1);
}

function drawBean(c, x, y, rx, ry, rot, fill = '#4A2616', cleft = '#231008') {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.beginPath();
  c.ellipse(0, 0, rx, ry, 0, 0, TAU);
  c.fillStyle = fill;
  c.fill();

  c.beginPath();
  c.ellipse(-rx * 0.28, -ry * 0.25, rx * 0.36, ry * 0.22, -0.3, 0, TAU);
  c.fillStyle = 'rgba(255,220,185,0.22)';
  c.fill();

  c.beginPath();
  c.moveTo(-rx * 0.72, 0);
  c.bezierCurveTo(-rx * 0.25, -ry * 0.34, rx * 0.25, ry * 0.34, rx * 0.72, 0);
  c.strokeStyle = cleft;
  c.lineWidth = max(1.2, ry * 0.22);
  c.lineCap = 'round';
  c.stroke();
  c.restore();
}

function drawGear(
  c,
  cx,
  cy,
  outerR,
  innerR,
  teeth,
  angle,
  fill,
  rimColor,
  brokenTooth = -1,
) {
  c.save();
  c.translate(cx, cy);
  c.rotate(angle);
  c.beginPath();
  const step = TAU / teeth;
  for (let k = 0; k < teeth; k++) {
    const a0 = k * step;
    const a1 = a0 + step * 0.18;
    const a2 = a0 + step * 0.42;
    const a3 = a0 + step * 0.62;
    const tipR = k === brokenTooth ? innerR + (outerR - innerR) * 0.22 : outerR;
    if (k === 0) c.moveTo(cos(a0) * innerR, sin(a0) * innerR);
    else c.lineTo(cos(a0) * innerR, sin(a0) * innerR);
    c.lineTo(cos(a1) * tipR, sin(a1) * tipR);
    c.lineTo(cos(a2) * tipR, sin(a2) * tipR);
    c.lineTo(cos(a3) * innerR, sin(a3) * innerR);
  }
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = rimColor;
  c.lineWidth = 2;
  c.stroke();

  fillCircle(c, 0, 0, innerR * 0.62, '#7D511E');
  fillCircle(c, 0, 0, innerR * 0.5, fill);
  for (let s = 0; s < 4; s++) {
    const a = (s * PI) / 2;
    fillCircle(
      c,
      cos(a) * innerR * 0.36,
      sin(a) * innerR * 0.36,
      innerR * 0.11,
      '#2D1F17',
    );
  }
  fillCircle(c, 0, 0, innerR * 0.2, '#3B2C24');
  fillCircle(c, 0, 0, innerR * 0.09, '#F3CE85');
  c.restore();
}

function drawSteam(c, x, y, phase, intensity, color = 'rgba(255,249,238,') {
  if (intensity <= 0.01) return;
  c.save();
  for (let s = 0; s < 3; s++) {
    const localP = (phase * 0.42 + s * 0.33) % 1;
    const alpha = sin(localP * PI) * 0.42 * intensity;
    if (alpha <= 0.01) continue;
    const ox = (s - 1) * 18;
    const rise = localP * 92;
    c.beginPath();
    c.moveTo(x + ox, y - localP * 14);
    for (let k = 1; k <= 10; k++) {
      const f = k / 10;
      const wy = y - localP * 14 - f * (48 + rise * 0.45);
      const wx =
        x + ox + sin(f * 5.2 - phase * 2.2 + s * 2.1) * (5 + f * 12) + f * 10;
      c.lineTo(wx, wy);
    }
    c.strokeStyle = color + alpha.toFixed(3) + ')';
    c.lineWidth = 4.5 - localP * 2;
    c.lineCap = 'round';
    c.stroke();
  }
  c.restore();
}

function drawCafeStage(c, freezeAmt, flowT, bellBounce, railAlpha = 1) {
  const wallGrad = c.createLinearGradient(0, -400, 0, 560);
  wallGrad.addColorStop(
    0,
    mixRGB([246, 236, 215], [40, 50, 58], freezeAmt * 0.72),
  );
  wallGrad.addColorStop(
    0.65,
    mixRGB([236, 218, 187], [30, 39, 47], freezeAmt * 0.76),
  );
  wallGrad.addColorStop(
    1,
    mixRGB([224, 200, 165], [24, 33, 41], freezeAmt * 0.78),
  );
  c.fillStyle = wallGrad;
  c.fillRect(-700, -500, 2700, 1100);

  const tileH = 44;
  const tileW = 104;
  c.save();
  c.strokeStyle =
    freezeAmt > 0.02
      ? 'rgba(130, 178, 194, ' + (0.08 + freezeAmt * 0.07).toFixed(3) + ')'
      : 'rgba(176, 146, 110, 0.24)';
  c.lineWidth = 1.5;
  for (let row = 0; row < 9; row++) {
    const y = 172 + row * tileH;
    c.beginPath();
    c.moveTo(-600, y);
    c.lineTo(1900, y);
    c.stroke();
    const offset = (row % 2) * (tileW * 0.5);
    for (let x = -520 + offset; x < 1850; x += tileW) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x, y + tileH);
      c.stroke();
    }
  }
  c.restore();

  fillRRect(
    c,
    -650,
    162,
    2600,
    12,
    0,
    mixRGB([206, 172, 130], [58, 76, 86], freezeAmt * 0.7),
  );
  fillRRect(
    c,
    -650,
    172,
    2600,
    3,
    0,
    mixRGB([164, 126, 86], [34, 48, 56], freezeAmt * 0.7),
  );

  if (freezeAmt < 0.96) {
    const sunAlpha = (1 - freezeAmt) * 0.24;
    c.save();
    for (let b = 0; b < 3; b++) {
      const bx = 90 + b * 360 + sin(flowT * 0.14 + b) * 18;
      const bw = 130 + b * 38;
      c.beginPath();
      c.moveTo(bx - 160, -400);
      c.lineTo(bx + bw - 160, -400);
      c.lineTo(bx + bw + 310, 760);
      c.lineTo(bx + 310, 760);
      c.closePath();
      c.fillStyle =
        'rgba(255, 248, 224, ' +
        (sunAlpha * (b === 1 ? 1 : 0.65)).toFixed(3) +
        ')';
      c.fill();
    }

    for (let m = 0; m < 16; m++) {
      const mx = 140 + ((m * 173 + flowT * 11 * (m % 2 ? 1 : -0.6)) % 1060);
      const my = 70 + ((m * 97 + sin(flowT * 0.7 + m * 1.9) * 22) % 410);
      const mr = 1.6 + (m % 3) * 0.9;
      fillCircle(
        c,
        mx,
        my,
        mr,
        'rgba(255, 246, 215, ' + (0.42 * (1 - freezeAmt)).toFixed(3) + ')',
      );
    }
    c.restore();
  }

  if (freezeAmt > 0.01) {
    c.save();
    c.strokeStyle =
      'rgba(130, 195, 210, ' + (freezeAmt * 0.14).toFixed(3) + ')';
    c.lineWidth = 1;
    for (let x = -200; x <= 1520; x += 64) {
      c.beginPath();
      c.moveTo(x, -300);
      c.lineTo(x, 760);
      c.stroke();
    }
    for (let y = -200; y <= 760; y += 64) {
      c.beginPath();
      c.moveTo(-200, y);
      c.lineTo(1520, y);
      c.stroke();
    }
    c.restore();
  }

  if (railAlpha > 0.01) {
    c.save();
    c.globalAlpha = railAlpha;
    const ry = 122;

    fillRRect(c, 160, ry + 13, 980, 7, 3, 'rgba(54,34,18,0.16)');

    for (const bx of [210, 640, 1080]) {
      fillRRect(c, bx - 7, ry - 18, 14, 24, 3, '#8F6024');
      fillCircle(c, bx, ry - 11, 3.2, '#E9C174');
    }

    const railGrad = c.createLinearGradient(0, ry - 7, 0, ry + 11);
    railGrad.addColorStop(0, '#F5D48E');
    railGrad.addColorStop(0.45, '#C9903F');
    railGrad.addColorStop(1, '#7D501B');
    fillRRect(c, 150, ry - 7, 1000, 18, 5, railGrad);
    fillRRect(c, 150, ry + 3, 1000, 4, 0, '#573611');

    for (let k = 0; k < 2; k++) {
      const tx = 965 + k * 76;
      const sway = sin(flowT * 0.9 + k * 2.1) * 0.016;
      c.save();
      c.translate(tx, ry + 6);
      c.rotate(sway);
      fillRRect(c, -26, 2, 52, 66, 3, 'rgba(65,42,24,0.14)');
      fillRRect(
        c,
        -28,
        0,
        52,
        64,
        3,
        mixRGB([246, 236, 214], [75, 88, 96], freezeAmt * 0.65),
      );
      fillRRect(c, -18, 15, 28, 3, 1.5, 'rgba(70,50,38,0.22)');
      fillRRect(c, -18, 25, 34, 3, 1.5, 'rgba(70,50,38,0.16)');
      fillRRect(c, -18, 35, 22, 3, 1.5, 'rgba(70,50,38,0.16)');
      c.restore();
    }
    c.restore();
  }

  const counterTopY = 530;
  const topGrad = c.createLinearGradient(0, counterTopY, 0, counterTopY + 34);
  topGrad.addColorStop(
    0,
    mixRGB([205, 147, 97], [60, 72, 78], freezeAmt * 0.65),
  );
  topGrad.addColorStop(
    0.45,
    mixRGB([184, 122, 74], [48, 60, 67], freezeAmt * 0.68),
  );
  topGrad.addColorStop(
    1,
    mixRGB([148, 91, 51], [36, 46, 53], freezeAmt * 0.72),
  );
  c.fillStyle = topGrad;
  c.fillRect(-700, counterTopY, 2700, 34);

  c.strokeStyle =
    'rgba(92, 50, 22, ' + (0.22 * (1 - freezeAmt * 0.5)).toFixed(3) + ')';
  c.lineWidth = 1.5;
  for (let g = 0; g < 6; g++) {
    const gy = counterTopY + 6 + g * 5;
    c.beginPath();
    c.moveTo(-600, gy);
    c.quadraticCurveTo(320, gy + sin(g * 1.7) * 3, 1850, gy);
    c.stroke();
  }

  c.fillStyle =
    'rgba(255, 232, 198, ' + (0.35 * (1 - freezeAmt * 0.6)).toFixed(3) + ')';
  c.fillRect(-700, counterTopY, 2700, 3);

  const lowerGrad = c.createLinearGradient(0, counterTopY + 34, 0, 1100);
  lowerGrad.addColorStop(
    0,
    mixRGB([104, 61, 35], [22, 31, 38], freezeAmt * 0.75),
  );
  lowerGrad.addColorStop(
    1,
    mixRGB([68, 38, 21], [15, 22, 28], freezeAmt * 0.8),
  );
  c.fillStyle = lowerGrad;
  c.fillRect(-700, counterTopY + 34, 2700, 620);

  c.fillStyle = 'rgba(22, 12, 6, 0.32)';
  c.fillRect(-700, counterTopY + 34, 2700, 12);

  const bx = 1075;
  const by = counterTopY;
  c.save();
  c.translate(bx, by);
  const bScaleY = 1 - bellBounce * 0.14;
  const bScaleX = 1 + bellBounce * 0.1;
  c.scale(bScaleX, bScaleY);

  c.beginPath();
  c.ellipse(0, 2, 32, 6, 0, 0, TAU);
  c.fillStyle = 'rgba(42,22,10,0.28)';
  c.fill();

  fillRRect(c, -28, -8, 56, 9, 4, '#3B2316');

  const domeG = c.createLinearGradient(-22, -32, 24, -8);
  domeG.addColorStop(0, '#F8DC99');
  domeG.addColorStop(0.5, '#C9903C');
  domeG.addColorStop(1, '#7D501B');
  c.beginPath();
  c.arc(0, -8, 24, PI, 0);
  c.closePath();
  c.fillStyle = domeG;
  c.fill();

  c.beginPath();
  c.arc(-7, -19, 6, PI * 1.1, PI * 1.7);
  c.strokeStyle = 'rgba(255,250,235,0.65)';
  c.lineWidth = 3;
  c.lineCap = 'round';
  c.stroke();

  fillRRect(c, -5, -38 + bellBounce * 4, 10, 7, 3, '#E8C072');
  c.restore();

  if (bellBounce > 0.02) {
    c.save();
    for (let r = 0; r < 2; r++) {
      const prog = clamp(1 - bellBounce + r * 0.25);
      const rad = 28 + prog * 68;
      const al = (1 - prog) * 0.55 * bellBounce;
      c.beginPath();
      c.arc(bx, by - 22, rad, PI * 1.12, PI * 1.88);
      c.strokeStyle = 'rgba(229, 173, 76, ' + al.toFixed(3) + ')';
      c.lineWidth = 2.5;
      c.stroke();
    }
    c.restore();
  }
}

function drawOrderTicket(
  c,
  {
    x,
    y,
    scale = 1,
    rot = 0,
    alpha = 1,
    showClip = true,
    writeProg = 0,
    effectStamp = 0,
    checkSeal = 0,
    swirlHighlight = 0,
  },
) {
  if (alpha <= 0.01 || scale <= 0.01) return;
  c.save();
  c.globalAlpha = alpha;
  c.translate(x, y);
  c.rotate(rot);
  c.scale(scale, scale);

  const W = 236;
  const H = 304;
  const hw = W / 2;
  const hh = H / 2;

  fillRRect(c, -hw + 9, -hh + 12, W, H, 8, 'rgba(54, 34, 20, 0.20)');

  c.beginPath();
  c.moveTo(-hw + 8, -hh);
  const teeth = 14;
  for (let k = 0; k < teeth; k++) {
    const xMid = lerp(-hw + 8, hw - 8, (k + 0.5) / teeth);
    const x1 = lerp(-hw + 8, hw - 8, (k + 1) / teeth);
    c.lineTo(xMid, -hh - 5);
    c.lineTo(x1, -hh);
  }
  c.quadraticCurveTo(hw, -hh, hw, -hh + 8);
  c.lineTo(hw, hh - 10);
  c.quadraticCurveTo(hw, hh, hw - 10, hh);
  c.lineTo(-hw + 10, hh);
  c.quadraticCurveTo(-hw, hh, -hw, hh - 10);
  c.lineTo(-hw, -hh + 8);
  c.quadraticCurveTo(-hw, -hh, -hw + 8, -hh);
  c.closePath();

  const paperG = c.createLinearGradient(-hw, -hh, hw, hh);
  paperG.addColorStop(0, '#FFFDF7');
  paperG.addColorStop(0.6, '#FBF3E2');
  paperG.addColorStop(1, '#F1E2C6');
  c.fillStyle = paperG;
  c.fill();
  c.strokeStyle = '#D5BE9A';
  c.lineWidth = 1.6;
  c.stroke();

  strokeRRect(
    c,
    -hw + 12,
    -hh + 14,
    W - 24,
    H - 28,
    4,
    'rgba(148, 108, 72, 0.28)',
    1.2,
  );

  if (showClip) {
    fillRRect(c, -28, -hh - 14, 56, 26, 6, '#8F5E24');
    fillRRect(c, -25, -hh - 12, 50, 22, 5, '#D7A14B');
    fillRRect(c, -18, -hh - 8, 36, 7, 3, '#F6D78F');
    fillCircle(c, 0, -hh + 3, 4.2, '#4A2E11');
  }

  c.fillStyle = '#3A2319';
  c.font = 'bold 21px Georgia';
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText('#07', -hw + 24, -hh + 42);

  if (effectStamp > 0.01) {
    c.save();
    c.translate(hw - 62, -hh + 41);
    const stS = easeOutBack(effectStamp, 1.3);
    c.scale(stS, stS);
    c.rotate(-0.06);
    fillRRect(c, -40, -14, 80, 28, 6, 'rgba(30, 90, 72, 0.13)');
    strokeRRect(c, -40, -14, 80, 28, 6, '#1F6A52', 2);
    c.fillStyle = '#1B5A45';
    c.font = 'bold 15px monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('Effect', 0, 1);
    c.restore();
  }

  c.save();
  c.translate(0, -hh + 96);
  const crestR = 28;
  fillCircle(c, 0, 0, crestR, swirlHighlight > 0 ? '#8C4E29' : '#EFE1C6');
  c.strokeStyle = '#6E3B20';
  c.lineWidth = 2.2;
  c.beginPath();
  c.arc(0, 0, crestR, 0, TAU);
  c.stroke();

  c.beginPath();
  for (let k = 0; k <= 34; k++) {
    const f = k / 34;
    const ang = f * PI * 3.2 - PI * 0.4;
    const rad = f * (crestR - 6);
    const sx = cos(ang) * rad;
    const sy = sin(ang) * rad;
    if (k === 0) c.moveTo(sx, sy);
    else c.lineTo(sx, sy);
  }
  c.strokeStyle = swirlHighlight > 0 ? '#FFF7EA' : '#5E321B';
  c.lineWidth = 2.6;
  c.lineCap = 'round';
  c.stroke();
  c.restore();

  c.fillStyle = '#6E4B35';
  c.font = 'bold 11px Georgia';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('CAPPUCCINO', 0, -hh + 132);

  for (let d = 0; d < 17; d++) {
    fillCircle(c, -hw + 24 + d * 11.7, -hh + 144, 1.4, '#C5AE8D');
  }

  const steps = [
    { label: 'grind', col: '#6B3E26' },
    { label: 'brew', col: '#B85231' },
    { label: 'steam', col: '#2D6D5B' },
  ];
  for (let s = 0; s < 3; s++) {
    const sy = -hh + 170 + s * 38;
    const lineP = clamp((writeProg - s * 0.28) / 0.34);

    fillRRect(c, -hw + 24, sy + 15, W - 48, 1.4, 1, 'rgba(148,116,86,0.28)');

    if (lineP > 0.01) {
      c.save();
      c.globalAlpha *= smooth(lineP * 1.4);

      const ix = -hw + 42;
      if (s === 0) {
        drawBean(c, ix, sy, 8.5, 6, -0.4, '#5A2E1A', '#FFF8EC');
      } else if (s === 1) {
        c.beginPath();
        c.moveTo(ix, sy - 9);
        c.bezierCurveTo(ix + 8, sy, ix + 7, sy + 9, ix, sy + 9);
        c.bezierCurveTo(ix - 7, sy + 9, ix - 8, sy, ix, sy - 9);
        c.fillStyle = '#B85231';
        c.fill();
      } else {
        c.beginPath();
        c.arc(ix, sy, 7.5, 0.3, TAU - 0.5);
        c.strokeStyle = '#2A6B58';
        c.lineWidth = 2.4;
        c.lineCap = 'round';
        c.stroke();
      }

      c.save();
      c.beginPath();
      c.rect(-hw + 56, sy - 16, (W - 90) * easeOutCubic(lineP), 32);
      c.clip();
      c.fillStyle = '#2E1E17';
      c.font = 'bold 20px monospace';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(steps[s].label, -hw + 62, sy + 1);

      fillRRect(c, 36, sy - 2, 46, 3.2, 1.6, steps[s].col);
      c.restore();
      c.restore();
    }
  }

  if (checkSeal > 0.01) {
    c.save();
    c.translate(hw - 46, hh - 46);
    const sc = easeOutBack(checkSeal, 1.6);
    c.scale(sc, sc);
    c.rotate(-0.14);
    fillCircle(c, 2, 3, 27, 'rgba(30, 50, 42, 0.22)');
    fillCircle(c, 0, 0, 26, '#237A5C');
    c.strokeStyle = '#E8C072';
    c.lineWidth = 2.4;
    c.beginPath();
    c.arc(0, 0, 21.5, 0, TAU);
    c.stroke();

    c.beginPath();
    c.moveTo(-9, 1);
    c.lineTo(-2, 8);
    c.lineTo(11, -7);
    c.strokeStyle = '#FFF9EC';
    c.lineWidth = 4.2;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.stroke();
    c.restore();
  }

  c.restore();
}

function drawFountainPen(c, tipX, tipY, angle, alpha) {
  if (alpha <= 0.01) return;
  c.save();
  c.globalAlpha = alpha;
  c.translate(tipX, tipY);
  c.rotate(angle);

  c.beginPath();
  c.moveTo(6, 10);
  c.lineTo(160, -110);
  c.strokeStyle = 'rgba(42,24,12,0.16)';
  c.lineWidth = 12;
  c.lineCap = 'round';
  c.stroke();

  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(24, -14);
  c.lineTo(32, -2);
  c.closePath();
  c.fillStyle = '#E8BD67';
  c.fill();
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(19, -8);
  c.strokeStyle = '#4A2C16';
  c.lineWidth = 1.4;
  c.stroke();

  c.save();
  c.rotate(-0.56);
  fillRRect(c, 26, -7, 18, 14, 3, '#A8722B');

  const barG = c.createLinearGradient(0, -9, 0, 9);
  barG.addColorStop(0, '#32725E');
  barG.addColorStop(0.5, '#1D4A3C');
  barG.addColorStop(1, '#102C23');
  fillRRect(c, 42, -9, 145, 18, 8, barG);

  fillRRect(c, 104, -9.5, 8, 19, 2, '#E8C072');
  fillRRect(c, 118, -11, 56, 4.5, 2, '#E8C072');
  c.restore();
  c.restore();
}

function drawCup(
  c,
  {
    x,
    y,
    scale = 1,
    tiltPeek = 0,
    espressoFill = 0,
    milkSwirl = 0,
    steamLevel = 0,
    flowT = 0,
    ghostCapp = 0,
    cupWobble = 0,
  },
) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.rotate(cupWobble);

  c.beginPath();
  c.ellipse(0, 6, 74, 12, 0, 0, TAU);
  c.fillStyle = 'rgba(35, 20, 12, 0.28)';
  c.fill();

  c.beginPath();
  c.ellipse(0, 1, 70, 13, 0, 0, TAU);
  c.fillStyle = '#D5C6AF';
  c.fill();
  c.beginPath();
  c.ellipse(0, -3, 68, 12, 0, 0, TAU);
  c.fillStyle = '#F7EFE0';
  c.fill();
  c.beginPath();
  c.ellipse(0, -3, 44, 7.5, 0, 0, TAU);
  c.fillStyle = '#E5D7C0';
  c.fill();

  c.save();
  c.beginPath();
  c.arc(48, -37, 21, -PI * 0.45, PI * 0.48);
  c.strokeStyle = '#DDD0BB';
  c.lineWidth = 13;
  c.lineCap = 'round';
  c.stroke();
  c.beginPath();
  c.arc(48, -39, 21, -PI * 0.45, PI * 0.45);
  c.strokeStyle = '#FBF6EC';
  c.lineWidth = 8.5;
  c.stroke();
  c.restore();

  const topY = -66 - tiltPeek * 8;
  const rx = 54;
  const ry = 13 + tiltPeek * 21;
  const bodyG = c.createLinearGradient(-rx, -40, rx, -20);
  bodyG.addColorStop(0, '#FFFBF3');
  bodyG.addColorStop(0.55, '#F3E8D6');
  bodyG.addColorStop(1, '#D2C1A9');

  c.beginPath();
  c.moveTo(-rx, topY);
  c.bezierCurveTo(-rx, -18, -36, -3, 0, -3);
  c.bezierCurveTo(36, -3, rx, -18, rx, topY);
  c.closePath();
  c.fillStyle = bodyG;
  c.fill();

  c.beginPath();
  c.ellipse(0, -10, 35, 6, 0, 0.15, PI - 0.15);
  c.strokeStyle = '#C46842';
  c.lineWidth = 3.2;
  c.stroke();

  c.beginPath();
  c.ellipse(0, topY, rx, ry, 0, 0, TAU);
  c.fillStyle = '#FFFDF8';
  c.fill();
  c.strokeStyle = '#C8B69D';
  c.lineWidth = 2;
  c.stroke();

  const irx = rx - 6;
  const iry = max(7, ry - 4.5);
  c.save();
  c.beginPath();
  c.ellipse(0, topY + 1, irx, iry, 0, 0, TAU);
  c.clip();

  const inG = c.createRadialGradient(
    -10,
    topY + iry * 0.55,
    4,
    0,
    topY + 2,
    irx * 1.15,
  );
  inG.addColorStop(0, '#E8DAC4');
  inG.addColorStop(0.65, '#CBB89E');
  inG.addColorStop(1, '#9E8970');
  c.fillStyle = inG;
  c.fillRect(-irx - 4, topY - iry - 4, irx * 2 + 8, iry * 2 + 8);

  c.beginPath();
  c.ellipse(0, topY + iry * 0.42, irx * 0.52, iry * 0.46, 0, 0, TAU);
  c.strokeStyle = 'rgba(255, 250, 240, 0.35)';
  c.lineWidth = 1.6;
  c.stroke();

  if (espressoFill > 0.01) {
    const liqY = lerp(topY + iry * 1.15, topY + 2, espressoFill);
    const liqG = c.createRadialGradient(-8, liqY - 2, 3, 0, liqY, irx);
    liqG.addColorStop(0, '#C7803E');
    liqG.addColorStop(0.55, '#8A4722');
    liqG.addColorStop(1, '#4C2412');
    c.beginPath();
    c.ellipse(0, liqY, irx * 1.02, iry * 1.02, 0, 0, TAU);
    c.fillStyle = liqG;
    c.fill();

    c.beginPath();
    c.ellipse(0, liqY, irx * 0.88, iry * 0.82, 0, 0, TAU);
    c.strokeStyle = 'rgba(232, 174, 102, 0.55)';
    c.lineWidth = 2.5;
    c.stroke();

    if (milkSwirl > 0.01) {
      c.save();
      c.translate(0, liqY);
      c.scale(1, iry / irx);
      const swR = irx * 0.78 * easeOutCubic(milkSwirl);
      fillCircle(
        c,
        0,
        0,
        swR * 0.65,
        'rgba(255, 247, 232, ' + (0.85 * milkSwirl).toFixed(3) + ')',
      );
      c.beginPath();
      for (let k = 0; k <= 32; k++) {
        const f = k / 32;
        const ang = f * PI * 3.1 - PI * 0.4;
        const rad = f * swR;
        const sx = cos(ang) * rad;
        const sy = sin(ang) * rad;
        if (k === 0) c.moveTo(sx, sy);
        else c.lineTo(sx, sy);
      }
      c.strokeStyle = '#6E361B';
      c.lineWidth = 3.2;
      c.lineCap = 'round';
      c.stroke();
      c.restore();
    }
  }
  c.restore();

  if (ghostCapp > 0.01) {
    c.save();
    const bob = sin(flowT * 2.1) * 4;
    c.translate(0, topY - 46 + bob);
    c.globalAlpha = ghostCapp;

    const hG = c.createRadialGradient(0, 0, 8, 0, 0, 56);
    hG.addColorStop(0, 'rgba(66, 178, 134, 0.34)');
    hG.addColorStop(1, 'rgba(66, 178, 134, 0)');
    fillCircle(c, 0, 0, 56, hG);

    fillCircle(c, 0, 0, 31, 'rgba(26, 66, 54, 0.84)');
    c.strokeStyle = '#53D1A0';
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(0, 0, 31, 0, TAU);
    c.stroke();

    fillCircle(c, 0, 0, 23, '#9B582C');
    c.beginPath();
    for (let k = 0; k <= 26; k++) {
      const f = k / 26;
      const ang = f * PI * 2.8 - 0.5;
      const rad = f * 17;
      if (k === 0) c.moveTo(cos(ang) * rad, sin(ang) * rad);
      else c.lineTo(cos(ang) * rad, sin(ang) * rad);
    }
    c.strokeStyle = '#FFF6E6';
    c.lineWidth = 2.8;
    c.lineCap = 'round';
    c.stroke();
    c.restore();
  }

  if (steamLevel > 0.01) {
    drawSteam(c, 0, topY - 8, flowT, steamLevel);
  }

  c.restore();
}

function drawEspressoMachine(
  c,
  {
    flowT,
    squashX = 1,
    squashY = 1,
    grinderShake = 0,
    powerOn = 0,
    gaugeBar = 0,
    leverPull = 0,
    cutawayReveal = 0,
    grinderAngle = 0,
    beansFallProg = 0,
    waterLevel = 0,
    waterSlosh = 0,
    lidOpen = 0,
    dryDropProg = 0,
    dryPuffProg = 0,
    espressoStream = 0,
    xrayGlow = 0,
    tankAlert = 0,
    retryArrow = 0,
  },
) {
  c.save();
  c.translate(650, 530);
  c.scale(squashX, squashY);
  c.translate(-650, -530);

  fillRRect(c, 312, 524, 678, 14, 7, 'rgba(34, 18, 8, 0.34)');

  for (const fx of [350, 575, 705, 938]) {
    fillRRect(c, fx - 14, 518, 28, 12, 4, '#241C19');
  }

  const plinthG = c.createLinearGradient(0, 492, 0, 522);
  plinthG.addColorStop(0, '#2C3D38');
  plinthG.addColorStop(1, '#15221E');
  fillRRect(c, 320, 492, 648, 30, 8, plinthG);

  fillRRect(c, 324, 494, 640, 4, 2, '#D7A14A');

  fillRRect(c, 334, 488, 168, 14, 4, '#B9C4C7');
  for (let s = 0; s < 9; s++) {
    fillRRect(c, 344 + s * 17, 492, 10, 4, 2, '#2B3538');
  }

  const pipeG = c.createLinearGradient(0, 434, 0, 456);
  pipeG.addColorStop(0, '#F0BE78');
  pipeG.addColorStop(0.5, '#C47B38');
  pipeG.addColorStop(1, '#7A4319');

  fillRRect(c, 666, 444, 54, 16, 4, pipeG);

  c.beginPath();
  c.moveTo(560, 452);
  c.lineTo(506, 452);
  c.quadraticCurveTo(482, 452, 482, 424);
  c.lineTo(482, 344);
  c.quadraticCurveTo(482, 316, 454, 316);
  c.lineTo(415, 316);
  c.strokeStyle = '#C9823C';
  c.lineWidth = 18;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.stroke();
  c.strokeStyle = '#F3C784';
  c.lineWidth = 5;
  c.stroke();

  c.beginPath();
  c.moveTo(720, 326);
  c.lineTo(465, 326);
  c.strokeStyle = '#8F6024';
  c.lineWidth = 14;
  c.stroke();
  c.strokeStyle = '#DFAA55';
  c.lineWidth = 4;
  c.stroke();

  if (beansFallProg > 0.04) {
    fillRRect(c, 502, 320, 48, 12, 5, 'rgba(34, 20, 14, 0.72)');
    for (let g = 0; g < 6; g++) {
      const gp = (beansFallProg * 5 + g * 0.17) % 1;
      fillCircle(
        c,
        lerp(546, 506, gp),
        326 + sin(g * 3 + gp * 10) * 2.2,
        2.2,
        '#A46438',
      );
    }
    strokeRRect(c, 502, 320, 48, 12, 5, '#E4B865', 1.4);
  }

  const gx = 390;

  const neckG = c.createLinearGradient(448, 0, 502, 0);
  neckG.addColorStop(0, '#2A6351');
  neckG.addColorStop(0.6, '#1B4337');
  neckG.addColorStop(1, '#102A22');
  fillRRect(c, 452, 260, 56, 232, 10, neckG);
  fillRRect(c, 452, 270, 56, 7, 2, '#D7A14A');

  const chromeG = c.createLinearGradient(gx - 42, 0, gx + 42, 0);
  chromeG.addColorStop(0, '#9DA8AD');
  chromeG.addColorStop(0.28, '#F2F6F7');
  chromeG.addColorStop(0.65, '#B2BDC2');
  chromeG.addColorStop(1, '#636E73');
  fillRRect(c, gx - 26, 286, 52, 22, 6, chromeG);
  fillRRect(c, gx - 38, 304, 76, 48, 12, chromeG);

  fillRRect(c, gx - 40, 344, 80, 7, 3, '#D7A14A');

  c.save();
  c.translate(472, 336);
  fillCircle(c, 0, 0, 11, '#A4712B');
  fillCircle(c, 0, 0, 6, '#F2CA7A');
  const leverAng = lerp(-0.52, 0.58, leverPull);
  c.rotate(leverAng);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(48, 0);
  c.strokeStyle = '#E5B45D';
  c.lineWidth = 6.5;
  c.lineCap = 'round';
  c.stroke();

  fillRRect(c, 44, -8, 22, 16, 7, '#6B3A1E');
  fillRRect(c, 48, -5, 12, 4, 2, 'rgba(255,215,170,0.35)');
  c.restore();

  if (retryArrow > 0.01) {
    c.save();
    c.translate(495, 336);
    c.globalAlpha = retryArrow;
    const sweep = retryArrow * PI * 1.55;
    c.beginPath();
    c.arc(0, 0, 44, -PI * 0.8, -PI * 0.8 + sweep);
    c.strokeStyle = '#38B886';
    c.lineWidth = 4.5;
    c.lineCap = 'round';
    c.stroke();
    const tipA = -PI * 0.8 + sweep;
    const tx = cos(tipA) * 44;
    const ty = sin(tipA) * 44;
    c.translate(tx, ty);
    c.rotate(tipA + PI * 0.5);
    c.beginPath();
    c.moveTo(8, 0);
    c.lineTo(-6, -7);
    c.lineTo(-4, 7);
    c.closePath();
    c.fillStyle = '#38B886';
    c.fill();
    c.restore();
  }

  c.save();
  c.translate(gx - 34, 368);
  c.rotate(-0.18);
  fillRRect(c, -26, -5, 28, 10, 3, '#A8B3B8');
  const handleG = c.createLinearGradient(0, -10, 0, 10);
  handleG.addColorStop(0, '#8E522B');
  handleG.addColorStop(0.5, '#5D3117');
  handleG.addColorStop(1, '#3B1E0D');
  fillRRect(c, -94, -9.5, 72, 19, 8, handleG);
  fillRRect(c, -96, -7, 8, 14, 4, '#D7A14A');
  c.restore();

  fillRRect(c, gx - 34, 352, 68, 30, 8, chromeG);

  for (const dir of [-1, 1]) {
    c.beginPath();
    c.moveTo(gx + dir * 7, 381);
    c.quadraticCurveTo(gx + dir * 13, 392, gx + dir * 12, 400);
    c.strokeStyle = '#899499';
    c.lineWidth = 7;
    c.lineCap = 'round';
    c.stroke();
    c.strokeStyle = '#EFF4F6';
    c.lineWidth = 2.2;
    c.stroke();
  }

  if (dryPuffProg > 0.01 && dryPuffProg < 0.99) {
    c.save();
    for (let s = 0; s < 2; s++) {
      const sx = gx + (s === 0 ? -12 : 12);
      for (let k = 0; k < 4; k++) {
        const kp = clamp((dryPuffProg - k * 0.08) / 0.72);
        if (kp <= 0 || kp >= 1) continue;
        const px =
          sx + (s === 0 ? -1 : 1) * (kp * 26 + k * 6) + sin(kp * 8 + k) * 4;
        const py = 404 + kp * 34 - kp * kp * 14;
        const pr = 4 + kp * 14;
        const al = sin(kp * PI) * 0.55;
        fillCircle(c, px, py, pr, 'rgba(246, 242, 232, ' + al.toFixed(3) + ')');
      }
    }
    c.restore();
  }

  if (espressoStream > 0.01) {
    c.save();
    const reach = easeOutCubic(min(1, espressoStream * 1.4));
    const endY = lerp(400, 444, reach);
    const thick = 5.4 * clamp(espressoStream * 1.5);
    for (const dir of [-1, 1]) {
      const sx = gx + dir * 12;
      const sway = sin(flowT * 14 + dir) * 1.2;

      c.beginPath();
      c.moveTo(sx, 400);
      c.quadraticCurveTo(sx + sway, (400 + endY) * 0.5, sx - dir * 2, endY);
      c.strokeStyle = '#5B2B14';
      c.lineWidth = thick;
      c.lineCap = 'round';
      c.stroke();

      c.beginPath();
      c.moveTo(sx - 1, 400);
      c.quadraticCurveTo(
        sx - 1 + sway,
        (400 + endY) * 0.5,
        sx - dir * 2 - 1,
        endY,
      );
      c.strokeStyle = '#D99346';
      c.lineWidth = thick * 0.36;
      c.stroke();
    }
    c.restore();
  }

  const tx = 615;
  const tw = 104;
  const tyTop = 224;
  const tyBot = 468;
  const th = tyBot - tyTop;

  const brassColG = c.createLinearGradient(tx - 58, 0, tx + 58, 0);
  brassColG.addColorStop(0, '#8A5B22');
  brassColG.addColorStop(0.32, '#F2CA7B');
  brassColG.addColorStop(0.7, '#C48B3B');
  brassColG.addColorStop(1, '#6C4417');
  fillRRect(c, tx - 58, tyBot - 4, 116, 28, 6, brassColG);

  const glassBg = c.createLinearGradient(tx - tw / 2, 0, tx + tw / 2, 0);
  glassBg.addColorStop(0, 'rgba(182, 224, 236, 0.36)');
  glassBg.addColorStop(0.5, 'rgba(232, 248, 252, 0.24)');
  glassBg.addColorStop(1, 'rgba(148, 198, 214, 0.38)');
  fillRRect(c, tx - tw / 2, tyTop, tw, th, 8, glassBg);

  c.save();
  rrect(c, tx - tw / 2 + 4, tyTop + 2, tw - 8, th - 6, 5);
  c.clip();

  if (waterLevel > 0.005) {
    const surfY = lerp(tyBot - 4, tyTop + 18, waterLevel);
    const amp = 2.2 + waterSlosh * 8.5;
    c.beginPath();
    c.moveTo(tx - tw / 2, tyBot + 4);
    for (let k = 0; k <= 24; k++) {
      const f = k / 24;
      const wx = lerp(tx - tw / 2, tx + tw / 2, f);
      const wy =
        surfY +
        sin(f * PI * 3.0 + flowT * 8.5) * amp +
        cos(f * PI * 5.2 - flowT * 6.0) * (amp * 0.4);
      c.lineTo(wx, wy);
    }
    c.lineTo(tx + tw / 2, tyBot + 4);
    c.closePath();
    const watG = c.createLinearGradient(0, surfY, 0, tyBot);
    watG.addColorStop(0, 'rgba(104, 212, 232, 0.88)');
    watG.addColorStop(0.55, 'rgba(54, 166, 198, 0.90)');
    watG.addColorStop(1, 'rgba(32, 118, 152, 0.95)');
    c.fillStyle = watG;
    c.fill();

    c.beginPath();
    for (let k = 0; k <= 24; k++) {
      const f = k / 24;
      const wx = lerp(tx - tw / 2, tx + tw / 2, f);
      const wy =
        surfY +
        sin(f * PI * 3.0 + flowT * 8.5) * amp +
        cos(f * PI * 5.2 - flowT * 6.0) * (amp * 0.4);
      if (k === 0) c.moveTo(wx, wy);
      else c.lineTo(wx, wy);
    }
    c.strokeStyle = 'rgba(232, 252, 255, 0.85)';
    c.lineWidth = 3;
    c.stroke();

    const bubVis = clamp(waterSlosh * 1.4 + 0.25);
    for (let b = 0; b < 12; b++) {
      const bp = (flowT * (0.7 + (b % 3) * 0.25) + b * 0.19) % 1;
      const bx = tx - 34 + ((b * 29) % 68) + sin(bp * 8 + b) * 4;
      const by = lerp(tyBot - 10, surfY + 8, bp);
      if (by > surfY + 5 && by < tyBot - 6) {
        const br = 2.2 + (b % 3) * 1.6;
        c.beginPath();
        c.arc(bx, by, br, 0, TAU);
        c.fillStyle =
          'rgba(235, 252, 255, ' + (0.55 * bubVis * (1 - bp)).toFixed(3) + ')';
        c.fill();
      }
    }
  } else {
    c.beginPath();
    c.ellipse(tx, tyBot - 5, 38, 4.5, 0, 0, TAU);
    c.fillStyle = 'rgba(130, 196, 214, 0.24)';
    c.fill();

    const dropStart = tyTop + 146;
    const dropEnd = tyBot - 12;
    const dropY = lerp(dropStart, dropEnd, dryDropProg * dryDropProg);
    const dropX = tx + 6;
    if (dryDropProg < 0.99) {
      if (dryDropProg > 0.12) {
        c.beginPath();
        c.moveTo(dropX, dropY - 14);
        c.lineTo(dropX, max(dropStart, dropY - 42));
        c.strokeStyle = 'rgba(150, 224, 240, 0.45)';
        c.lineWidth = 2;
        c.setLineDash([4, 4]);
        c.stroke();
        c.setLineDash([]);
      }

      const stretch = 1 + dryDropProg * 0.35;
      c.save();
      c.translate(dropX, dropY);
      c.beginPath();
      c.moveTo(0, -10 * stretch);
      c.bezierCurveTo(7.5, -1, 8, 8, 0, 8.5);
      c.bezierCurveTo(-8, 8, -7.5, -1, 0, -10 * stretch);
      c.fillStyle = '#6AD3E8';
      c.fill();
      fillCircle(c, -2.5, 2, 2.2, '#EAFBFF');
      c.restore();
    }
  }
  c.restore();

  strokeRRect(c, tx - tw / 2, tyTop, tw, th, 8, '#7EA4B0', 2.6);

  fillRRect(
    c,
    tx - tw / 2 + 10,
    tyTop + 12,
    8,
    th - 24,
    4,
    'rgba(255, 255, 255, 0.48)',
  );
  fillRRect(
    c,
    tx + tw / 2 - 14,
    tyTop + 16,
    4,
    th - 32,
    2,
    'rgba(255, 255, 255, 0.25)',
  );

  for (let m = 0; m <= 8; m++) {
    const my = lerp(tyBot - 22, tyTop + 26, m / 8);
    const major = m % 4 === 0;
    fillRRect(
      c,
      tx - tw / 2 + 4,
      my,
      major ? 18 : 10,
      2,
      1,
      'rgba(54, 78, 88, 0.65)',
    );
  }
  c.fillStyle = 'rgba(42, 66, 76, 0.78)';
  c.font = 'bold 10px Arial';
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText('MAX', tx - tw / 2 + 25, tyTop + 27);
  c.fillText('MIN', tx - tw / 2 + 25, tyBot - 21);

  for (const side of [-1, 1]) {
    fillRRect(
      c,
      tx + side * (tw / 2 + 3) - 3,
      tyTop - 2,
      6,
      th + 6,
      3,
      '#C78E3D',
    );
    fillRRect(
      c,
      tx + side * (tw / 2 + 3) - 1,
      tyTop - 2,
      2,
      th + 6,
      1,
      '#F6D78F',
    );
  }

  const tankOk = waterLevel > 0.35;
  const ledCol = tankOk ? '#39D18E' : tankAlert > 0.05 ? '#F04E37' : '#854B3F';
  fillCircle(c, tx, tyBot + 10, 9, '#3A2512');
  fillCircle(c, tx, tyBot + 10, 6.2, ledCol);
  if (tankAlert > 0.05 && !tankOk) {
    const pulse = 0.5 + 0.5 * sin(flowT * 8);
    fillCircle(
      c,
      tx,
      tyBot + 10,
      11 + pulse * 6,
      'rgba(240, 78, 55, ' + (0.35 * tankAlert).toFixed(3) + ')',
    );
  } else if (tankOk) {
    fillCircle(c, tx, tyBot + 10, 12, 'rgba(57, 209, 142, 0.28)');
  }

  c.save();
  c.translate(tx + 56, tyTop);
  c.rotate(lidOpen * 1.48);
  fillRRect(c, -114, -12, 116, 14, 5, brassColG);

  c.beginPath();
  c.ellipse(-56, -12, 42, 10, 0, PI, 0);
  c.fillStyle = '#D59C48';
  c.fill();
  fillCircle(c, -56, -24, 7.5, '#F3CE81');
  fillCircle(c, -56, -24, 3.5, '#996725');
  c.restore();

  const mx = 716;
  const mw = 248;
  const myTop = 208;
  const mh = 286;

  c.save();
  c.beginPath();
  c.moveTo(mx + mw - 4, 324);
  c.quadraticCurveTo(mx + mw + 26, 332, mx + mw + 34, 388);
  c.lineTo(mx + mw + 44, 434);
  c.strokeStyle = '#AEB9BE';
  c.lineWidth = 9;
  c.lineCap = 'round';
  c.stroke();
  c.strokeStyle = '#F4F8F9';
  c.lineWidth = 2.8;
  c.stroke();

  fillRRect(c, mx + mw + 21, 358, 12, 24, 4, '#262322');
  fillCircle(c, mx + mw + 44, 436, 5.5, '#D49A4A');
  c.restore();

  const cabG = c.createLinearGradient(mx, myTop, mx + mw, myTop + mh);
  cabG.addColorStop(0, '#2B6855');
  cabG.addColorStop(0.45, '#1D4B3D');
  cabG.addColorStop(1, '#123026');
  fillRRect(c, mx, myTop, mw, mh, 18, cabG);

  fillRRect(
    c,
    mx + 12,
    myTop + 14,
    24,
    mh - 28,
    12,
    'rgba(255, 255, 255, 0.08)',
  );

  fillRRect(c, mx - 4, myTop - 6, mw + 8, 16, 7, brassColG);

  fillRRect(c, mx + 144, myTop + 18, 78, 12, 6, '#14241F');
  strokeRRect(c, mx + 144, myTop + 18, 78, 12, 6, '#E4B865', 2);

  const gcx = mx + 58;
  const gcy = myTop + 68;
  const gr = 35;
  fillCircle(c, gcx, gcy, gr + 5, '#8F5E24');
  fillCircle(c, gcx, gcy, gr + 2, '#EBC273');
  fillCircle(c, gcx, gcy, gr - 2, '#FCF6E8');

  c.beginPath();
  c.arc(gcx, gcy, gr - 8, -PI * 0.16, PI * 0.18);
  c.strokeStyle = '#2F9B73';
  c.lineWidth = 5.5;
  c.stroke();

  for (let tk = 0; tk <= 12; tk++) {
    const a = lerp(PI * 0.78, TAU + PI * 0.22, tk / 12);
    const r0 = tk % 3 === 0 ? gr - 12 : gr - 8;
    c.beginPath();
    c.moveTo(gcx + cos(a) * r0, gcy + sin(a) * r0);
    c.lineTo(gcx + cos(a) * (gr - 4), gcy + sin(a) * (gr - 4));
    c.strokeStyle = tk >= 11 ? '#D64531' : '#3C2C24';
    c.lineWidth = tk % 3 === 0 ? 2 : 1.2;
    c.stroke();
  }
  c.fillStyle = '#574238';
  c.font = 'bold 9px Arial';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('BAR', gcx, gcy + 16);

  const nAng = lerp(PI * 0.78, TAU + PI * 0.22, clamp(gaugeBar / 12, 0, 1.04));
  c.beginPath();
  c.moveTo(gcx - cos(nAng) * 8, gcy - sin(nAng) * 8);
  c.lineTo(gcx + cos(nAng) * (gr - 9), gcy + sin(nAng) * (gr - 9));
  c.strokeStyle = '#C93F2B';
  c.lineWidth = 2.8;
  c.lineCap = 'round';
  c.stroke();
  fillCircle(c, gcx, gcy, 5, '#33241D');
  fillCircle(c, gcx, gcy, 2.2, '#F2CA7B');

  const lpx = mx + 132;
  const lpy = gcy;
  fillCircle(c, lpx, lpy, 11, '#8A5A22');
  fillCircle(c, lpx, lpy, 7.5, powerOn > 0.3 ? '#FFB838' : '#4C3B2B');
  if (powerOn > 0.2) {
    const pG = c.createRadialGradient(lpx, lpy, 2, lpx, lpy, 26);
    pG.addColorStop(
      0,
      'rgba(255, 198, 72, ' + (0.55 * powerOn).toFixed(3) + ')',
    );
    pG.addColorStop(1, 'rgba(255, 198, 72, 0)');
    fillCircle(c, lpx, lpy, 26, pG);
  }

  const swx = mx + 178;
  fillRRect(c, swx - 14, lpy - 14, 28, 28, 7, '#142A23');
  strokeRRect(c, swx - 14, lpy - 14, 28, 28, 7, '#D49A4A', 2);
  const swY = lerp(lpy - 6, lpy + 6, powerOn);
  fillRRect(c, swx - 6, swY - 5, 12, 10, 4, '#F1C675');

  const hx = mx + mw * 0.5;
  const hShakeX = sin(flowT * 42) * grinderShake * 2.4;
  c.save();
  c.translate(hShakeX, 0);

  c.beginPath();
  c.moveTo(hx - 62, 118);
  c.lineTo(hx + 62, 118);
  c.lineTo(hx + 34, 202);
  c.lineTo(hx - 34, 202);
  c.closePath();
  c.fillStyle = 'rgba(220, 232, 235, 0.34)';
  c.fill();

  c.save();
  c.clip();
  const beanDropShift = beansFallProg * 16;
  for (let b = 0; b < 18; b++) {
    const row = floor(b / 5);
    const col = b % 5;
    const bx =
      hx -
      42 +
      col * 21 +
      (row % 2) * 9 +
      sin(flowT * 28 + b) * grinderShake * 2.2;
    const by =
      188 -
      row * 15 +
      beanDropShift +
      cos(flowT * 31 + b * 2) * grinderShake * 1.4;
    const shade = b % 3 === 0 ? '#5C311B' : b % 3 === 1 ? '#472413' : '#381B0E';
    drawBean(c, bx, by, 10, 6.8, (b * 1.17) % PI, shade, '#1F0D06');
  }
  c.restore();

  c.beginPath();
  c.moveTo(hx - 62, 118);
  c.lineTo(hx + 62, 118);
  c.lineTo(hx + 34, 202);
  c.lineTo(hx - 34, 202);
  c.closePath();
  c.strokeStyle = '#8FA4A8';
  c.lineWidth = 2.4;
  c.stroke();

  c.beginPath();
  c.moveTo(hx - 48, 125);
  c.lineTo(hx - 28, 194);
  c.strokeStyle = 'rgba(255,255,255,0.48)';
  c.lineWidth = 5;
  c.lineCap = 'round';
  c.stroke();

  fillRRect(c, hx - 66, 108, 132, 12, 5, brassColG);
  fillRRect(c, hx - 16, 98, 32, 11, 5, '#D8A24A');
  c.restore();

  const cx0 = mx + 22;
  const cy0 = myTop + 124;
  const cw = mw - 44;
  const ch = 132;

  fillRRect(c, cx0, cy0, cw, ch, 12, '#142620');
  strokeRRect(c, cx0, cy0, cw, ch, 12, '#CFA052', 2.4);

  if (cutawayReveal > 0.01 || xrayGlow > 0.01) {
    const rev = max(cutawayReveal, xrayGlow * 0.85);
    c.save();
    rrect(c, cx0 + 2, cy0 + 2, cw - 4, ch - 4, 10);
    c.clip();

    const chG = c.createRadialGradient(
      hx,
      cy0 + ch * 0.5,
      10,
      hx,
      cy0 + ch * 0.5,
      125,
    );
    chG.addColorStop(0, '#33251E');
    chG.addColorStop(1, '#1A120E');
    c.fillStyle = chG;
    c.fillRect(cx0, cy0, cw, ch);

    c.beginPath();
    c.moveTo(hx - 28, cy0);
    c.lineTo(hx + 28, cy0);
    c.lineTo(hx + 16, cy0 + 34);
    c.lineTo(hx - 16, cy0 + 34);
    c.closePath();
    c.fillStyle = '#4B3A30';
    c.fill();

    if (beansFallProg > 0.01) {
      for (let b = 0; b < 9; b++) {
        const bp = (beansFallProg * 3.1 + b * 0.14) % 1;
        const bx = hx + sin(b * 3.7) * (1 - bp) * 14;
        const by = lerp(cy0 - 6, cy0 + 62, bp);
        if (bp < 0.86) {
          drawBean(c, bx, by, 7.5, 5.2, bp * 6 + b, '#572C17', '#1E0D06');
        }
      }

      for (let g = 0; g < 24; g++) {
        const gp = (beansFallProg * 4.4 + g * 0.07) % 1;
        const gxP = hx + sin(g * 4.9) * (6 + gp * 18) - gp * 26;
        const gyP = lerp(cy0 + 68, cy0 + ch - 4, gp);
        fillCircle(
          c,
          gxP,
          gyP,
          1.8 + (g % 3) * 0.9,
          g % 2 ? '#4D2715' : '#734024',
        );
      }
    }

    const g1x = hx - 32;
    const g2x = hx + 32;
    const gy = cy0 + 66;
    drawGear(c, g1x, gy, 36, 26, 10, grinderAngle, '#DFA64D', '#7A4E1A');
    drawGear(
      c,
      g2x,
      gy,
      36,
      26,
      10,
      -grinderAngle + PI / 10,
      '#C98E38',
      '#6B4214',
    );

    const doorW = cw * 0.5 * (1 - easeInOutCubic(rev));
    if (doorW > 1) {
      fillRRect(c, cx0, cy0, doorW, ch, 0, '#1D4B3D');
      fillRRect(c, cx0 + cw - doorW, cy0, doorW, ch, 0, '#1D4B3D');
      fillRRect(c, cx0 + doorW - 3, cy0, 3, ch, 0, '#C9903F');
      fillRRect(c, cx0 + cw - doorW, cy0, 3, ch, 0, '#C9903F');
    }
    c.restore();
  } else {
    fillRRect(c, cx0 + 4, cy0 + 4, cw - 8, ch - 8, 9, '#1A4236');
    for (let l = 0; l < 4; l++) {
      fillRRect(c, cx0 + 28, cy0 + 26 + l * 24, cw - 56, 7, 3.5, '#102A22');
    }
    for (const [rx, ry] of [
      [cx0 + 14, cy0 + 14],
      [cx0 + cw - 14, cy0 + 14],
      [cx0 + 14, cy0 + ch - 14],
      [cx0 + cw - 14, cy0 + ch - 14],
    ]) {
      fillCircle(c, rx, ry, 3.2, '#D7A14A');
    }
  }

  if (xrayGlow > 0.01) {
    c.save();
    c.globalAlpha = xrayGlow;
    strokeRRect(c, mx - 5, myTop - 10, mw + 10, mh + 18, 22, '#4CC9DC', 3.2);
    c.restore();
  }

  c.restore();
}

function drawCopperKettle(c, pourProg, flowT) {
  if (pourProg <= 0.01) return;
  const enter = easeOutCubic(remap(pourProg, 0.0, 0.24));
  const exit = 1 - easeInOutCubic(remap(pourProg, 0.8, 1.0));
  const vis = enter * exit;
  if (vis <= 0.01) return;

  const tilt =
    easeInOutCubic(remap(pourProg, 0.16, 0.34)) *
    (1 - easeInOutCubic(remap(pourProg, 0.72, 0.88)));
  const kx = lerp(295, 456, enter) + (1 - exit) * -90;
  const ky = lerp(115, 166, enter) - tilt * 12;

  if (tilt > 0.22) {
    const streamStrength = smooth((tilt - 0.22) / 0.45);
    const sx = kx + 106;
    const sy = ky - 14 + tilt * 24;
    const targetX = 615;
    const targetY = lerp(455, 248, clamp((pourProg - 0.22) / 0.56));
    c.save();
    c.beginPath();
    c.moveTo(sx, sy);
    c.quadraticCurveTo(targetX - 8, sy + 14, targetX, targetY);
    c.strokeStyle =
      'rgba(84, 206, 232, ' + (0.88 * streamStrength).toFixed(3) + ')';
    c.lineWidth = 7.5 * streamStrength;
    c.lineCap = 'round';
    c.stroke();

    c.beginPath();
    c.moveTo(sx + 1, sy);
    c.quadraticCurveTo(targetX - 7, sy + 14, targetX + 1, targetY);
    c.strokeStyle =
      'rgba(235, 252, 255, ' + (0.78 * streamStrength).toFixed(3) + ')';
    c.lineWidth = 2.4 * streamStrength;
    c.stroke();

    for (let sp = 0; sp < 4; sp++) {
      const spP = (flowT * 5.2 + sp * 0.25) % 1;
      const dx = (sp % 2 ? 1 : -1) * (6 + spP * 18);
      const dy = -sin(spP * PI) * 16;
      fillCircle(
        c,
        targetX + dx,
        targetY + dy,
        2.8 * (1 - spP),
        'rgba(220, 250, 255, 0.85)',
      );
    }
    c.restore();
  }

  c.save();
  c.globalAlpha = vis;
  c.translate(kx, ky);
  c.rotate(tilt * 0.52);

  c.beginPath();
  c.moveTo(36, 18);
  c.bezierCurveTo(72, 16, 76, -34, 108, -28);
  c.strokeStyle = '#C97842';
  c.lineWidth = 10;
  c.lineCap = 'round';
  c.stroke();
  c.strokeStyle = '#F7C291';
  c.lineWidth = 3;
  c.stroke();

  c.beginPath();
  c.moveTo(-42, -26);
  c.bezierCurveTo(-82, -26, -86, 22, -48, 24);
  c.strokeStyle = '#2B211D';
  c.lineWidth = 10;
  c.lineCap = 'round';
  c.stroke();

  const copG = c.createLinearGradient(-48, 0, 48, 0);
  copG.addColorStop(0, '#9B4C23');
  copG.addColorStop(0.32, '#F3B47E');
  copG.addColorStop(0.68, '#C9733D');
  copG.addColorStop(1, '#783819');
  c.beginPath();
  c.moveTo(-36, -38);
  c.lineTo(36, -38);
  c.lineTo(48, 34);
  c.quadraticCurveTo(0, 44, -48, 34);
  c.closePath();
  c.fillStyle = copG;
  c.fill();

  fillRRect(c, -38, -44, 76, 9, 4, '#DF925A');
  fillCircle(c, 0, -51, 8, '#3B2317');
  c.restore();
}

function drawMilkPitcher(c, milkProg, flowT) {
  if (milkProg <= 0.01) return;
  const enter = easeOutCubic(remap(milkProg, 0.0, 0.25));
  const exit = 1 - easeInOutCubic(remap(milkProg, 0.84, 1.0));
  const vis = enter * exit;
  if (vis <= 0.01) return;

  const tilt =
    easeInOutCubic(remap(milkProg, 0.16, 0.42)) *
    (1 - easeInOutCubic(remap(milkProg, 0.78, 0.96)));
  const px = lerp(640, 494, enter) + (1 - exit) * 80;
  const py = lerp(310, 356, enter) - tilt * 14;

  if (tilt > 0.18) {
    const str = smooth((tilt - 0.18) / 0.38);
    const sx = px - 56;
    const sy = py + 12 + tilt * 14;
    const tx = 390 + sin(flowT * 5.5) * 4.5;
    const ty = 424;
    c.save();
    c.beginPath();
    c.moveTo(sx, sy);
    c.quadraticCurveTo(tx + 12, sy + 14, tx, ty);
    c.strokeStyle = 'rgba(255, 250, 240, ' + (0.95 * str).toFixed(3) + ')';
    c.lineWidth = 7.2 * str;
    c.lineCap = 'round';
    c.stroke();

    fillCircle(
      c,
      tx,
      ty,
      8 + sin(flowT * 9) * 2,
      'rgba(255, 249, 238, ' + (0.75 * str).toFixed(3) + ')',
    );
    c.restore();
  }

  c.save();
  c.globalAlpha = vis;
  c.translate(px, py);
  c.rotate(-tilt * 0.72);

  c.beginPath();
  c.moveTo(34, -22);
  c.bezierCurveTo(68, -22, 68, 28, 38, 28);
  c.strokeStyle = '#9BA6AB';
  c.lineWidth = 9;
  c.lineCap = 'round';
  c.stroke();
  c.strokeStyle = '#EEF3F5';
  c.lineWidth = 3;
  c.stroke();

  const stG = c.createLinearGradient(-44, 0, 42, 0);
  stG.addColorStop(0, '#8C979C');
  stG.addColorStop(0.32, '#F2F6F7');
  stG.addColorStop(0.7, '#B2BDC2');
  stG.addColorStop(1, '#687378');
  c.beginPath();
  c.moveTo(-54, -30);
  c.lineTo(36, -34);
  c.lineTo(44, 42);
  c.quadraticCurveTo(0, 50, -40, 42);
  c.lineTo(-36, -14);
  c.closePath();
  c.fillStyle = stG;
  c.fill();
  c.strokeStyle = '#6A757A';
  c.lineWidth = 1.6;
  c.stroke();
  c.restore();
}

function drawBrokenGrinderBranch(c, branchProg, _flowT) {
  if (branchProg <= 0.01) return;
  const open = easeOutBack(remap(branchProg, 0.0, 0.22), 1.25);
  const close = 1 - easeInOutCubic(remap(branchProg, 0.84, 1.0));
  const sc = open * close;
  if (sc <= 0.01) return;

  const snapT = remap(branchProg, 0.26, 0.92);
  const cx = 985;
  const cy = 248;

  c.save();
  c.translate(cx, cy);
  c.scale(sc, sc);

  c.beginPath();
  c.moveTo(-98, 72);
  c.quadraticCurveTo(-84, 44, -64, 34);
  c.strokeStyle = '#E8BD67';
  c.lineWidth = 3;
  c.setLineDash([5, 4]);
  c.stroke();
  c.setLineDash([]);

  fillCircle(c, 5, 8, 108, 'rgba(32, 20, 14, 0.28)');
  fillCircle(c, 0, 0, 106, '#23313A');
  c.strokeStyle = '#E4B865';
  c.lineWidth = 4;
  c.beginPath();
  c.arc(0, 0, 106, 0, TAU);
  c.stroke();

  c.save();
  c.beginPath();
  c.arc(0, 0, 102, 0, TAU);
  c.clip();

  c.strokeStyle = 'rgba(130, 195, 210, 0.14)';
  c.lineWidth = 1;
  for (let r = 34; r <= 90; r += 28) {
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.stroke();
  }

  const jamShake =
    snapT > 0 && snapT < 0.22 ? sin(snapT * 85) * 4 * (1 - snapT / 0.22) : 0;
  const gearRot =
    snapT <= 0 ? branchProg * 6 : 1.56 + dampedWave(snapT, 26, 7) * 0.25;
  drawGear(
    c,
    -22 + jamShake,
    -18,
    34,
    24,
    9,
    gearRot,
    '#DF9F45',
    '#734818',
    snapT > 0.04 ? 1 : -1,
  );

  c.save();
  c.translate(16 + jamShake * 0.6, -24);
  c.beginPath();
  c.moveTo(-8, -4);
  c.lineTo(2, -10);
  c.lineTo(10, -2);
  c.lineTo(5, 8);
  c.lineTo(-7, 6);
  c.closePath();
  c.fillStyle = '#9BA4AA';
  c.fill();
  c.strokeStyle = '#E2E9EC';
  c.lineWidth = 1.4;
  c.stroke();
  c.restore();

  if (snapT > 0.04) {
    const fT = clamp((snapT - 0.04) / 0.7);

    const tx = 14 + fT * 62;
    const ty = -34 - sin(fT * PI) * 42 + fT * 24;
    c.save();
    c.translate(tx, ty);
    c.rotate(fT * 9);
    fillRRect(c, -6, -4, 12, 8, 2, '#F2C673');
    c.restore();

    const spLen = 36 + dampedWave(snapT - 0.04, 22, 4.5) * 18;
    c.save();
    c.translate(12, -26);
    c.rotate(-0.65);
    c.beginPath();
    c.moveTo(0, 0);
    for (let z = 1; z <= 6; z++) {
      c.lineTo((z / 6) * spLen, z % 2 ? -7 : 7);
    }
    c.strokeStyle = '#E8F2F5';
    c.lineWidth = 2.6;
    c.lineJoin = 'round';
    c.stroke();
    c.restore();
  }

  const forkY = 44;

  c.beginPath();
  c.moveTo(0, 18);
  c.quadraticCurveTo(-36, 26, -54, forkY);
  c.strokeStyle = 'rgba(116, 188, 206, 0.35)';
  c.lineWidth = 2.4;
  c.stroke();
  fillCircle(c, -54, forkY + 14, 13, 'rgba(54, 148, 178, 0.28)');

  c.beginPath();
  c.moveTo(-54, forkY + 7);
  c.bezierCurveTo(-48, forkY + 14, -49, forkY + 20, -54, forkY + 20);
  c.bezierCurveTo(-59, forkY + 20, -60, forkY + 14, -54, forkY + 7);
  c.fillStyle = 'rgba(128, 218, 238, 0.55)';
  c.fill();

  c.beginPath();
  c.moveTo(0, 18);
  c.quadraticCurveTo(36, 26, 52, forkY);
  c.strokeStyle = '#F06A4E';
  c.lineWidth = 3.2;
  c.stroke();
  fillCircle(c, 52, forkY + 14, 15, '#D94B34');

  c.save();
  c.translate(52, forkY + 14);
  c.rotate(-0.7);
  fillRRect(c, -10, -2.5, 18, 5, 2, '#FFF8EC');
  c.beginPath();
  c.arc(8, 0, 5.5, 0.65, TAU - 0.65);
  c.lineWidth = 2.6;
  c.strokeStyle = '#FFF8EC';
  c.stroke();
  c.restore();

  c.fillStyle = '#FF9C85';
  c.font = 'bold 12px monospace';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('BrokenGrinder', 0, 82);

  c.restore();
  c.restore();
}

function drawTypeOverlay(
  c,
  {
    ringsProg,
    slot1,
    slot2,
    slot3,
    dockProg,
    fadeOut,
    tankBeam,
    flowT,
    camX,
    camY,
    camZoom,
    camTilt,
  },
) {
  const vis = (1 - fadeOut) * max(ringsProg, slot1, slot2, slot3);
  if (vis <= 0.01) return;

  const pCup = worldToScreen(390, 444, camX, camY, camZoom, camTilt);
  const pTank = worldToScreen(615, 354, camX, camY, camZoom, camTilt);
  const pMach = worldToScreen(840, 344, camX, camY, camZoom, camTilt);

  const targets = [
    {
      x: pCup[0],
      y: pCup[1],
      baseR: 72,
      col: '#4ED3A0',
      fill: '#184A39',
      name: 'Cappuccino',
      prog: slot1,
    },
    {
      x: pTank[0],
      y: pTank[1],
      baseR: 84,
      col: '#F26A52',
      fill: '#57221B',
      name: 'EmptyTank',
      prog: slot2,
    },
    {
      x: pMach[0],
      y: pMach[1],
      baseR: 118,
      col: '#56C8DF',
      fill: '#184452',
      name: 'Machine',
      prog: slot3,
    },
  ];

  const bannerY = 104;

  const undockedX = [
    clamp(pCup[0], 210, 490),
    clamp(pTank[0], 500, 760),
    clamp(pMach[0], 770, 1080),
  ];
  const dockedX = [482, 706, 902];
  const chipW = [184, 168, 140];

  c.save();
  c.globalAlpha = 1 - fadeOut;

  for (let k = 0; k < 3; k++) {
    const tObj = targets[k];
    const rP = clamp((ringsProg - k * 0.22) / 0.36);
    if (rP <= 0.01) continue;
    const sc = easeOutBack(rP, 1.3);
    const pulse = 1 + sin(flowT * 3 + k * 2) * 0.025;
    const rad = tObj.baseR * camZoom * sc * pulse;

    c.save();
    c.translate(tObj.x, tObj.y);
    c.beginPath();
    c.arc(0, 0, rad, 0, TAU);
    c.strokeStyle = tObj.col;
    c.lineWidth = 2.4;
    c.setLineDash([8, 6]);
    c.stroke();
    c.setLineDash([]);

    fillCircle(c, 0, -rad, 4.5, tObj.col);
    c.restore();

    if (tObj.prog > 0.02) {
      const chipX = lerp(undockedX[k], dockedX[k], dockProg);
      const startY = tObj.y - rad;
      const endY = bannerY + 34;
      const drawT = easeOutCubic(tObj.prog);
      const curEndY = lerp(startY, endY, drawT);
      const curEndX = lerp(tObj.x, chipX, drawT);

      c.beginPath();
      c.moveTo(tObj.x, startY);
      c.bezierCurveTo(
        tObj.x,
        lerp(startY, endY, 0.55),
        curEndX,
        lerp(startY, endY, 0.45),
        curEndX,
        curEndY,
      );
      c.strokeStyle = tObj.col;
      c.globalAlpha = (1 - fadeOut) * (0.65 + (k === 1 ? tankBeam * 0.35 : 0));
      c.lineWidth = k === 1 && tankBeam > 0.05 ? 3.5 : 2.2;
      c.stroke();
      c.globalAlpha = 1 - fadeOut;
    }
  }

  if (dockProg > 0.01) {
    const dp = easeOutCubic(dockProg);
    c.save();
    c.globalAlpha = (1 - fadeOut) * dp;

    fillRRect(c, 224, bannerY - 38, 832, 76, 20, 'rgba(18, 28, 34, 0.86)');
    strokeRRect(
      c,
      224,
      bannerY - 38,
      832,
      76,
      20,
      'rgba(232, 192, 114, 0.55)',
      2,
    );

    c.fillStyle = '#FFF6E5';
    c.font = 'bold 31px monospace';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText('Effect', 248, bannerY + 1);
    c.fillStyle = '#E8C072';
    c.fillText('<', 364, bannerY + 1);

    c.fillText(',', 584, bannerY + 4);
    c.fillText(',', 802, bannerY + 4);
    c.fillText('>', 986, bannerY + 1);
    c.restore();
  }

  for (let k = 0; k < 3; k++) {
    const tObj = targets[k];
    if (tObj.prog <= 0.01) continue;
    const pScale = easeOutBack(tObj.prog, 1.2);
    const cx = lerp(undockedX[k], dockedX[k], easeInOutCubic(dockProg));
    const cy = lerp(bannerY + 14, bannerY, easeOutCubic(tObj.prog));
    const w = chipW[k];
    const h = 48;

    c.save();
    c.translate(cx, cy);
    const extraScale = k === 1 ? 1 + tankBeam * 0.09 : 1;
    c.scale(pScale * extraScale, pScale * extraScale);
    fillRRect(c, -w / 2, -h / 2, w, h, 12, tObj.fill);
    strokeRRect(
      c,
      -w / 2,
      -h / 2,
      w,
      h,
      12,
      tObj.col,
      k === 1 && tankBeam > 0.05 ? 3.4 : 2.2,
    );
    c.fillStyle = '#FFFBF2';
    c.font = 'bold 23px monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(tObj.name, 0, 1);
    c.restore();
  }

  c.restore();
}

function drawSwirlToTicketMorph(
  c,
  { overheadIn, morph, settle, checkSeal, flowT },
) {
  if (overheadIn <= 0.01) return;

  c.save();

  const wallBlend = smooth((morph - 0.55) / 0.42);
  c.globalAlpha = overheadIn;

  if (wallBlend < 0.99) {
    const oakG = c.createRadialGradient(640, 360, 110, 640, 360, 760);
    oakG.addColorStop(0, '#C78958');
    oakG.addColorStop(0.6, '#A36539');
    oakG.addColorStop(1, '#6E3E20');
    c.fillStyle = oakG;
    c.fillRect(0, 0, 1280, 720);

    c.strokeStyle = 'rgba(72, 36, 16, 0.22)';
    c.lineWidth = 2;
    for (let y = 70; y < 720; y += 96) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(1280, y);
      c.stroke();
    }
  }

  if (wallBlend > 0.01) {
    c.save();
    c.globalAlpha = overheadIn * wallBlend;
    drawCafeStage(c, 0, flowT, 0, 1);

    c.save();
    c.translate(155, 0);
    c.scale(0.86, 0.86);
    c.translate(100, 86);
    drawEspressoMachine(c, {
      flowT,
      powerOn: 1,
      gaugeBar: 8.8 + sin(flowT * 2.2) * 0.15,
      leverPull: 0,
      cutawayReveal: 0,
      waterLevel: 0.88,
      waterSlosh: 0.06,
      lidOpen: 0,
    });
    c.restore();

    const cupSlide = easeOutCubic(settle);
    drawCup(c, {
      x: lerp(960, 845, cupSlide),
      y: 526,
      scale: 1.52,
      tiltPeek: 0.45,
      espressoFill: 1,
      milkSwirl: 1,
      steamLevel: 1,
      flowT,
    });
    c.restore();
  }

  const m = easeInOutCubic(morph);
  const s = easeInOutCubic(settle);
  const entryScale = lerp(0.8, 1.0, easeOutCubic(overheadIn));
  const hx = lerp(640, 336, s);
  const hy = lerp(360, 266, s);
  const hScale = lerp(entryScale, 0.88, s);
  const hRot =
    lerp(-0.22, 0.0, m) + dampedWave(max(0, settle - 0.15), 11, 4.5) * 0.035;

  if (m < 0.72) {
    const saucA = (1 - m / 0.72) * overheadIn;
    c.save();
    c.globalAlpha = saucA;
    c.translate(hx, hy);
    fillCircle(c, 12, 16, 224, 'rgba(42, 20, 8, 0.25)');
    fillCircle(c, 0, 0, 222, '#EFE4D0');
    c.strokeStyle = '#D5C3A6';
    c.lineWidth = 4;
    c.beginPath();
    c.arc(0, 0, 222, 0, TAU);
    c.stroke();
    fillCircle(c, 0, 0, 174, '#E2D2B8');

    c.save();
    c.rotate(hRot);
    fillRRect(c, 152, -18, 62, 36, 16, '#FBF5E8');
    strokeRRect(c, 152, -18, 62, 36, 16, '#D4C2A8', 2.5);
    c.restore();
    c.restore();
  }

  const fullTicketFade = smooth((m - 0.84) / 0.16);
  if (fullTicketFade < 0.99) {
    c.save();
    c.globalAlpha = overheadIn * (1 - fullTicketFade * 0.98);
    c.translate(hx, hy);
    c.rotate(hRot);
    c.scale(hScale, hScale);

    const curW = lerp(328, 236, m);
    const curH = lerp(328, 304, m);
    const curR = lerp(164, 9, m);

    fillRRect(
      c,
      -curW / 2 + 10,
      -curH / 2 + 14,
      curW,
      curH,
      curR,
      'rgba(48, 26, 12, 0.24)',
    );

    const shellCol = mixRGB([251, 246, 236], [252, 244, 226], m);
    fillRRect(c, -curW / 2, -curH / 2, curW, curH, curR, shellCol);
    strokeRRect(
      c,
      -curW / 2,
      -curH / 2,
      curW,
      curH,
      curR,
      mixRGB([206, 190, 166], [213, 190, 154], m),
      lerp(5, 1.8, m),
    );

    const cremaX = 0;
    const cremaY = lerp(0, -56, m);
    const cremaR = lerp(142, 28, m);
    const cremaCol = mixRGB([124, 65, 34], [140, 78, 41], m);
    fillCircle(c, cremaX, cremaY, cremaR, cremaCol);

    if (m < 0.85) {
      c.beginPath();
      c.arc(cremaX, cremaY, cremaR * 0.92, 0, TAU);
      c.strokeStyle = 'rgba(222, 158, 86, ' + (0.65 * (1 - m)).toFixed(3) + ')';
      c.lineWidth = lerp(10, 2, m);
      c.stroke();
    }

    c.save();
    c.translate(cremaX, cremaY);
    const spin = (1 - m) * 0.45;
    c.rotate(spin);

    if (m < 0.82) {
      const petA = 1 - m / 0.82;
      for (let leaf = 0; leaf < 5; leaf++) {
        const ly = lerp(-cremaR * 0.52, cremaR * 0.42, leaf / 4);
        const lw = cremaR * (0.28 + (1 - abs(leaf - 2) / 3) * 0.36);
        c.beginPath();
        c.moveTo(0, ly + 8);
        c.quadraticCurveTo(-lw, ly - 16, -lw * 0.45, ly - 28);
        c.quadraticCurveTo(0, ly - 8, 0, ly + 8);
        c.quadraticCurveTo(lw, ly - 16, lw * 0.45, ly - 28);
        c.quadraticCurveTo(0, ly - 8, 0, ly + 8);
        c.fillStyle = 'rgba(255, 248, 236, ' + (0.9 * petA).toFixed(3) + ')';
        c.fill();
      }
    }

    c.beginPath();
    for (let k = 0; k <= 40; k++) {
      const f = k / 40;
      const ang = f * PI * 3.2 - PI * 0.4;
      const rad = f * (cremaR - lerp(18, 6, m));
      const sx = cos(ang) * rad;
      const sy = sin(ang) * rad;
      if (k === 0) c.moveTo(sx, sy);
      else c.lineTo(sx, sy);
    }
    c.strokeStyle = mixRGB([255, 247, 234], [94, 50, 27], m * 0.6);
    c.lineWidth = lerp(8.5, 2.6, m);
    c.lineCap = 'round';
    c.stroke();
    c.restore();

    if (m > 0.42) {
      const lineFade = smooth((m - 0.42) / 0.45);
      c.globalAlpha *= lineFade;
      for (let r = 0; r < 3; r++) {
        fillRRect(
          c,
          -curW * 0.36,
          18 + r * 38,
          curW * 0.72,
          3,
          1.5,
          'rgba(90, 56, 36, 0.35)',
        );
      }
    }
    c.restore();
  }

  if (fullTicketFade > 0.01) {
    drawOrderTicket(c, {
      x: hx,
      y: hy,
      scale: hScale,
      rot: hRot,
      alpha: overheadIn * fullTicketFade,
      showClip: true,
      writeProg: 1,
      effectStamp: 1,
      checkSeal,
      swirlHighlight: 1 - fullTicketFade * 0.4,
    });
  }

  c.restore();
}

export default function draw(c, state = {}) {
  const {
    i = 0,
    u = 0,
    p: rawP,
    duration = 42,
    scenes = [],
    words = [],
  } = state;

  const p = rawP !== undefined ? rawP : i + u;

  const p0_ticket = 0 + wordU(words, scenes, duration, 0, 'ticket', 0.24);
  const p0_cup = 0 + wordU(words, scenes, duration, 0, 'cup', 0.62);
  const p0_empty = 0 + wordU(words, scenes, duration, 0, 'empty', 0.8);

  const p1_effect = 1 + wordU(words, scenes, duration, 1, 'effect', 0.14);
  const p1_write = 1 + wordU(words, scenes, duration, 1, 'writing', 0.36);
  const p1_doesnt = 1 + wordU(words, scenes, duration, 1, 'doesnt', 0.72);

  const p2_follow = 2 + wordU(words, scenes, duration, 2, 'follow', 0.04);
  const p2_runtime = 2 + wordU(words, scenes, duration, 2, 'runtime', 0.28);
  const p2_grinder = 2 + wordU(words, scenes, duration, 2, 'grinder', 0.46);
  const p2_nothing = 2 + wordU(words, scenes, duration, 2, 'nothing', 0.8);

  const p3_tank = 3 + wordU(words, scenes, duration, 3, 'water', 0.06);
  const p3_freeze = 3 + wordU(words, scenes, duration, 3, 'freeze', 0.34);
  const p3_three = 3 + wordU(words, scenes, duration, 3, 'three', 0.58);

  const p4_drink = 4 + wordU(words, scenes, duration, 4, 'drink', 0.05);
  const p4_error = 4 + wordU(words, scenes, duration, 4, 'error', 0.28);
  const p4_machine = 4 + wordU(words, scenes, duration, 4, 'machine', 0.52);
  const p4_type = 4 + wordU(words, scenes, duration, 4, 'effect', 0.74);

  const p5_handle = 5 + wordU(words, scenes, duration, 5, 'handle', 0.06);
  const p5_refill = 5 + wordU(words, scenes, duration, 5, 'refill', 0.24);
  const p5_brew = 5 + wordU(words, scenes, duration, 5, 'brew', 0.48);
  const p5_broken = 5 + wordU(words, scenes, duration, 5, 'broken', 0.68);

  const p6_milk = 6 + wordU(words, scenes, duration, 6, 'milk', 0.06);
  const p6_swirl = 6 + wordU(words, scenes, duration, 6, 'swirl', 0.28);
  const p6_same = 6 + wordU(words, scenes, duration, 6, 'same', 0.64);
  const p6_ran = 6 + wordU(words, scenes, duration, 6, 'ran', 0.82);

  const avgSceneSec = duration > 0 ? duration / max(1, scenes.length || 7) : 6;
  const flowP = flowTime(p, p3_freeze, p5_handle, 0.06);
  const flowT = flowP * avgSceneSec;

  const freezeAmt =
    smooth(remap(p, p3_freeze - 0.02, p3_freeze + 0.12)) *
    (1 - smooth(remap(p, p5_handle - 0.02, p5_handle + 0.14)));

  const camKeys = [
    [0.0, 620, 200, 1.55, -0.015],
    [p0_ticket + 0.16, 620, 235, 1.52, -0.01],
    [p0_cup, 400, 442, 1.92, 0.018],
    [p0_empty + 0.08, 390, 434, 2.22, 0.025],
    [p1_effect, 515, 360, 1.18, 0.0],
    [p1_write + 0.08, 345, 345, 1.66, -0.018],
    [p1_doesnt + 0.02, 540, 412, 1.48, 0.012],
    [p2_follow + 0.08, 665, 325, 1.24, -0.018],
    [p2_runtime + 0.06, 822, 290, 1.88, 0.012],
    [p2_grinder + 0.06, 840, 322, 2.02, -0.012],
    [p2_nothing - 0.04, 410, 434, 2.05, 0.022],
    [p3_tank + 0.06, 615, 368, 2.04, -0.01],
    [p3_freeze + 0.14, 635, 348, 1.03, 0.0],
    [p3_three + 0.12, 635, 326, 1.01, 0.0],
    [p4_drink + 0.08, 535, 330, 1.18, -0.01],
    [p4_error + 0.08, 625, 324, 1.2, 0.0],
    [p4_machine + 0.08, 735, 324, 1.18, 0.01],
    [p4_type + 0.06, 635, 318, 1.0, 0.0],
    [p5_handle + 0.12, 575, 310, 1.62, -0.015],
    [p5_refill + 0.12, 575, 312, 1.64, -0.012],
    [p5_brew + 0.08, 435, 424, 1.86, 0.015],
    [p5_broken + 0.08, 865, 315, 1.54, -0.018],
    [p6_milk + 0.08, 432, 426, 2.04, 0.012],
    [p6_swirl + 0.02, 390, 428, 2.38, 0.0],
    [7.0, 390, 428, 2.38, 0.0],
  ];

  for (let k = 1; k < camKeys.length; k++) {
    if (camKeys[k][0] <= camKeys[k - 1][0] + 0.02) {
      camKeys[k][0] = camKeys[k - 1][0] + 0.02;
    }
  }
  const [camX, camY, camZoom, camTilt] = sampleTrack(camKeys, p);

  const bellBounce =
    p >= p0_ticket - 0.02 && p < p0_ticket + 0.35
      ? abs(dampedWave(p - (p0_ticket - 0.02), 28, 10))
      : 0;

  const powerOn = smooth(remap(p, p2_runtime - 0.02, p2_runtime + 0.08));

  const gSpin1 = pulseIntegral(p, p2_grinder - 0.04, p2_nothing - 0.02, 0.07);
  const gSpin2 = pulseIntegral(p, p5_brew - 0.06, p5_broken - 0.02, 0.06);
  const grinderAngle = (gSpin1 + gSpin2 * 0.7) * 34;
  const grinderShake =
    smooth(remap(p, p2_grinder - 0.02, p2_grinder + 0.06)) *
      (1 - smooth(remap(p, p2_nothing - 0.08, p2_nothing))) +
    0.5 *
      smooth(remap(p, p5_brew - 0.04, p5_brew + 0.04)) *
      (1 - smooth(remap(p, p5_broken - 0.06, p5_broken)));

  const cutawayReveal = max(
    smooth(remap(p, p2_grinder - 0.08, p2_grinder + 0.06)) *
      (1 - smooth(remap(p, p2_nothing + 0.04, p3_tank + 0.1))),
    0.75 *
      smooth(remap(p, p5_broken - 0.06, p5_broken + 0.06)) *
      (1 - smooth(remap(p, 5.92, 6.06))),
  );

  const beansFallProg =
    remap(p, p2_grinder - 0.02, p2_nothing + 0.02) *
    (1 - smooth(remap(p, p2_nothing + 0.04, p3_tank)));

  const leverPull = max(
    smooth(remap(p, p2_nothing - 0.1, p2_nothing - 0.02)) *
      (1 - smooth(remap(p, p3_tank, p3_tank + 0.14))),
    smooth(remap(p, p5_brew - 0.04, p5_brew + 0.05)) *
      (1 - smooth(remap(p, 5.95, 6.12))),
  );

  let gaugeBar = 0;
  if (p < p2_runtime - 0.02) {
    gaugeBar =
      p > p1_doesnt && p < p1_doesnt + 0.16
        ? 0.45 * abs(dampedWave(p - p1_doesnt, 36, 16))
        : 0;
  } else if (p < p2_nothing + 0.06) {
    const rise =
      easeOutBack(remap(p, p2_runtime, p2_runtime + 0.18), 1.1) * 7.8;
    const sputter = remap(p, p2_nothing - 0.06, p2_nothing + 0.05);
    gaugeBar =
      rise * (1 - smooth(sputter)) +
      sin(sputter * 22) * 1.4 * sin(sputter * PI);
  } else if (p < p5_brew - 0.04) {
    gaugeBar = 0;
  } else {
    const retryRise = easeOutBack(
      remap(p, p5_brew - 0.02, p5_brew + 0.16),
      1.25,
    );
    gaugeBar = retryRise * 9.0 + sin(flowT * 4.2) * 0.18;
  }

  let squashX = 1;
  let squashY = 1;
  if (p >= p2_runtime - 0.02 && p < p2_runtime + 0.35) {
    const w = dampedWave(p - (p2_runtime - 0.02), 26, 9);
    squashY += w * 0.055;
    squashX -= w * 0.04;
  }
  if (p >= p2_nothing - 0.1 && p < p3_tank + 0.18) {
    const strain = sin(remap(p, p2_nothing - 0.1, p2_nothing) * PI);
    const slump =
      smooth(remap(p, p2_nothing, p2_nothing + 0.1)) *
      (1 - smooth(remap(p, p3_tank + 0.02, p3_tank + 0.18)));
    squashY += strain * 0.032 - slump * 0.035;
    squashX += -strain * 0.024 + slump * 0.028;
  }
  if (p >= p5_brew - 0.02 && p < p5_brew + 0.32) {
    const w = dampedWave(p - (p5_brew - 0.02), 24, 9);
    squashY += w * 0.045;
    squashX -= w * 0.032;
  }

  const kettlePourProg = remap(p, p5_handle + 0.04, p5_brew - 0.02);
  const waterLevel =
    easeInOutCubic(remap(p, p5_refill - 0.02, p5_brew - 0.06)) * 0.9;
  const waterSlosh =
    smooth(remap(p, p5_refill - 0.02, p5_refill + 0.06)) *
    (1 - smooth(remap(p, p5_brew - 0.08, p5_brew + 0.12)));
  const lidOpen =
    easeOutBack(remap(p, p5_handle + 0.02, p5_handle + 0.14), 1.1) *
    (1 - easeInOutCubic(remap(p, p5_brew - 0.12, p5_brew - 0.02)));

  const dryDropProg = clamp(
    remap(flowP, p3_tank + 0.04, p3_freeze + 0.16),
    0,
    0.62,
  );
  const tankAlert =
    smooth(remap(p, p3_tank - 0.04, p3_tank + 0.08)) *
    (1 - smooth(remap(p, p5_refill + 0.04, p5_refill + 0.16)));

  const dryPuffProg = remap(p, p2_nothing - 0.02, p2_nothing + 0.24);

  const espressoStream =
    smooth(remap(p, p5_brew + 0.03, p5_brew + 0.1)) *
    (1 - smooth(remap(p, p5_broken + 0.16, p5_broken + 0.28)));
  const espressoFill = easeInOutCubic(
    remap(p, p5_brew + 0.06, p5_broken + 0.22),
  );
  const retryArrow =
    smooth(remap(p, p5_brew - 0.08, p5_brew + 0.02)) *
    (1 - smooth(remap(p, p5_brew + 0.14, p5_brew + 0.24)));

  const milkPourProg = remap(p, p6_milk - 0.04, p6_swirl + 0.1);
  const milkSwirl = easeInOutCubic(remap(p, p6_milk + 0.08, p6_swirl + 0.08));

  const cupTiltPeek = max(
    smooth(remap(p, p0_cup - 0.04, p0_empty + 0.06)) *
      (1 - smooth(remap(p, p1_effect - 0.04, p1_effect + 0.14))),
    0.85 * smooth(remap(p, p6_milk, p6_swirl + 0.06)),
  );
  const ghostCapp =
    smooth(remap(p, p3_three + 0.02, p4_drink + 0.08)) *
    (1 - smooth(remap(p, p5_handle - 0.02, p5_handle + 0.1)));

  const xrayGlow =
    smooth(remap(p, p4_machine - 0.02, p4_machine + 0.1)) *
    (1 - smooth(remap(p, p5_handle - 0.02, p5_handle + 0.1)));

  const brokenBranchProg = remap(p, p5_broken - 0.02, 6.02);

  c.fillStyle = '#EBD8B7';
  c.fillRect(0, 0, 1280, 720);

  const overheadIn = smooth(remap(p, p6_swirl - 0.04, p6_swirl + 0.12));

  if (overheadIn < 0.995) {
    c.save();
    c.translate(640, 360);
    c.rotate(camTilt);
    c.scale(camZoom, camZoom);
    c.translate(-camX, -camY);

    drawCafeStage(c, freezeAmt, flowT, bellBounce, 1);

    drawEspressoMachine(c, {
      flowT,
      squashX,
      squashY,
      grinderShake,
      powerOn,
      gaugeBar,
      leverPull,
      cutawayReveal,
      grinderAngle,
      beansFallProg,
      waterLevel,
      waterSlosh,
      lidOpen,
      dryDropProg,
      dryPuffProg,
      espressoStream,
      xrayGlow,
      tankAlert,
      retryArrow,
    });

    drawCup(c, {
      x: 390,
      y: 492,
      scale: 1.0,
      tiltPeek: cupTiltPeek,
      espressoFill,
      milkSwirl,
      steamLevel: espressoFill * (1 - freezeAmt),
      flowT,
      ghostCapp,
      cupWobble: p < 0.8 ? dampedWave(max(0, p - p0_cup), 16, 8) * 0.04 : 0,
    });

    drawCopperKettle(c, kettlePourProg, flowT);

    drawMilkPitcher(c, milkPourProg, flowT);

    drawBrokenGrinderBranch(c, brokenBranchProg, flowT);

    if (p < p2_runtime + 0.08) {
      const slideIn = easeOutCubic(remap(p, 0.04, p0_ticket + 0.14));
      const liftToCenter = easeInOutCubic(
        remap(p, p1_effect - 0.14, p1_effect + 0.14),
      );
      const swoopToSlot = easeInOutCubic(
        remap(p, p2_follow - 0.04, p2_runtime + 0.02),
      );

      let tx = lerp(190, 630, slideIn);
      let ty = 264;
      let tScale = 0.88;
      let tRot = dampedWave(max(0, p - 0.06), 14, 4.2) * 0.18;

      if (liftToCenter > 0) {
        tx = lerp(tx, 315, liftToCenter);
        ty = lerp(ty, 336, liftToCenter);
        tScale = lerp(0.88, 1.06, liftToCenter);
        tRot = lerp(tRot, -0.04, liftToCenter);
      }

      let tAlpha = 1;
      if (swoopToSlot > 0) {
        tx = lerp(315, 898, swoopToSlot);
        ty = lerp(336, 224, swoopToSlot) - sin(swoopToSlot * PI) * 145;
        tScale = lerp(1.06, 0.34, swoopToSlot);
        tRot = lerp(-0.04, 0.22, swoopToSlot);
        tAlpha = 1 - smooth(remap(swoopToSlot, 0.78, 1.0));
      }

      const writeProg = clamp(remap(p, p1_write - 0.02, p1_doesnt - 0.06));
      const effectStamp = smooth(remap(p, p1_effect + 0.02, p1_effect + 0.14));

      drawOrderTicket(c, {
        x: tx,
        y: ty,
        scale: tScale,
        rot: tRot,
        alpha: tAlpha,
        showClip: liftToCenter < 0.35,
        writeProg,
        effectStamp,
        checkSeal: 0,
      });

      if (p > p1_write - 0.08 && p < p1_doesnt + 0.08) {
        const penIn = smooth(remap(p, p1_write - 0.08, p1_write + 0.04));
        const penOut = 1 - smooth(remap(p, p1_doesnt - 0.08, p1_doesnt + 0.04));
        const stepIdx = min(2, floor(writeProg * 3));
        const stepLocal = clamp(writeProg * 3 - stepIdx);
        const penX = tx - 56 + stepLocal * 116 + sin(stepLocal * 18) * 3;
        const penY = ty + 20 + stepIdx * 40 + cos(stepLocal * 18) * 2;
        drawFountainPen(
          c,
          penX,
          penY,
          -0.08 + sin(stepLocal * 14) * 0.04,
          penIn * penOut,
        );
      }
    }

    c.restore();
  }

  if (p > p3_freeze - 0.02 && p < p3_freeze + 0.28) {
    const ringP = remap(p, p3_freeze - 0.02, p3_freeze + 0.26);
    c.save();
    c.beginPath();
    c.arc(640, 360, 40 + easeOutCubic(ringP) * 860, 0, TAU);
    c.strokeStyle =
      'rgba(130, 224, 240, ' + (0.65 * (1 - ringP)).toFixed(3) + ')';
    c.lineWidth = 6 * (1 - ringP) + 1;
    c.stroke();
    c.restore();
  }

  drawTypeOverlay(c, {
    ringsProg: remap(p, p3_three - 0.02, 4.02),
    slot1: remap(p, p4_drink - 0.02, p4_drink + 0.16),
    slot2: remap(p, p4_error - 0.02, p4_error + 0.16),
    slot3: remap(p, p4_machine - 0.02, p4_machine + 0.16),
    dockProg: remap(p, p4_type - 0.04, p4_type + 0.16),
    fadeOut: smooth(remap(p, p5_handle - 0.02, p5_handle + 0.12)),
    tankBeam: smooth(remap(p, 4.86, 5.02)),
    flowT,
    camX,
    camY,
    camZoom,
    camTilt,
  });

  if (overheadIn > 0.01) {
    drawSwirlToTicketMorph(c, {
      overheadIn,
      morph: remap(p, p6_swirl + 0.06, p6_same + 0.02),
      settle: remap(p, p6_same - 0.02, p6_ran + 0.06),
      checkSeal: remap(p, p6_ran - 0.02, p6_ran + 0.12),
      flowT,
    });
  }

  const vig = c.createRadialGradient(640, 360, 420, 640, 360, 820);
  vig.addColorStop(0, 'rgba(26, 16, 10, 0)');
  vig.addColorStop(1, 'rgba(26, 16, 10, 0.24)');
  c.fillStyle = vig;
  c.fillRect(0, 0, 1280, 720);
}

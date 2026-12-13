export default function draw(c, state) {
  const {
    t = 0,
    i: rawI = 0,
    u: rawU = 0,
    p: rawP,
    scenes = [],
    words = [],
  } = state || {};

  const W = 1280;
  const H = 720;
  const TAU = Math.PI * 2;
  const PI = Math.PI;

  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, k) => a + (b - a) * k;
  const seg = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
  const smooth = (x) => {
    const k = clamp(x);
    return k * k * (3 - 2 * k);
  };
  const smoother = (x) => {
    const k = clamp(x);
    return k * k * k * (k * (k * 6 - 15) + 10);
  };
  const easeOutCubic = (x) => {
    const k = 1 - clamp(x);
    return 1 - k * k * k;
  };
  const easeInCubic = (x) => {
    const k = clamp(x);
    return k * k * k;
  };
  const easeOutBack = (x, s = 1.65) => {
    const k = clamp(x) - 1;
    return 1 + (s + 1) * k * k * k + s * k * k;
  };
  const springVal = (x, zeta = 0.44, omega = 13) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const wd = omega * Math.sqrt(Math.max(0.01, 1 - zeta * zeta));
    const env = Math.exp(-zeta * omega * x);
    return (
      1 -
      env *
        (Math.cos(wd * x) +
          (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * x))
    );
  };
  const springImpulse = (x, decay = 7.5, freq = 18) => {
    if (x <= 0 || x >= 1) return 0;
    return Math.exp(-decay * x) * Math.sin(freq * x);
  };
  const hash = (n) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  };

  const mixRGB = (a, b, k) => {
    const f = clamp(k);
    const r = Math.round(lerp(a[0], b[0], f));
    const g = Math.round(lerp(a[1], b[1], f));
    const bl = Math.round(lerp(a[2], b[2], f));
    return `rgb(${r},${g},${bl})`;
  };
  const rgba = (rgb, a) =>
    `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${clamp(a, 0, 1).toFixed(3)})`;

  const i = clamp(Math.floor(rawI), 0, 5);
  const u = clamp(rawU, 0, 1);
  const p = rawP !== undefined ? clamp(rawP, 0, 6) : i + u;

  function sceneSpan(idx) {
    if (!scenes || !scenes.length) return { start: idx * 6, dur: 6 };
    const clamped = clamp(idx, 0, scenes.length - 1);
    let framesBefore = 0;
    for (let k = 0; k < clamped; k++) framesBefore += scenes[k].frames || 360;
    return {
      start: framesBefore / 60,
      dur: Math.max(0.5, (scenes[clamped].frames || 360) / 60),
    };
  }

  function wordU(lineIdx, targetWord, fallbackU, occurrence = 0) {
    if (!words || !words.length) return fallbackU;
    const { start, dur } = sceneSpan(lineIdx);
    const needle = targetWord.toLowerCase();
    let seen = 0;
    for (let k = 0; k < words.length; k++) {
      const w = words[k];
      if (w && w[2] === lineIdx && typeof w[1] === 'string') {
        const clean = w[1].toLowerCase().replace(/[^a-z0-9]/g, '');
        if (clean === needle) {
          if (seen === occurrence) {
            return clamp((w[0] - start) / dur, 0.04, 0.94);
          }
          seen++;
        }
      }
    }
    return fallbackU;
  }

  function rrectPath(x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5));
    c.beginPath();
    c.moveTo(x + rr, y);
    c.lineTo(x + w - rr, y);
    c.arcTo(x + w, y, x + w, y + rr, rr);
    c.lineTo(x + w, y + h - rr);
    c.arcTo(x + w, y + h, x + w - rr, y + h, rr);
    c.lineTo(x + rr, y + h);
    c.arcTo(x, y + h, x, y + h - rr, rr);
    c.lineTo(x, y + rr);
    c.arcTo(x, y, x + rr, y, rr);
    c.closePath();
  }

  function fillRRect(x, y, w, h, r, fill) {
    rrectPath(x, y, w, h, r);
    c.fillStyle = fill;
    c.fill();
  }

  function strokeRRect(x, y, w, h, r, stroke, lw = 2) {
    rrectPath(x, y, w, h, r);
    c.strokeStyle = stroke;
    c.lineWidth = lw;
    c.stroke();
  }

  function fillCircle(x, y, r, fill) {
    if (r <= 0.1) return;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fillStyle = fill;
    c.fill();
  }

  function radialGlow(x, y, r0, r1, col, alpha) {
    if (alpha <= 0.005 || r1 <= 0.5) return;
    const g = c.createRadialGradient(x, y, r0, x, y, r1);
    g.addColorStop(0, rgba(col, alpha));
    g.addColorStop(0.45, rgba(col, alpha * 0.38));
    g.addColorStop(1, rgba(col, 0));
    fillCircle(x, y, r1, g);
  }

  function drawGear(cx, cy, outerR, innerR, teeth, rot, fill, holeCol) {
    c.save();
    c.translate(cx, cy);
    c.rotate(rot);
    c.beginPath();
    const step = TAU / teeth;
    for (let k = 0; k < teeth; k++) {
      const a0 = k * step;
      const a1 = a0 + step * 0.22;
      const a2 = a0 + step * 0.45;
      const a3 = a0 + step * 0.68;
      const rIn = outerR * 0.84;
      if (k === 0) c.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
      else c.lineTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
      c.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
      c.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      c.lineTo(Math.cos(a3) * rIn, Math.sin(a3) * rIn);
    }
    c.closePath();
    c.fillStyle = fill;
    c.fill();

    fillCircle(0, 0, outerR * 0.64, holeCol);
    fillCircle(0, 0, innerR * 1.15, fill);
    for (let s = 0; s < 4; s++) {
      const ang = (s * PI) / 2;
      c.save();
      c.rotate(ang);
      fillRRect(
        -outerR * 0.65,
        -outerR * 0.08,
        outerR * 1.3,
        outerR * 0.16,
        2,
        fill,
      );
      c.restore();
    }
    fillCircle(0, 0, innerR * 0.52, holeCol);
    c.restore();
  }

  function drawSpiralSpring(cx, cy, maxR, windAmt, glowAmt) {
    const turns = 2.6 + windAmt * 1.15;
    const pts = 84;
    const minR = 4.5;
    const outerReach = maxR * (0.94 - clamp(windAmt, 0, 2.2) * 0.13);
    const startAng = -windAmt * 2.1;

    c.save();
    c.translate(cx, cy);

    if (glowAmt > 0.01) {
      radialGlow(0, 0, 2, maxR * 1.15, [255, 198, 88], 0.42 * glowAmt);
    }

    c.beginPath();
    for (let k = 0; k <= pts; k++) {
      const frac = k / pts;
      const ang = startAng + frac * turns * TAU;
      const r = lerp(
        minR,
        outerReach,
        Math.pow(frac, 0.92 - clamp(windAmt, 0, 2) * 0.06),
      );
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (k === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = 4.2;
    c.strokeStyle = mixRGB(
      [112, 146, 178],
      [255, 212, 108],
      clamp(glowAmt * 1.15, 0, 1),
    );
    c.stroke();

    c.lineWidth = 1.5;
    c.strokeStyle = mixRGB(
      [195, 224, 245],
      [255, 248, 214],
      clamp(glowAmt, 0, 1),
    );
    c.stroke();

    fillCircle(0, 0, 5.2, '#e6b24c');
    fillCircle(0, 0, 2.2, '#693c18');
    c.restore();
  }

  function drawParcel(x, y, rot, swingTag) {
    c.save();
    c.translate(x, y);
    c.rotate(rot);

    fillRRect(-22, -16, 44, 34, 5, '#9d6230');

    const g = c.createLinearGradient(-22, -18, 22, 16);
    g.addColorStop(0, '#e8b376');
    g.addColorStop(0.6, '#d69756');
    g.addColorStop(1, '#ba793d');
    fillRRect(-22, -18, 44, 33, 5, g);

    fillRRect(-20, -16, 40, 6, 2, 'rgba(255,244,218,0.28)');

    fillRRect(-3.5, -18.5, 7, 34, 2, '#d84747');
    fillRRect(-22.5, -3.5, 45, 7, 2, '#d84747');

    c.strokeStyle = '#e85a5a';
    c.lineWidth = 2.8;
    c.beginPath();
    c.ellipse(-7, -20.5, 6.5, 3.6, -0.35, 0, TAU);
    c.ellipse(7, -20.5, 6.5, 3.6, 0.35, 0, TAU);
    c.stroke();
    fillCircle(0, -18.5, 3.2, '#c73838');

    c.save();
    c.translate(6, -15);
    c.rotate(0.25 + swingTag);
    c.strokeStyle = '#f2dec0';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(10, 6);
    c.stroke();
    c.translate(10, 6);
    c.rotate(0.2);
    fillRRect(0, -4, 13, 8, 2, '#f9f0dc');
    fillCircle(2.5, 0, 1.2, '#c73838');
    c.restore();
    c.restore();
  }

  function drawPip(pip) {
    const {
      x,
      y,
      lean = 0,
      squash = 1,
      wheelAngle = 0,
      keyAngle = 0,
      springWind = 0,
      springGlow = 0,
      cutaway = 0,
      eyeMood = 'happy',
      lookX = 0.25,
      lookY = 0,
      blink = 0,
      antLag = 0,
      hasParcel = 1,
      parcelLift = 0,
      armPoke = 0,
      wavePhase = 0,
      rimColor = null,
      rimAlpha = 0,
      scale = 1,
      facing = 1,
      shadowScale = 1,
      sighAmt = 0,
    } = pip;

    c.save();
    c.translate(x, y);
    c.scale(scale, scale);

    if (shadowScale > 0.02) {
      c.save();
      c.scale(1, 0.26);
      fillCircle(
        0,
        4,
        44 * shadowScale,
        `rgba(6,10,20,${(0.45 * shadowScale).toFixed(3)})`,
      );
      c.restore();
    }

    c.scale(Math.abs(facing) < 0.08 ? (facing < 0 ? -0.08 : 0.08) : facing, 1);

    const sx = 1 / Math.sqrt(Math.max(0.65, squash));
    const sy = squash;
    c.scale(sx, sy);

    const wheelR = 23;
    const axleY = -wheelR;

    c.save();
    c.translate(0, axleY);

    fillCircle(0, 0, wheelR, '#1b2230');

    c.save();
    c.rotate(wheelAngle);
    for (let k = 0; k < 10; k++) {
      const a = (k * TAU) / 10;
      c.save();
      c.rotate(a);
      fillRRect(wheelR - 3.2, -2.6, 4.4, 5.2, 1.5, '#2b3549');
      c.restore();
    }

    fillCircle(0, 0, wheelR * 0.64, '#d99a36');
    fillCircle(0, 0, wheelR * 0.5, '#222b3d');
    c.strokeStyle = '#f2c464';
    c.lineWidth = 3.2;
    for (let s = 0; s < 4; s++) {
      const a = (s * PI) / 4;
      c.beginPath();
      c.moveTo(Math.cos(a) * -wheelR * 0.5, Math.sin(a) * -wheelR * 0.5);
      c.lineTo(Math.cos(a) * wheelR * 0.5, Math.sin(a) * wheelR * 0.5);
      c.stroke();
    }
    c.restore();

    fillCircle(0, 0, 6.2, '#f5cc72');
    fillCircle(0, 0, 2.8, '#8a4622');
    c.restore();

    c.save();
    c.translate(0, axleY);
    c.rotate(lean);

    c.strokeStyle = '#9a5828';
    c.lineWidth = 4.5;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-7, 0);
    c.lineTo(-10, -24);
    c.moveTo(7, 0);
    c.lineTo(10, -24);
    c.stroke();

    c.strokeStyle = '#e7b24c';
    c.lineWidth = 2.4;
    c.beginPath();
    for (let k = 0; k <= 4; k++) {
      const yy = -6 - k * 4.2;
      const xx = k % 2 === 0 ? -4.5 : 4.5;
      if (k === 0) c.moveTo(0, -4);
      else c.lineTo(xx, yy);
    }
    c.stroke();

    c.beginPath();
    c.arc(0, 0, wheelR + 4.5, PI * 1.16, PI * 1.84);
    c.strokeStyle = '#a85a2b';
    c.lineWidth = 5;
    c.stroke();

    if (hasParcel > 0.05) {
      c.save();
      c.translate(16, -46);
      c.rotate(-0.2 - parcelLift * 0.25);
      c.strokeStyle = '#a96223';
      c.lineWidth = 7;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(22, -4);
      c.stroke();
      c.restore();
    }

    c.save();
    c.translate(-35, -56);
    c.rotate(-0.18);

    fillRRect(-5, -8, 10, 16, 3, '#8f4b24');

    fillRRect(-28, -3.5, 25, 7, 3, '#d99a36');
    fillRRect(-28, -2.5, 25, 2.2, 1, '#ffe294');

    const wingScale = Math.cos(keyAngle);
    const absWing = Math.abs(wingScale);
    const wingH = Math.max(3.5, 21 * absWing);
    const wingCol = mixRGB(
      [205, 138, 42],
      [255, 224, 128],
      0.35 + 0.65 * absWing,
    );
    const edgeCol = '#8a4c1e';

    c.save();
    c.translate(-34, 0);

    for (const dir of [-1, 1]) {
      const cyLoop = dir * (wingH * 0.62 + 3.2);
      const rx = 11.5;
      const ry = Math.max(2.6, wingH * 0.56);
      c.beginPath();
      c.ellipse(0, cyLoop, rx, ry, 0, 0, TAU);
      c.fillStyle = wingCol;
      c.fill();
      c.lineWidth = 2.2;
      c.strokeStyle = edgeCol;
      c.stroke();

      if (absWing > 0.28) {
        c.beginPath();
        c.ellipse(0, cyLoop, rx * 0.48, ry * 0.48, 0, 0, TAU);
        c.fillStyle = 'rgba(18,26,44,0.85)';
        c.fill();
      }
    }

    fillRRect(-4.5, -wingH * 0.5 - 2, 9, wingH + 4, 3, '#f7cd6d');
    if (springGlow > 0.05) {
      radialGlow(0, 0, 2, 34, [255, 212, 105], 0.35 * springGlow);
    }
    c.restore();
    c.restore();

    c.save();
    c.translate(-4, -104);
    c.beginPath();
    c.moveTo(0, 2);
    const tipX = -5 + antLag * 24;
    const tipY = -26 + Math.abs(antLag) * 4;
    c.quadraticCurveTo(antLag * 8, -13, tipX, tipY);
    c.strokeStyle = '#c88030';
    c.lineWidth = 3.2;
    c.lineCap = 'round';
    c.stroke();
    fillCircle(tipX, tipY, 5.2, '#ffe18c');
    radialGlow(tipX, tipY, 1, 15, [255, 218, 118], 0.55);
    c.restore();

    const bodyGrad = c.createLinearGradient(-34, -106, 36, -18);
    bodyGrad.addColorStop(0, '#fae08a');
    bodyGrad.addColorStop(0.32, '#f0b643');
    bodyGrad.addColorStop(0.76, '#d98826');
    bodyGrad.addColorStop(1, '#a95b1c');
    fillRRect(-37, -106, 74, 86, 34, bodyGrad);

    c.save();
    rrectPath(-37, -106, 74, 86, 34);
    c.clip();
    fillRRect(-30, -104, 48, 22, 12, 'rgba(255,248,218,0.28)');

    fillRRect(-22, -46, 56, 32, 14, '#f5e7ca');
    fillRRect(-22, -46, 56, 6, 3, '#e2cea7');

    fillCircle(-12, -32, 2.2, '#9c5628');
    fillCircle(24, -32, 2.2, '#9c5628');

    c.strokeStyle = 'rgba(138,70,30,0.45)';
    c.lineWidth = 2;
    c.lineCap = 'round';
    for (let v = 0; v < 3; v++) {
      c.beginPath();
      c.moveTo(-28, -56 + v * 6);
      c.lineTo(-19, -56 + v * 6);
      c.stroke();
    }

    if (rimColor && rimAlpha > 0.01) {
      const rg = c.createLinearGradient(38, -60, 0, -60);
      rg.addColorStop(0, rgba(rimColor, rimAlpha * 0.72));
      rg.addColorStop(1, rgba(rimColor, 0));
      c.fillStyle = rg;
      c.fillRect(-38, -108, 78, 90);
    }
    c.restore();

    strokeRRect(-37, -106, 74, 86, 34, 'rgba(72,36,16,0.45)', 2);

    if (cutaway > 0.01) {
      c.save();
      c.globalAlpha = clamp(cutaway, 0, 1);
      const cwX = -10;
      const cwY = -56;
      const cwR = 23 * (0.75 + 0.25 * cutaway);

      fillCircle(cwX, cwY, cwR + 3.5, '#6e3b1b');
      fillCircle(cwX, cwY, cwR + 1.5, '#f2c363');
      fillCircle(cwX, cwY, cwR - 1, '#141722');
      c.save();
      c.beginPath();
      c.arc(cwX, cwY, cwR - 1.5, 0, TAU);
      c.clip();

      drawGear(
        cwX + 12,
        cwY - 11,
        10,
        4,
        8,
        -springWind * 3.8,
        '#b88234',
        '#141722',
      );
      drawSpiralSpring(cwX - 1, cwY + 1, cwR - 3, springWind, springGlow);

      c.beginPath();
      c.arc(cwX - 7, cwY - 7, cwR * 0.55, 0, TAU);
      c.fillStyle = 'rgba(255,250,235,0.10)';
      c.fill();
      c.restore();
      c.restore();
    }

    const vx = -10;
    const vy = -94;
    const vw = 44;
    const vh = 34;
    fillRRect(vx - 2, vy - 2, vw + 4, vh + 4, 15, '#7c431f');
    const vg = c.createLinearGradient(vx, vy, vx, vy + vh);
    vg.addColorStop(0, '#0f1829');
    vg.addColorStop(1, '#1c2b44');
    fillRRect(vx, vy, vw, vh, 13, vg);

    if (rimColor && rimAlpha > 0.01) {
      fillRRect(vx, vy, vw, vh, 13, rgba(rimColor, rimAlpha * 0.22));
    }

    const eyeCol =
      eyeMood === 'startled'
        ? '#ffd08a'
        : eyeMood === 'joy'
          ? '#8effb7'
          : eyeMood === 'sleepy'
            ? '#ffe8ad'
            : '#9bf7ec';

    const eyeGlowRGB =
      eyeMood === 'startled'
        ? [255, 178, 96]
        : eyeMood === 'joy'
          ? [120, 255, 172]
          : [130, 245, 232];

    const eBaseY = vy + 17 + lookY * 4;
    const eLX = vx + 14 + lookX * 5;
    const eRX = vx + 31 + lookX * 5;
    const blinkOpen = 1 - clamp(blink, 0, 1);

    for (let side = 0; side < 2; side++) {
      const ex = side === 0 ? eLX : eRX;
      const ey = eBaseY;
      radialGlow(ex, ey, 1, 11, eyeGlowRGB, 0.32 * blinkOpen);

      c.save();
      c.translate(ex, ey);
      if (eyeMood === 'joy' || eyeMood === 'sleepy') {
        c.strokeStyle = eyeCol;
        c.lineWidth = 3.6;
        c.lineCap = 'round';
        c.beginPath();
        if (eyeMood === 'joy') {
          c.arc(0, 2.5, 5.8, PI * 1.12, PI * 1.88);
        } else {
          c.arc(0, -1, 5.4, PI * 0.14, PI * 0.86);
        }
        c.stroke();
      } else {
        const erx = eyeMood === 'startled' ? 6.4 : 5.4;
        const ery = Math.max(
          0.8,
          (eyeMood === 'startled' ? 7.6 : 6.4) * blinkOpen,
        );
        c.beginPath();
        c.ellipse(0, 0, erx, ery, 0, 0, TAU);
        c.fillStyle = eyeCol;
        c.fill();

        if (blinkOpen > 0.35) {
          fillCircle(1.8, -1.8, eyeMood === 'startled' ? 2.1 : 1.7, '#ffffff');
        }

        if (eyeMood === 'determined') {
          c.fillStyle = '#142034';
          c.beginPath();
          c.moveTo(-8, -9);
          c.lineTo(8, -9);
          c.lineTo(8, side === 0 ? -1 : -3.5);
          c.lineTo(-8, side === 0 ? -3.5 : -1);
          c.closePath();
          c.fill();
        } else if (eyeMood === 'calm') {
          c.fillStyle = '#142034';
          c.fillRect(-8, -9, 16, 6.5);
        } else if (eyeMood === 'curious' && side === 1) {
          c.fillStyle = '#142034';
          c.fillRect(-8, -9, 16, 4);
        }
      }
      c.restore();
    }

    c.strokeStyle = 'rgba(255,255,255,0.22)';
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(vx + 7, vy + 5);
    c.lineTo(vx + 18, vy + 5);
    c.stroke();

    if (sighAmt > 0.01 && sighAmt < 0.99) {
      const sp = sighAmt;
      fillCircle(
        36 + sp * 24,
        -64 - sp * 18,
        4 + sp * 7,
        `rgba(225,238,255,${(0.45 * (1 - sp)).toFixed(3)})`,
      );
      fillCircle(
        44 + sp * 32,
        -60 - sp * 26,
        3 + sp * 5,
        `rgba(225,238,255,${(0.32 * (1 - sp)).toFixed(3)})`,
      );
    }

    if (hasParcel > 0.05) {
      c.save();
      c.globalAlpha = clamp(hasParcel, 0, 1);
      const px = 42 - armPoke * 12;
      const py = -44 - parcelLift * 14;
      const prot = 0.08 - parcelLift * 0.14 + antLag * 0.18;
      drawParcel(px, py, prot, antLag * 0.65 + Math.sin(t * 4.5) * 0.08);
      c.restore();
    }

    c.save();
    c.translate(10, -45);
    let elbowX = 14;
    let elbowY = 6;
    let handX = 32;
    let handY = -2 - parcelLift * 12;

    if (armPoke > 0.01) {
      elbowX = lerp(14, 24, armPoke);
      elbowY = lerp(6, -12, armPoke);
      handX = lerp(32, 54, armPoke);
      handY = lerp(-2, -26, armPoke);
    } else if (wavePhase > 0.01) {
      const wag = Math.sin(wavePhase * 14) * 14;
      elbowX = 16;
      elbowY = -18;
      handX = 24 + wag;
      handY = -44 + Math.abs(wag) * 0.2;
    }

    c.strokeStyle = '#d48728';
    c.lineWidth = 8.5;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(elbowX, elbowY);
    c.lineTo(handX, handY);
    c.stroke();

    c.strokeStyle = '#f8d278';
    c.lineWidth = 2.4;
    c.stroke();

    fillCircle(0, 0, 6.2, '#a35823');
    fillCircle(0, 0, 3.2, '#f5cc72');
    fillCircle(elbowX, elbowY, 4.2, '#a35823');

    fillCircle(handX, handY, 6.5, '#f6e8cb');
    fillCircle(handX + 2, handY - 1, 2.2, '#c89e64');
    c.restore();

    c.restore();
    c.restore();
  }

  function drawSkyAndDawn(dawnAmt, camX) {
    const d = clamp(dawnAmt, 0, 1);
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, mixRGB([9, 16, 34], [24, 34, 68], d));
    sky.addColorStop(0.45, mixRGB([18, 32, 60], [72, 56, 98], d));
    sky.addColorStop(0.76, mixRGB([34, 46, 78], [202, 102, 104], d));
    sky.addColorStop(1, mixRGB([54, 58, 86], [248, 174, 98], d));
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);

    const sunX = 960 - camX * 0.04;
    const sunY = lerp(585, 420, d);
    radialGlow(sunX, sunY, 12, 420, [255, 172, 92], 0.14 + 0.56 * d);
    if (d > 0.25) {
      const sAlpha = smooth(seg(d, 0.25, 0.85));
      fillCircle(
        sunX,
        sunY,
        lerp(34, 62, d),
        rgba([255, 232, 174], sAlpha * 0.88),
      );
      radialGlow(sunX, sunY, 30, 160, [255, 224, 148], sAlpha * 0.45);
    }

    const starFade = 1 - smooth(seg(d, 0.15, 0.85));
    if (starFade > 0.01) {
      for (let s = 0; s < 42; s++) {
        const sx =
          ((((hash(s * 3.1) * 1480 - camX * 0.03) % 1360) + 1360) % 1360) - 40;
        const sy = 22 + hash(s * 7.3) * 310;
        const tw =
          0.55 + 0.45 * Math.sin(t * (1.8 + hash(s * 11.7) * 2.4) + s * 4.1);
        const sr = 0.9 + hash(s * 5.9) * 1.5;
        fillCircle(
          sx,
          sy,
          sr,
          `rgba(235,244,255,${(starFade * tw * 0.78).toFixed(3)})`,
        );
      }

      const mx = 190 - camX * 0.03;
      const my = 112;
      c.save();
      c.globalAlpha = starFade * 0.88;
      radialGlow(mx, my, 8, 62, [214, 232, 255], 0.22);
      fillCircle(mx, my, 21, '#f4f0dc');
      fillCircle(mx + 8, my - 5, 18.5, mixRGB([12, 22, 44], [38, 42, 76], d));
      c.restore();
    }

    const mShift = -camX * 0.12;
    c.beginPath();
    c.moveTo(0, H);
    for (let k = 0; k <= 16; k++) {
      const mx = k * 90;
      const h =
        445 +
        Math.sin(k * 0.85 + mShift * 0.004) * 52 +
        Math.cos(k * 1.7 + mShift * 0.002) * 26;
      c.lineTo(mx, h);
    }
    c.lineTo(W, H);
    c.closePath();
    c.fillStyle = mixRGB([16, 26, 48], [58, 44, 78], d);
    c.fill();

    c.beginPath();
    c.moveTo(0, H);
    for (let k = 0; k <= 14; k++) {
      const mx = k * 100;
      const h =
        505 +
        Math.sin(k * 1.15 + 1.4 + mShift * 0.007) * 34 +
        Math.cos(k * 2.1) * 16;
      c.lineTo(mx, h);
    }
    c.lineTo(W, H);
    c.closePath();
    c.fillStyle = mixRGB([12, 20, 38], [38, 32, 58], d);
    c.fill();
  }

  function drawDepotWorldBg(wakeAmt, dawnAmt, _camX) {
    const wA = clamp(wakeAmt, 0, 1);

    c.save();
    const pillarCol = mixRGB([22, 32, 54], [44, 42, 66], dawnAmt);
    const trussCol = mixRGB([30, 44, 70], [64, 58, 86], dawnAmt);

    fillRRect(-620, -340, 1140, 22, 4, pillarCol);

    c.strokeStyle = trussCol;
    c.lineWidth = 5;
    for (let gx = -520; gx <= 400; gx += 180) {
      c.beginPath();
      c.moveTo(gx, 0);
      c.lineTo(gx, -325);
      c.stroke();

      c.beginPath();
      c.arc(gx + 90, -250, 90, PI, TAU);
      c.stroke();
    }

    const lampXs = [-380, -190, 0, 190, 360];
    for (let k = 0; k < lampXs.length; k++) {
      const lx = lampXs[k];

      const thresh = k === 0 ? -0.1 : (k - 1) * 0.22 + 0.05;
      const rawLit = k === 0 ? 0.9 : smooth(seg(wA, thresh, thresh + 0.18));

      const flicker =
        rawLit > 0.05 && rawLit < 0.85
          ? 0.65 + 0.35 * Math.sin(t * 28 + k * 5.2)
          : 1;
      const lit = clamp(rawLit * flicker, 0.08, 1);

      c.strokeStyle = '#2c3c5a';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(lx, -322);
      c.lineTo(lx, -274);
      c.stroke();

      if (lit > 0.12) {
        const coneG = c.createLinearGradient(lx, -268, lx, 10);
        coneG.addColorStop(0, rgba([255, 206, 120], 0.24 * lit));
        coneG.addColorStop(0.65, rgba([255, 186, 102], 0.07 * lit));
        coneG.addColorStop(1, 'rgba(255,186,102,0)');
        c.beginPath();
        c.moveTo(lx - 18, -266);
        c.lineTo(lx + 18, -266);
        c.lineTo(lx + 122, 10);
        c.lineTo(lx - 122, 10);
        c.closePath();
        c.fillStyle = coneG;
        c.fill();
      }

      c.beginPath();
      c.moveTo(lx - 24, -264);
      c.quadraticCurveTo(lx, -284, lx + 24, -264);
      c.closePath();
      c.fillStyle = '#334666';
      c.fill();

      fillCircle(lx, -263, 7, mixRGB([70, 84, 108], [255, 232, 166], lit));
      radialGlow(lx, -263, 3, 44, [255, 204, 114], 0.45 * lit);
    }

    const wallX = -120;
    const wallY = -245;
    fillRRect(
      wallX,
      wallY,
      270,
      245,
      12,
      mixRGB([18, 28, 48], [32, 36, 58], dawnAmt),
    );
    strokeRRect(wallX, wallY, 270, 245, 12, '#344769', 2.5);

    const gearAngle = t * (0.12 + 1.15 * wA * wA);
    const gearBrass = mixRGB([62, 78, 106], [218, 164, 72], wA);
    const gearWarm = mixRGB([52, 66, 92], [186, 114, 58], wA);
    drawGear(
      wallX + 74,
      wallY + 86,
      46,
      12,
      12,
      gearAngle,
      gearBrass,
      '#172238',
    );
    drawGear(
      wallX + 148,
      wallY + 132,
      32,
      9,
      10,
      -gearAngle * 1.2 + 0.3,
      gearWarm,
      '#172238',
    );
    drawGear(
      wallX + 206,
      wallY + 76,
      26,
      8,
      8,
      gearAngle * 1.5,
      gearBrass,
      '#172238',
    );

    c.strokeStyle = '#2c3d5e';
    c.lineWidth = 10;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(wallX + 148, wallY + 132);
    c.lineTo(wallX + 148, -68);
    c.lineTo(14, -68);
    c.stroke();

    const conduitCol = wA > 0.94 ? [88, 245, 158] : [255, 194, 88];
    c.strokeStyle = rgba(conduitCol, 0.16 + 0.52 * wA);
    c.lineWidth = 4.5;
    c.stroke();
    if (wA > 0.08) {
      for (let k = 0; k < 3; k++) {
        const pf = (t * (0.35 + 0.65 * wA) + k / 3) % 1;
        const px = wallX + 148;
        const py = lerp(wallY + 132, -68, pf);
        fillCircle(px, py, 4.5, rgba(conduitCol, 0.85 * wA));
        radialGlow(px, py, 1, 16, conduitCol, 0.45 * wA);
      }
    }

    const clkX = -265;
    const clkY = -195;
    fillCircle(clkX, clkY, 34, '#36486b');
    fillCircle(clkX, clkY, 29, '#f5ecd4');

    for (let m = 0; m < 12; m++) {
      const a = (m * TAU) / 12;
      c.strokeStyle = '#253147';
      c.lineWidth = m % 3 === 0 ? 2.5 : 1.3;
      c.beginPath();
      c.moveTo(clkX + Math.cos(a) * 22, clkY + Math.sin(a) * 22);
      c.lineTo(clkX + Math.cos(a) * 26, clkY + Math.sin(a) * 26);
      c.stroke();
    }

    const minAng = -PI / 2 - (1 - dawnAmt) * 0.42;
    const hrAng = PI / 2;
    c.strokeStyle = '#1b263b';
    c.lineCap = 'round';
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(clkX, clkY);
    c.lineTo(clkX + Math.cos(hrAng) * 14, clkY + Math.sin(hrAng) * 14);
    c.stroke();
    c.lineWidth = 2.2;
    c.strokeStyle = '#c8483c';
    c.beginPath();
    c.moveTo(clkX, clkY);
    c.lineTo(clkX + Math.cos(minAng) * 21, clkY + Math.sin(minAng) * 21);
    c.stroke();
    fillCircle(clkX, clkY, 3, '#c8483c');

    const trX = -430;
    c.strokeStyle = '#4f6282';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(trX - 54, -14);
    c.lineTo(trX + 46, -14);
    c.moveTo(trX - 52, -14);
    c.lineTo(trX - 62, -62);
    c.lineTo(trX - 72, -64);
    c.stroke();
    fillCircle(trX - 40, -9, 9, '#232c3d');
    fillCircle(trX + 34, -9, 9, '#232c3d');
    fillCircle(trX - 40, -9, 3.5, '#b8863d');
    fillCircle(trX + 34, -9, 3.5, '#b8863d');

    c.restore();
  }

  function drawTrain(
    trainX,
    wheelRot,
    moveSpeed,
    dawnAmt,
    pipAboard,
    pipInsideOpts,
  ) {
    c.save();
    c.translate(trainX, 0);

    c.save();
    c.translate(-trainX, 0);
    fillRRect(190, 6, 2200, 10, 2, '#1d2738');
    fillRRect(190, 3, 2200, 4, 1, '#586d8c');
    for (let rx = 200; rx < 2200; rx += 34) {
      fillRRect(rx, 10, 14, 7, 1, '#2a242c');
    }
    c.restore();

    const funnelX = 345;
    const funnelY = -202;
    for (let s = 0; s < 12; s++) {
      const life = (t * (0.36 + moveSpeed * 0.42) + s / 12) % 1;
      const sx =
        funnelX - life * (110 + moveSpeed * 280) - Math.sin(life * 5 + s) * 14;
      const sy =
        funnelY - life * (135 - moveSpeed * 42) - Math.pow(life, 0.7) * 24;
      const sr = 10 + life * (34 + moveSpeed * 18);
      const a = Math.sin(life * PI) * 0.46;
      const steamCol = mixRGB([175, 198, 226], [255, 222, 186], dawnAmt);
      fillCircle(sx, sy, sr, rgba(steamCol, a));
    }

    fillRRect(-86, -24, 250, 22, 4, '#141d2c');
    const carWheels = [-45, 5, 85, 135];
    for (const wx of carWheels) {
      fillCircle(wx, -8, 16, '#233247');
      fillCircle(wx, -8, 10, '#c8923b');
      c.save();
      c.translate(wx, -8);
      c.rotate(wheelRot);
      c.strokeStyle = '#182234';
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(-9, 0);
      c.lineTo(9, 0);
      c.moveTo(0, -9);
      c.lineTo(0, 9);
      c.stroke();
      c.restore();
    }

    const carG = c.createLinearGradient(0, -182, 0, -22);
    carG.addColorStop(0, '#2a4d64');
    carG.addColorStop(0.55, '#1e394d');
    carG.addColorStop(1, '#142636');
    fillRRect(-92, -176, 266, 154, 14, carG);

    fillRRect(-98, -188, 278, 18, 9, '#16283a');

    fillRRect(-90, -76, 262, 6, 2, '#e4b252');
    fillRRect(-90, -162, 262, 3, 1, '#c9963c');

    fillRRect(-72, -142, 48, 52, 12, '#ffe094');
    fillRRect(-67, -137, 38, 42, 9, '#fff2c4');
    radialGlow(-48, -116, 8, 52, [255, 206, 118], 0.25);

    fillRRect(-4, -152, 118, 128, 8, '#4a2c1c');
    const doorG = c.createLinearGradient(55, -150, 55, -24);
    doorG.addColorStop(0, '#ffd480');
    doorG.addColorStop(0.55, '#e89d4e');
    doorG.addColorStop(1, '#8c5128');
    fillRRect(2, -146, 106, 120, 6, doorG);

    fillCircle(55, -134, 8, '#fff7d6');
    radialGlow(55, -134, 4, 64, [255, 220, 128], 0.42);

    fillRRect(68, -58, 34, 30, 4, '#c48146');
    fillRRect(76, -80, 26, 22, 3, '#b56d3b');
    fillRRect(82, -58, 5, 30, 1, '#c73e3e');

    if (pipAboard && pipInsideOpts) {
      c.save();
      rrectPath(2, -146, 106, 120, 6);
      c.clip();

      if (pipInsideOpts.parcelPlaced) {
        drawParcel(84, -95, -0.05, Math.sin(t * 5) * 0.08);
      }
      drawPip(pipInsideOpts);
      c.restore();
    }

    strokeRRect(-4, -152, 118, 128, 8, '#e8b654', 3.5);

    radialGlow(55, -40, 8, 95, [255, 198, 110], 0.24);

    fillRRect(172, -150, 26, 115, 4, '#131d2b');

    fillRRect(198, -28, 228, 26, 4, '#121a28');
    const locoWheels = [235, 295, 355];
    for (const wx of locoWheels) {
      fillCircle(wx, -10, 22, '#223146');
      fillCircle(wx, -10, 14, '#d99e3e');
      fillCircle(wx, -10, 9, '#192436');
    }

    const rodOffX = Math.cos(wheelRot) * 10;
    const rodOffY = Math.sin(wheelRot) * 10;
    c.strokeStyle = '#f5cb6e';
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(235 + rodOffX, -10 + rodOffY);
    c.lineTo(355 + rodOffX, -10 + rodOffY);
    c.stroke();

    c.beginPath();
    c.moveTo(194, -24);
    c.lineTo(194, -184);
    c.lineTo(310, -184);
    c.quadraticCurveTo(418, -184, 444, -94);
    c.lineTo(458, -24);
    c.closePath();
    const locoG = c.createLinearGradient(194, -184, 194, -24);
    locoG.addColorStop(0, '#2e556e');
    locoG.addColorStop(0.5, '#1d394e');
    locoG.addColorStop(1, '#132434');
    c.fillStyle = locoG;
    c.fill();

    c.strokeStyle = '#ecc060';
    c.lineWidth = 4.5;
    c.beginPath();
    c.moveTo(194, -84);
    c.lineTo(432, -84);
    c.moveTo(194, -72);
    c.lineTo(440, -72);
    c.stroke();

    fillRRect(212, -162, 54, 46, 8, '#ffe29a');
    fillRRect(218, -156, 42, 34, 6, '#fff3ca');

    fillRRect(334, -206, 22, 34, 4, '#182b3d');
    fillRRect(330, -210, 30, 8, 3, '#e4b252');

    const hlX = 436;
    const hlY = -124;
    const beamG = c.createLinearGradient(hlX, hlY, hlX + 290, hlY + 30);
    beamG.addColorStop(0, 'rgba(255,238,176,0.44)');
    beamG.addColorStop(0.6, 'rgba(255,220,140,0.12)');
    beamG.addColorStop(1, 'rgba(255,220,140,0)');
    c.beginPath();
    c.moveTo(hlX, hlY - 8);
    c.lineTo(hlX + 290, hlY - 62);
    c.lineTo(hlX + 290, hlY + 78);
    c.lineTo(hlX, hlY + 8);
    c.closePath();
    c.fillStyle = beamG;
    c.fill();
    fillCircle(hlX, hlY, 10, '#fff8db');
    radialGlow(hlX, hlY, 4, 34, [255, 228, 146], 0.65);

    c.restore();
  }

  function drawPlatform(scannerRGB, scannerGlow, dawnAmt) {
    const deckG = c.createLinearGradient(0, 0, 0, 260);
    deckG.addColorStop(0, mixRGB([48, 58, 82], [72, 68, 86], dawnAmt));
    deckG.addColorStop(0.14, mixRGB([32, 40, 60], [48, 46, 66], dawnAmt));
    deckG.addColorStop(1, '#121828');
    c.fillStyle = deckG;
    c.fillRect(-760, 0, 990, 290);

    fillRRect(
      -760,
      -2,
      992,
      11,
      2,
      mixRGB([74, 88, 116], [116, 104, 118], dawnAmt),
    );

    fillRRect(-740, 2, 945, 4, 1, 'rgba(236,184,78,0.48)');

    if (scannerGlow > 0.02) {
      c.save();
      c.scale(1, 0.28);
      radialGlow(14, 16, 6, 130, scannerRGB, 0.34 * scannerGlow);
      c.restore();
    }

    c.beginPath();
    c.moveTo(222, 0);
    c.lineTo(304, -8);
    c.lineTo(304, 8);
    c.lineTo(222, 16);
    c.closePath();
    c.fillStyle = '#5a6b86';
    c.fill();
    c.strokeStyle = '#d9a44a';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(222, 0);
    c.lineTo(304, -8);
    c.stroke();
  }

  function drawScannerAndGate(s) {
    const {
      status = 'amber',
      flash = 0,
      bootProg = 0.2,
      beamAmt = 0,
      beamSweep = 0.5,
      buttonPress = 0,
      gateAngle = 0,
      gateRattle = 0,
      sparks = 0,
    } = s;

    const beaconRGB =
      status === 'red'
        ? [255, 74, 74]
        : status === 'green'
          ? [74, 245, 146]
          : [255, 194, 84];
    const beaconHex =
      status === 'red' ? '#ff5252' : status === 'green' ? '#4bf592' : '#ffc456';

    c.save();
    c.translate(122, 0);

    fillRRect(-20, -14, 40, 14, 4, '#243147');
    fillRRect(-11, -112, 22, 102, 6, '#334462');
    fillRRect(-8, -108, 6, 94, 2, 'rgba(255,255,255,0.10)');

    c.save();
    c.translate(0, -96);
    c.rotate(-gateAngle + gateRattle);

    fillRRect(-32, -9, 26, 18, 5, '#465a7a');
    fillCircle(-24, 0, 5, '#d99e3e');

    const armLen = 132;
    c.save();
    rrectPath(0, -7, armLen, 14, 5);
    c.clip();
    fillRRect(0, -7, armLen, 14, 5, '#f2e8d4');

    c.fillStyle = status === 'green' ? '#36b872' : '#d64844';
    for (let sx = -10; sx < armLen + 20; sx += 26) {
      c.beginPath();
      c.moveTo(sx, -10);
      c.lineTo(sx + 13, -10);
      c.lineTo(sx + 4, 10);
      c.lineTo(sx - 9, 10);
      c.closePath();
      c.fill();
    }
    c.restore();
    strokeRRect(0, -7, armLen, 14, 5, 'rgba(20,28,44,0.55)', 1.8);

    fillCircle(armLen - 4, 0, 5.5, beaconHex);

    fillCircle(0, 0, 11, '#26344c');
    fillCircle(0, 0, 6.5, '#e8b552');
    c.restore();
    c.restore();

    c.save();
    c.translate(18, 0);

    fillRRect(-28, -16, 56, 16, 5, '#222f44');
    fillRRect(-20, -146, 40, 134, 8, '#31425e');
    fillRRect(-16, -142, 10, 124, 3, 'rgba(255,255,255,0.08)');

    c.beginPath();
    c.moveTo(-16, -144);
    c.lineTo(-56, -134);
    c.lineTo(-56, -114);
    c.lineTo(-16, -106);
    c.closePath();
    c.fillStyle = '#26354d';
    c.fill();
    c.strokeStyle = '#536a8f';
    c.lineWidth = 2;
    c.stroke();

    fillRRect(-50, -118, 22, 6, 3, beaconHex);

    if (beamAmt > 0.01) {
      const scanG = c.createLinearGradient(-39, -114, -39, -24);
      scanG.addColorStop(0, rgba(beaconRGB, 0.58 * beamAmt));
      scanG.addColorStop(0.7, rgba(beaconRGB, 0.22 * beamAmt));
      scanG.addColorStop(1, rgba(beaconRGB, 0));
      c.beginPath();
      c.moveTo(-48, -114);
      c.lineTo(-30, -114);
      c.lineTo(-14, -22);
      c.lineTo(-68, -22);
      c.closePath();
      c.fillStyle = scanG;
      c.fill();

      const ly = lerp(-108, -32, beamSweep);
      c.strokeStyle = rgba([255, 255, 255], 0.85 * beamAmt);
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(-58, ly);
      c.lineTo(-22, ly);
      c.stroke();
    }

    const dialY = -88;
    fillCircle(0, dialY, 17, '#141d2e');
    c.strokeStyle = '#2b3b57';
    c.lineWidth = 4;
    c.beginPath();
    c.arc(0, dialY, 12.5, 0, TAU);
    c.stroke();

    const arcCol =
      bootProg >= 0.99 ? '#4bf592' : status === 'red' ? '#ff5959' : '#ffc354';
    c.strokeStyle = arcCol;
    c.lineWidth = 4;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(0, dialY, 12.5, -PI / 2, -PI / 2 + TAU * clamp(bootProg, 0.04, 1));
    c.stroke();

    if (status === 'red' && flash > 0.15) {
      c.strokeStyle = '#ff6b6b';
      c.lineWidth = 2.8;
      c.beginPath();
      c.moveTo(-4.5, dialY - 4.5);
      c.lineTo(4.5, dialY + 4.5);
      c.moveTo(4.5, dialY - 4.5);
      c.lineTo(-4.5, dialY + 4.5);
      c.stroke();
    } else if (status === 'green') {
      c.strokeStyle = '#6dffaa';
      c.lineWidth = 2.8;
      c.beginPath();
      c.moveTo(-5, dialY + 0.5);
      c.lineTo(-1, dialY + 4.5);
      c.lineTo(5.5, dialY - 4);
      c.stroke();
    } else {
      fillCircle(0, dialY, 3, arcCol);
    }

    const btnX = -20 + buttonPress * 5.5;
    fillRRect(-24, -64, 8, 18, 3, '#7b4924');
    fillRRect(
      btnX - 6,
      -61,
      8,
      12,
      4,
      status === 'green' ? '#4bf592' : '#eb5757',
    );

    if (sparks > 0.05) {
      for (let k = 0; k < 5; k++) {
        const ang = PI * 0.72 + (k - 2) * 0.34;
        const dist = 10 + (1 - sparks) * 34;
        const sx = -24 + Math.cos(ang) * dist;
        const sy = -56 + Math.sin(ang) * dist;
        fillCircle(sx, sy, 2.4 * sparks, '#ffd06b');
      }
    }

    fillRRect(-12, -154, 24, 10, 3, '#52688a');
    fillCircle(0, -162, 13, beaconHex);
    fillCircle(-3, -165, 4.5, 'rgba(255,255,255,0.65)');
    radialGlow(0, -162, 5, 58 + flash * 54, beaconRGB, 0.36 + 0.48 * flash);

    if (flash > 0.02) {
      const rRing = 18 + (1 - flash) * 68;
      c.strokeStyle = rgba(beaconRGB, flash * 0.78);
      c.lineWidth = 3.2;
      c.beginPath();
      c.arc(0, -162, rRing, 0, TAU);
      c.stroke();
    }

    c.restore();
  }

  function drawWindGauge(
    wx,
    wy,
    ring1,
    ring2,
    pulse1,
    pulse2,
    showDouble,
    alpha,
  ) {
    if (alpha <= 0.01) return;
    c.save();
    c.translate(wx, wy);
    c.globalAlpha = clamp(alpha, 0, 1);

    const r1 = 68;
    const r2 = 88;
    const startA = -PI * 0.85;
    const spanA = PI * 1.35;

    c.strokeStyle = 'rgba(255,222,146,0.18)';
    c.lineWidth = 4.5;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(0, 0, r1, startA, startA + spanA);
    c.stroke();

    if (ring1 > 0.01) {
      c.strokeStyle = '#ffd573';
      c.lineWidth = 5;
      c.beginPath();
      c.arc(0, 0, r1, startA, startA + spanA * clamp(ring1, 0, 1));
      c.stroke();
      const tipA = startA + spanA * clamp(ring1, 0, 1);
      fillCircle(Math.cos(tipA) * r1, Math.sin(tipA) * r1, 4.5, '#fff5d4');
    }

    if (pulse1 > 0.01) {
      c.strokeStyle = rgba([255, 224, 130], pulse1 * 0.75);
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(0, 0, r1 + (1 - pulse1) * 26, startA, startA + spanA);
      c.stroke();
    }

    if (showDouble > 0.01) {
      c.save();
      c.globalAlpha = alpha * clamp(showDouble, 0, 1);
      c.strokeStyle = 'rgba(255,186,104,0.18)';
      c.lineWidth = 5;
      c.beginPath();
      c.arc(0, 0, r2, startA, startA + spanA);
      c.stroke();

      if (ring2 > 0.01) {
        c.strokeStyle = '#ff9f54';
        c.lineWidth = 5.5;
        c.beginPath();
        c.arc(0, 0, r2, startA, startA + spanA * clamp(ring2, 0, 1));
        c.stroke();
        const tip2 = startA + spanA * clamp(ring2, 0, 1);
        fillCircle(Math.cos(tip2) * r2, Math.sin(tip2) * r2, 5, '#fff2d2');
      }
      if (pulse2 > 0.01) {
        c.strokeStyle = rgba([255, 178, 98], pulse2 * 0.8);
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, 0, r2 + (1 - pulse2) * 32, startA, startA + spanA);
        c.stroke();
      }
      c.restore();
    }

    c.font = 'bold 16px Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const lblY = -r1 - 14;
    if (showDouble > 0.35) {
      c.fillStyle = '#ffe7a6';
      c.fillText('1s', -20, lblY - 18);
      c.fillStyle = '#ffad66';
      c.fillText('2s', 22, lblY - 18);
    } else {
      c.fillStyle = '#ffe7a6';
      c.fillText('1s', 0, lblY);
    }

    c.restore();
  }

  function drawBackoffOverlay(u5) {
    const reveal = smoother(seg(u5, 0.06, 0.28));
    if (reveal <= 0.005) return;

    const uDouble = clamp(wordU(5, 'double', 0.42), 0.32, 0.56);
    const uLimit = clamp(
      Math.max(uDouble + 0.18, wordU(5, 'limit', 0.72)),
      0.62,
      0.8,
    );
    const uStops = clamp(
      Math.max(uLimit + 0.1, wordU(5, 'stops', 0.88)),
      0.78,
      0.94,
    );

    c.save();
    c.globalAlpha = reveal;

    const railY = 504;
    const floorG = c.createLinearGradient(0, railY - 10, 0, H);
    floorG.addColorStop(0, 'rgba(26,24,44,0.88)');
    floorG.addColorStop(1, 'rgba(14,16,30,0.96)');
    c.fillStyle = floorG;
    c.fillRect(0, railY, W, H - railY);

    const railLeft = 110;
    const railRight = 1170;
    const railSpan = lerp(railLeft, railRight, smoother(seg(u5, 0.08, 0.34)));
    fillRRect(
      railLeft,
      railY - 4,
      Math.max(0, railSpan - railLeft),
      8,
      4,
      '#d99e42',
    );
    fillRRect(
      railLeft,
      railY - 3,
      Math.max(0, railSpan - railLeft),
      2.5,
      1,
      '#ffe6a6',
    );

    const nodes = [170, 275, 485, 905];
    const arcHeights = [88, 152, 232];
    const labels = ['1s', '2s', '4s'];

    const pArc1 = smoother(seg(u5, 0.14, 0.28));
    const pArc2 = smoother(seg(u5, 0.32, 0.48));
    const pArc3 = smoother(seg(u5, 0.52, uLimit + 0.02));
    const arcProgs = [pArc1, pArc2, pArc3];

    const ghostIn = smoother(seg(u5, 0.56, 0.7));
    const limitDrop = springVal(
      seg(u5, uLimit - 0.02, uLimit + 0.14),
      0.52,
      13,
    );
    const ghostFade =
      ghostIn * (1 - smooth(seg(u5, uLimit + 0.02, uLimit + 0.16)));
    if (ghostFade > 0.01) {
      c.save();
      c.setLineDash([10, 10]);
      c.strokeStyle = rgba([255, 188, 118], 0.45 * ghostFade);
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(nodes[3], railY - 4);
      c.quadraticCurveTo(nodes[3] + 240, railY - 310, 1295, railY - 190);
      c.stroke();
      c.restore();
    }

    for (let k = 0; k < 3; k++) {
      const pr = arcProgs[k];
      if (pr <= 0.005) continue;
      const xA = nodes[k];
      const xB = nodes[k + 1];
      const xm = (xA + xB) * 0.5;
      const h = arcHeights[k];

      c.beginPath();
      c.moveTo(xA, railY - 4);
      const steps = 40;
      const maxStep = Math.max(1, Math.floor(steps * pr));
      for (let s = 1; s <= maxStep; s++) {
        const f = s / steps;
        const xx = lerp(xA, xB, f);
        const yy = railY - 4 - Math.sin(f * PI) * h;
        c.lineTo(xx, yy);
      }
      const endF = maxStep / steps;
      const endX = lerp(xA, xB, endF);
      c.lineTo(endX, railY - 4);
      c.closePath();
      const veilG = c.createLinearGradient(xm, railY - h, xm, railY);
      veilG.addColorStop(0, rgba([255, 198, 98], 0.18));
      veilG.addColorStop(1, 'rgba(255,198,98,0.01)');
      c.fillStyle = veilG;
      c.fill();

      c.beginPath();
      for (let s = 0; s <= maxStep; s++) {
        const f = s / steps;
        const xx = lerp(xA, xB, f);
        const yy = railY - 4 - Math.sin(f * PI) * h;
        if (s === 0) c.moveTo(xx, yy);
        else c.lineTo(xx, yy);
      }
      c.strokeStyle = k === 2 ? '#ffb25c' : '#ffd87a';
      c.lineWidth = 4.5;
      c.lineCap = 'round';
      c.stroke();

      if (pr > 0.45) {
        const lblA = smooth(seg(pr, 0.45, 0.85));
        c.save();
        c.globalAlpha = reveal * lblA;

        drawSpiralSpring(
          xm,
          railY - h * 0.54,
          15 + k * 3,
          0.5 + k * 0.75,
          0.35 + k * 0.3,
        );
        c.font = 'bold 26px Arial';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = '#fff3d2';
        c.fillText(labels[k], xm, railY + 34);
        c.restore();
      }
    }

    const dblAlpha = smooth(seg(u5, uDouble - 0.04, uDouble + 0.1));
    if (dblAlpha > 0.01) {
      c.save();
      c.globalAlpha = reveal * dblAlpha;
      const pairs = [
        [
          (nodes[0] + nodes[1]) * 0.5,
          railY - arcHeights[0] - 26,
          (nodes[1] + nodes[2]) * 0.5,
          railY - arcHeights[1] - 26,
        ],
        [
          (nodes[1] + nodes[2]) * 0.5,
          railY - arcHeights[1] - 26,
          (nodes[2] + nodes[3]) * 0.5,
          railY - arcHeights[2] - 26,
        ],
      ];
      for (let k = 0; k < pairs.length; k++) {
        const [x1, y1, x2, y2] = pairs[k];
        const mx = (x1 + x2) * 0.5;
        const my = Math.min(y1, y2) - 24;
        c.strokeStyle = 'rgba(255,216,126,0.55)';
        c.lineWidth = 2.2;
        c.beginPath();
        c.moveTo(x1 + 12, y1);
        c.quadraticCurveTo(mx, my, x2 - 12, y2);
        c.stroke();
        fillRRect(mx - 22, my - 13, 44, 24, 12, 'rgba(34,28,54,0.85)');
        strokeRRect(mx - 22, my - 13, 44, 24, 12, '#f5c262', 1.8);
        c.font = 'bold 16px Arial';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = '#ffe59c';
        c.fillText('×2', mx, my - 0.5);
      }
      c.restore();
    }

    for (let k = 0; k < 3; k++) {
      const nodeShow = smooth(seg(u5, 0.12 + k * 0.16, 0.18 + k * 0.16));
      if (nodeShow <= 0.01) continue;
      const nx = nodes[k];
      radialGlow(nx, railY - 4, 2, 24, [255, 96, 88], 0.42 * nodeShow);
      fillCircle(nx, railY - 4, 10 * nodeShow, '#e85353');
      c.strokeStyle = '#fff3e6';
      c.lineWidth = 2.4;
      c.lineCap = 'round';
      const d = 3.8 * nodeShow;
      c.beginPath();
      c.moveTo(nx - d, railY - 4 - d);
      c.lineTo(nx + d, railY - 4 + d);
      c.moveTo(nx + d, railY - 4 - d);
      c.lineTo(nx - d, railY - 4 + d);
      c.stroke();
    }

    if (limitDrop > 0.01) {
      const gx = nodes[3] + 46;
      const dropY = lerp(-240, 0, limitDrop);
      c.save();
      c.translate(gx, railY + dropY);

      fillRRect(-10, -142, 20, 142, 6, '#364664');
      fillRRect(-6, -138, 5, 134, 2, 'rgba(255,255,255,0.12)');

      fillRRect(-56, -124, 56, 22, 8, '#e35650');
      strokeRRect(-56, -124, 56, 22, 8, '#ffd478', 2.4);
      fillCircle(-12, -113, 5, '#fff0c8');

      fillRRect(-22, -32, 16, 28, 4, '#d99c3e');
      fillRRect(-26, -28, 6, 20, 2, '#f7e5c0');

      c.font = 'bold 20px Arial';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#ffb38a';
      c.fillText('limit', -14, 34);
      c.restore();
    }

    let mpX = nodes[0];
    let mpY = railY - 4;
    let mpLean = 0;
    let mpSquash = 1;
    let mpMood = 'determined';
    let mpKey = u5 * 14;
    let mpAnt = 0;

    if (u5 < 0.28) {
      const f = pArc1;
      mpX = lerp(nodes[0], nodes[1], f);
      mpY = railY - 4 - Math.sin(f * PI) * arcHeights[0];
      mpLean = Math.cos(f * PI) * 0.24;
      mpSquash = 1 + Math.sin(f * PI) * 0.14;
      mpAnt = -0.35 * Math.sin(f * PI);
    } else if (u5 < 0.32) {
      const crouch = Math.sin(seg(u5, 0.28, 0.32) * PI);
      mpX = nodes[1];
      mpY = railY - 4;
      mpLean = -crouch * 0.22;
      mpSquash = 1 - crouch * 0.2;
      mpAnt = crouch * 0.25;
    } else if (u5 < 0.48) {
      const f = pArc2;
      mpX = lerp(nodes[1], nodes[2], f);
      mpY = railY - 4 - Math.sin(f * PI) * arcHeights[1];
      mpLean = Math.cos(f * PI) * 0.28;
      mpSquash = 1 + Math.sin(f * PI) * 0.16;
      mpAnt = -0.45 * Math.sin(f * PI);
    } else if (u5 < 0.52) {
      const crouch = Math.sin(seg(u5, 0.48, 0.52) * PI);
      mpX = nodes[2];
      mpY = railY - 4;
      mpLean = -crouch * 0.28;
      mpSquash = 1 - crouch * 0.24;
      mpAnt = crouch * 0.32;
    } else if (u5 < uLimit + 0.02) {
      const f = pArc3;
      mpX = lerp(nodes[2], nodes[3], f);
      mpY = railY - 4 - Math.sin(f * PI) * arcHeights[2];
      mpLean = Math.cos(f * PI) * 0.3;
      mpSquash = 1 + Math.sin(f * PI) * 0.16;
      mpAnt = -0.5 * Math.sin(f * PI);
    } else {
      const settle = seg(u5, uLimit + 0.02, uStops + 0.06);
      mpX = nodes[3] + smooth(seg(settle, 0, 0.35)) * 6;
      mpY = railY - 4;
      mpLean = springImpulse(settle, 6.5, 12) * 0.24;
      mpSquash = 1 - Math.abs(springImpulse(settle, 7, 14)) * 0.14;

      mpKey = (uLimit + 0.02) * 14 + easeOutCubic(settle) * 1.4;
      mpMood = u5 > uStops - 0.02 ? 'sleepy' : 'calm';
      mpAnt = springImpulse(settle, 5, 11) * 0.4;
    }

    const mpBlink = Math.sin(t * 2.3) > 0.96 ? 1 : 0;
    const airRatio = clamp((railY - 4 - mpY) / 140, 0, 1);
    drawPip({
      x: mpX,
      y: mpY,
      lean: mpLean,
      squash: mpSquash,
      wheelAngle: mpX * 0.055,
      keyAngle: mpKey,
      springWind: clamp(1.4 - smooth(seg(u5, uLimit, uStops)) * 1.4, 0, 2),
      springGlow: clamp(0.6 - smooth(seg(u5, uLimit, uStops)) * 0.6, 0, 1),
      cutaway: 0,
      eyeMood: mpMood,
      lookX: u5 > uStops ? 0.15 : 0.45,
      lookY: mpY < railY - 30 ? -0.15 : 0.05,
      blink: mpBlink,
      antLag: mpAnt,
      hasParcel: 1,
      parcelLift: 0.1,
      armPoke: 0,
      wavePhase: 0,
      rimColor: [255, 200, 122],
      rimAlpha: 0.42,
      scale: 0.72,
      facing: 1,
      shadowScale: 1 - airRatio * 0.75,
    });

    c.restore();
  }

  const dawnAmt = smoother(clamp((p - 0.3) / 4.7, 0, 1));

  let wakeAmt = 0.08;
  if (i === 0) wakeAmt = 0.08 + 0.04 * u;
  else if (i === 1) wakeAmt = lerp(0.12, 0.32, smooth(seg(u, 0.22, 0.95)));
  else if (i === 2) wakeAmt = lerp(0.32, 0.62, smooth(seg(u, 0.15, 0.92)));
  else if (i === 3) wakeAmt = lerp(0.62, 1.0, smooth(seg(u, 0.22, 0.96)));
  else wakeAmt = 1.0;

  const blinkCycle = (t * 0.42) % 1;
  const naturalBlink =
    blinkCycle > 0.94 ? Math.sin(((blinkCycle - 0.94) / 0.06) * PI) : 0;

  let camX = 0;
  let camY = -80;
  let camZoom = 1.15;
  let shakeX = 0;
  let shakeY = 0;

  let pipX = -52;
  let pipY = 0;
  let pipLean = 0;
  let pipSquash = 1;
  let pipKey = 0;
  let pipSpringWind = 0;
  let pipSpringGlow = 0;
  let pipCutaway = 0;
  let pipMood = 'happy';
  let pipLookX = 0.3;
  let pipLookY = 0;
  let pipAntLag = 0;
  let pipParcelLift = 0;
  let pipArmPoke = 0;
  let pipWave = 0;
  let pipSigh = 0;
  let pipAboard = false;
  let pipParcelPlaced = false;
  let pipShadowScale = 1;
  let pipScale = 1;
  let pipFacing = 1;

  let scanStatus = 'amber';
  let scanFlash = 0;
  let scanBeamAmt = 0;
  let scanBeamSweep = 0.5;
  let scanBtnPress = 0;
  let scanSparks = 0;
  let gateAngle = 0;
  let gateRattle = 0;

  let trainX = 430;
  let trainWheelRot = 0;
  let trainSpeed = 0;

  let gaugeAlpha = 0;
  let gaugeR1 = 0;
  let gaugeR2 = 0;
  let gaugeP1 = 0;
  let gaugeP2 = 0;
  let gaugeDouble = 0;

  if (i === 0) {
    const uTrain = clamp(wordU(0, 'train', 0.36), 0.26, 0.5);
    const uScan = clamp(
      Math.max(uTrain + 0.22, wordU(0, 'scan', 0.68)),
      0.56,
      0.78,
    );

    const hopF = seg(u, 0.14, 0.28);
    const hopY = -Math.sin(hopF * PI) * 14;
    const hopSq =
      hopF > 0 && hopF < 1
        ? 1 + Math.sin(hopF * PI) * 0.14
        : 1 - Math.abs(springImpulse(seg(u, 0.28, 0.42), 8, 16)) * 0.1;

    const antic =
      smooth(seg(u, uScan - 0.06, uScan + 0.02)) *
      (1 - smooth(seg(u, uScan + 0.02, uScan + 0.1)));
    const rollF = smoother(seg(u, uScan + 0.02, 0.96));
    const brakeRec = springImpulse(seg(u, 0.9, 1.0), 7, 15);

    pipX = lerp(-310, -52, rollF) - antic * 16;
    pipY = hopY;
    pipLean = -antic * 0.24 + Math.sin(rollF * PI) * 0.22 + brakeRec * 0.16;
    pipSquash = hopSq - antic * 0.1;
    pipKey = 2.0 + rollF * 8.0 + Math.sin(hopF * PI) * 0.4;
    pipAntLag = -Math.sin(rollF * PI) * 0.55 + antic * 0.28 + brakeRec * 0.25;
    pipParcelLift =
      smooth(seg(u, 0.88, 1.0)) * 0.45 + Math.sin(hopF * PI) * 0.25;
    pipMood = 'happy';
    pipLookX = lerp(-0.1, 0.5, smooth(seg(u, uTrain - 0.08, uTrain + 0.06)));
    pipLookY = lerp(0.35, -0.08, smooth(seg(u, 0.2, 0.36)));
    pipShadowScale = 1 - -hopY / 60;

    const camB = smoother(seg(u, uTrain - 0.05, uTrain + 0.22));
    const camC = smoother(seg(u, uScan - 0.04, 0.98));
    camX = lerp(lerp(-285, 175, camB), 20, camC);
    camY = lerp(lerp(-70, -92, camB), -80, camC);
    camZoom = lerp(lerp(1.56, 0.9, camB), 1.18, camC);

    scanStatus = 'amber';
    scanBeamAmt = smooth(seg(u, 0.94, 1.0)) * 0.4;
    scanBeamSweep = 0.1;
  } else if (i === 1) {
    const uRed = clamp(wordU(1, 'red', 0.12), 0.07, 0.22);
    const uDepot = clamp(
      Math.max(uRed + 0.16, wordU(1, 'depot', 0.34)),
      0.26,
      0.46,
    );
    const uHammer = clamp(
      Math.max(uDepot + 0.18, wordU(1, 'hammering', 0.58)),
      0.5,
      0.68,
    );

    const beamF = seg(u, 0.0, uRed);
    const redHit = seg(u, uRed, uRed + 0.22);
    const recoil =
      easeOutCubic(seg(u, uRed, uRed + 0.12)) *
      (1 - smooth(seg(u, uHammer - 0.08, uHammer + 0.04)));

    const hamSpan = seg(u, uHammer, 0.85);
    let poke = 0;
    let hamFlash = 0;
    let hamSpark = 0;
    if (hamSpan > 0 && hamSpan < 1) {
      const cyc = (hamSpan * 4.0) % 1;
      poke = Math.pow(Math.sin(cyc * PI), 1.6);
      hamFlash = cyc > 0.38 ? Math.exp(-(cyc - 0.38) * 5.5) : 0;
      hamSpark = cyc > 0.38 && cyc < 0.78 ? 1 - (cyc - 0.38) / 0.4 : 0;
    }

    const backoff = smoother(seg(u, 0.84, 1.0));
    pipX = lerp(-52 - recoil * 38 + poke * 8, -98, backoff);
    pipLean =
      -Math.sin(clamp(redHit * 2.2, 0, 1) * PI) * 0.28 +
      poke * 0.22 -
      Math.sin(backoff * PI) * 0.08;
    pipSquash =
      1 - Math.sin(clamp(redHit * 2.5, 0, 1) * PI) * 0.16 - poke * 0.08;
    pipParcelLift = (1 - smooth(seg(u, uRed, uRed + 0.1))) * 0.45 * (1 - poke);
    pipArmPoke = poke;
    pipAntLag = -pipLean * 1.4;
    pipKey = 10.0 + poke * 0.3;
    pipSigh = seg(u, 0.85, 0.98);

    if (u < uRed) {
      pipMood = 'happy';
      pipLookX = 0.45;
    } else if (u < uDepot) {
      pipMood = 'startled';
      pipLookX = 0.55;
      pipLookY = -0.15;
    } else if (u < uHammer) {
      pipMood = 'curious';
      pipLookX = 0.35;
      pipLookY = -0.55;
    } else if (u < 0.86) {
      pipMood = 'determined';
      pipLookX = 0.6;
      pipLookY = 0.05;
    } else {
      pipMood = 'calm';
      pipLookX = 0.1;
      pipLookY = 0.1;
    }

    scanBeamAmt =
      u < uRed
        ? (0.4 + 0.6 * smooth(seg(u, 0, 0.04))) *
          (1 - seg(u, uRed - 0.02, uRed))
        : 0;
    scanBeamSweep = lerp(0.1, 1.0, beamF);
    scanStatus = u >= uRed ? 'red' : 'amber';
    const initFlash = u >= uRed ? Math.exp(-(u - uRed) * 9.0) : 0;
    scanFlash = Math.max(initFlash, hamFlash);
    scanBtnPress = poke;
    scanSparks = hamSpark;
    gateRattle =
      (u >= uRed ? springImpulse(seg(u, uRed, uRed + 0.14), 8, 28) * 0.09 : 0) +
      hamFlash * Math.sin(t * 48) * 0.03;

    const sh = u >= uRed ? Math.exp(-(u - uRed) * 18) : 0;
    shakeX = Math.sin(t * 95) * 6 * sh;
    shakeY = Math.cos(t * 82) * 4 * sh;

    const c1 = smoother(seg(u, uRed, uRed + 0.14));
    const c2 = smoother(seg(u, uDepot - 0.05, uDepot + 0.18));
    const c3 = smoother(seg(u, uHammer - 0.06, uHammer + 0.1));
    const c4 = smoother(seg(u, 0.85, 1.0));

    camX = lerp(lerp(lerp(lerp(20, 0, c1), 40, c2), -28, c3), -92, c4);
    camY = lerp(lerp(lerp(lerp(-80, -78, c1), -125, c2), -72, c3), -80, c4);
    camZoom = lerp(
      lerp(lerp(lerp(1.18, 1.32, c1), 0.94, c2), 1.48, c3),
      1.55,
      c4,
    );
  } else if (i === 2) {
    const uOne = clamp(wordU(2, 'one', 0.42), 0.3, 0.54);
    const uRolls = clamp(
      Math.max(uOne + 0.22, wordU(2, 'rolls', 0.72)),
      0.62,
      0.82,
    );

    const windProg = smoother(seg(u, 0.04, uOne));
    const launchF = seg(u, uRolls - 0.02, 0.96);
    const launchEase = springVal(launchF, 0.62, 10.5);

    const unwind = easeOutCubic(seg(u, uRolls - 0.02, 0.94));
    pipSpringWind = windProg * 1.05 * (1 - unwind);
    pipSpringGlow = clamp(windProg * 0.95 * (1 - unwind * 0.85), 0, 1);

    pipCutaway =
      smoother(seg(u, 0.02, 0.18)) *
      (1 - smoother(seg(u, uRolls - 0.04, uRolls + 0.1)));

    const ratchetStep = windProg * 1.0 + Math.sin(windProg * 6 * TAU) * 0.015;
    pipKey = 10.0 - ratchetStep * TAU * 1.2 + unwind * TAU * 2.2;

    const hunker =
      windProg * (1 - smooth(seg(u, uRolls - 0.03, uRolls + 0.06)));
    const launchDip = Math.sin(
      clamp(seg(u, uRolls - 0.04, uRolls + 0.06), 0, 1) * PI,
    );
    const brakeRec = springImpulse(seg(u, 0.88, 1.0), 7.5, 16);

    pipX = lerp(-98 - hunker * 8, -52, clamp(launchEase, 0, 1.04));
    pipLean =
      -hunker * 0.18 +
      Math.sin(clamp(launchF, 0, 1) * PI) * 0.28 +
      brakeRec * 0.14;
    pipSquash =
      1 -
      hunker * 0.12 -
      launchDip * 0.12 +
      Math.sin(clamp(launchF, 0, 1) * PI) * 0.08;
    pipAntLag =
      hunker * 0.22 -
      Math.sin(clamp(launchF, 0, 1) * PI) * 0.65 +
      brakeRec * 0.22;
    pipParcelLift = smooth(seg(u, 0.86, 1.0)) * 0.45;
    pipMood = u < uRolls - 0.04 ? 'calm' : 'happy';
    pipLookX = lerp(0.1, 0.5, smooth(seg(u, uRolls - 0.06, uRolls + 0.08)));
    pipLookY = 0;

    gaugeAlpha =
      smoother(seg(u, 0.1, 0.24)) *
      (1 - smoother(seg(u, uRolls - 0.02, uRolls + 0.1)));
    gaugeR1 = smoother(seg(u, uOne - 0.04, uRolls - 0.04));
    gaugeP1 = u >= uRolls - 0.06 ? Math.exp(-(u - (uRolls - 0.06)) * 12) : 0;

    scanStatus = 'amber';
    scanBeamAmt = smooth(seg(u, 0.94, 1.0)) * 0.45;
    scanBeamSweep = 0.12;

    const cIn = smoother(seg(u, 0.0, 0.22));
    const cHold = smoother(seg(u, uOne, uRolls - 0.04));
    const cTrack = smoother(seg(u, uRolls - 0.04, 0.98));
    camX = lerp(lerp(lerp(-92, -104, cIn), -84, cHold), 16, cTrack);
    camY = lerp(lerp(lerp(-80, -70, cIn), -76, cHold), -80, cTrack);
    camZoom = lerp(lerp(lerp(1.55, 2.08, cIn), 1.56, cHold), 1.24, cTrack);
  } else if (i === 3) {
    const uRed = clamp(wordU(3, 'red', 0.09), 0.05, 0.18);
    const uTwice = clamp(
      Math.max(uRed + 0.18, wordU(3, 'twice', 0.34)),
      0.26,
      0.44,
    );
    const uOne = clamp(
      Math.max(uTwice + 0.16, wordU(3, 'one', 0.56)),
      0.48,
      0.66,
    );
    const uTwo = clamp(
      Math.max(uOne + 0.16, wordU(3, 'two', 0.78)),
      0.68,
      0.86,
    );

    const beamF = seg(u, 0, uRed);
    const recoilF = smoother(seg(u, uRed, uRed + 0.16));

    const deepWind = smoother(seg(u, 0.22, uOne + 0.04));
    pipSpringWind = deepWind * 2.05;
    pipSpringGlow = clamp(deepWind * 1.15, 0, 1);
    pipCutaway =
      smoother(seg(u, 0.2, 0.34)) * (1 - smoother(seg(u, 0.88, 0.99)));

    pipKey = 10.0 + TAU - deepWind * TAU * 2.35;

    pipX = lerp(-52, -115, recoilF) - deepWind * 2;
    pipLean = -recoilF * 0.12 - deepWind * 0.24;
    pipSquash =
      1 -
      Math.sin(clamp(seg(u, uRed, uRed + 0.12), 0, 1) * PI) * 0.14 -
      deepWind * 0.17;
    pipAntLag = deepWind * 0.36;
    pipParcelLift = (1 - smooth(seg(u, uRed, uRed + 0.08))) * 0.45;
    pipMood = u < uRed ? 'happy' : u < 0.24 ? 'startled' : 'determined';
    pipLookX = 0.48;
    pipLookY = 0;

    gaugeAlpha =
      smoother(seg(u, 0.28, 0.4)) * (1 - smoother(seg(u, 0.93, 1.0)));
    gaugeDouble = smoother(seg(u, uTwice - 0.04, uTwice + 0.12));
    gaugeR1 = smoother(seg(u, uOne - 0.04, uTwo - 0.04));
    gaugeR2 = smoother(seg(u, uTwo - 0.02, 0.95));
    gaugeP1 = u >= uOne ? Math.exp(-(u - uOne) * 10) : 0;
    gaugeP2 = u >= uTwo ? Math.exp(-(u - uTwo) * 10) : 0;

    pipSquash -= gaugeP1 * 0.04 + gaugeP2 * 0.05;

    scanBeamAmt =
      u < uRed
        ? (0.45 + 0.55 * smooth(seg(u, 0, 0.03))) *
          (1 - seg(u, uRed - 0.02, uRed))
        : 0;
    scanBeamSweep = lerp(0.12, 1.0, beamF);
    scanStatus =
      u < uRed ? 'amber' : u < 0.52 ? 'red' : u > 0.94 ? 'green' : 'amber';
    scanFlash =
      u >= uRed && u < 0.42
        ? Math.exp(-(u - uRed) * 8.5)
        : u > 0.94
          ? smooth(seg(u, 0.94, 1.0)) * 0.5
          : 0;
    gateRattle =
      u >= uRed ? springImpulse(seg(u, uRed, uRed + 0.14), 8, 26) * 0.07 : 0;

    const sh = u >= uRed ? Math.exp(-(u - uRed) * 18) : 0;
    shakeX = Math.sin(t * 92) * 5 * sh;
    shakeY = Math.cos(t * 78) * 3 * sh;

    const cWind = smoother(seg(u, 0.18, 0.42));
    const cPull = smoother(seg(u, uTwo - 0.04, 0.99));
    camX = lerp(lerp(16, -112, cWind), 24, cPull);
    camY = lerp(lerp(-80, -78, cWind), -80, cPull);
    camZoom = lerp(lerp(1.24, 1.82, cWind), 1.16, cPull);
  } else if (i === 4) {
    const uGreen = clamp(wordU(4, 'green', 0.12), 0.06, 0.22);
    const uShoots = clamp(
      Math.max(uGreen + 0.12, wordU(4, 'shoots', 0.28)),
      0.2,
      0.4,
    );
    const uTrain = clamp(
      Math.max(uShoots + 0.16, wordU(4, 'train', 0.48)),
      0.38,
      0.62,
    );

    const launchToScan = easeOutCubic(seg(u, 0.0, uGreen + 0.06));
    gateAngle = easeOutBack(seg(u, uGreen, uGreen + 0.22), 1.45) * 1.38;

    scanStatus = 'green';
    scanFlash = Math.max(0.35, Math.exp(-Math.max(0, u - uGreen) * 5.0));
    scanBeamAmt =
      seg(u, 0.04, uGreen + 0.04) * (1 - seg(u, uGreen + 0.04, uGreen + 0.14));
    scanBeamSweep = seg(u, 0.04, uGreen + 0.12);

    const trainMoveF = seg(u, uTrain - 0.1, 1.0);
    const trainAccel = trainMoveF * trainMoveF * 650;
    trainX = 430 + trainAccel;
    trainSpeed = clamp(trainMoveF * 1.4, 0, 1);
    trainWheelRot = trainAccel * 0.042;

    const dashStart = uShoots - 0.04;
    const leapStart = dashStart + 0.22;
    const landTime = leapStart + 0.18;

    const dashF = easeInCubic(seg(u, dashStart, leapStart));
    const leapF = seg(u, leapStart, landTime);

    const totalUnwind = easeOutCubic(seg(u, 0.0, leapStart));
    pipSpringWind = 2.05 * (1 - totalUnwind);
    pipSpringGlow = 1.0 * (1 - totalUnwind);
    pipKey = 10.0 + TAU - 2.35 * TAU + totalUnwind * TAU * 4.5;

    if (u < leapStart) {
      const xScan = lerp(-117, -46, launchToScan);
      pipX = lerp(xScan, 255, dashF);
      pipY = dashF > 0.72 ? -seg(dashF, 0.72, 1.0) * 8 : 0;
      pipLean = lerp(-0.36, 0.26, launchToScan) + dashF * 0.18;
      pipSquash =
        lerp(0.83, 1.0, launchToScan) +
        Math.sin(launchToScan * PI) * 0.1 -
        Math.sin(dashF * PI) * 0.08;
      pipAntLag = lerp(0.36, -0.55, launchToScan) - dashF * 0.45;
      pipMood = u >= uGreen ? 'joy' : 'happy';
      pipLookX = 0.55;
      pipParcelLift = u < dashStart ? 0.45 * launchToScan : 0.15;
    } else if (u < landTime) {
      const doorWorldX = trainX + 36;
      pipX = lerp(255, doorWorldX, leapF);
      pipY = lerp(-8, -26, leapF) - Math.sin(leapF * PI) * 76;
      pipLean = lerp(0.42, -0.14, leapF);
      pipSquash = 1 + Math.sin(leapF * PI) * 0.22;
      pipScale = lerp(1.0, 0.84, smoother(leapF));
      pipAntLag = -0.75 * (1 - leapF);
      pipMood = 'joy';
      pipLookX = 0.5;
      pipShadowScale = clamp(1 - Math.sin(leapF * PI) * 0.85, 0.1, 1);
    } else {
      pipAboard = true;
      const aboardF = seg(u, landTime, 1.0);
      pipParcelPlaced = aboardF > 0.2;
      pipFacing = lerp(1, -1, smoother(seg(aboardF, 0.12, 0.3)));
      pipWave = seg(u, landTime + 0.18, 1.0);
      pipMood = 'joy';
      pipLookX = -0.2;
      pipLean = springImpulse(seg(u, landTime, landTime + 0.22), 7, 15) * 0.18;
      pipSquash =
        1 -
        Math.abs(springImpulse(seg(u, landTime, landTime + 0.22), 7, 16)) *
          0.18;
      pipAntLag = springImpulse(seg(u, landTime, landTime + 0.28), 5, 13) * 0.3;
    }

    const cChase = smoother(seg(u, dashStart - 0.04, landTime));
    const cWide = smoother(seg(u, landTime - 0.04, 1.0));
    camX = lerp(lerp(24, 340, cChase), 640, cWide);
    camY = lerp(lerp(-80, -86, cChase), -105, cWide);
    camZoom = lerp(lerp(1.16, 1.04, cChase), 0.82, cWide);
  } else {
    const depart = seg(u, 0.0, 0.34);
    trainX = 1080 + easeOutCubic(depart) * 760;
    trainSpeed = 1.0;
    trainWheelRot = 650 * 0.042 + depart * 32;
    gateAngle = 1.38;
    scanStatus = 'green';
    scanFlash = 0.3;
    pipAboard = true;
    pipParcelPlaced = true;
    pipFacing = -1;
    pipWave = 1 + u * 2;
    pipMood = 'joy';

    const settleCam = smoother(seg(u, 0.0, 0.3));
    camX = lerp(640, 700, settleCam);
    camY = lerp(-105, -120, settleCam);
    camZoom = lerp(0.82, 0.8, settleCam);
  }

  drawSkyAndDawn(dawnAmt, camX);

  const worldFade = i === 5 ? 1 - smoother(seg(u, 0.08, 0.3)) * 0.72 : 1;
  c.save();
  c.globalAlpha = worldFade;
  c.translate(W * 0.5 + shakeX, H * 0.64 + shakeY);
  c.scale(camZoom, camZoom);
  c.translate(-camX, -camY);

  drawDepotWorldBg(wakeAmt, dawnAmt, camX);

  const pipInsideOpts = pipAboard
    ? {
        x: 36,
        y: -26,
        lean: pipLean,
        squash: pipSquash,
        wheelAngle: 0,
        keyAngle: pipKey,
        springWind: 0,
        springGlow: 0,
        cutaway: 0,
        eyeMood: 'joy',
        lookX: -0.25,
        lookY: -0.05,
        blink: naturalBlink,
        antLag: pipAntLag,
        hasParcel: pipParcelPlaced ? 0 : 1,
        parcelLift: 0,
        armPoke: 0,
        wavePhase: pipWave,
        rimColor: [255, 224, 142],
        rimAlpha: 0.45,
        scale: 0.84,
        facing: pipFacing,
        shadowScale: 0.8,
        parcelPlaced: pipParcelPlaced,
      }
    : null;
  drawTrain(
    trainX,
    trainWheelRot,
    trainSpeed,
    dawnAmt,
    pipAboard,
    pipInsideOpts,
  );

  const scRGB =
    scanStatus === 'red'
      ? [255, 74, 74]
      : scanStatus === 'green'
        ? [74, 245, 146]
        : [255, 194, 84];
  drawPlatform(scRGB, 0.35 + scanFlash * 0.65, dawnAmt);

  drawScannerAndGate({
    status: scanStatus,
    flash: scanFlash,
    bootProg: wakeAmt,
    beamAmt: scanBeamAmt,
    beamSweep: scanBeamSweep,
    buttonPress: scanBtnPress,
    gateAngle,
    gateRattle,
    sparks: scanSparks,
  });

  if (gaugeAlpha > 0.01) {
    drawWindGauge(
      pipX - 6,
      pipY - 68,
      gaugeR1,
      gaugeR2,
      gaugeP1,
      gaugeP2,
      gaugeDouble,
      gaugeAlpha,
    );
  }

  if (!pipAboard) {
    const nearScanner = clamp(1 - Math.abs(pipX - 10) / 240, 0, 1);
    const rimCol =
      scanFlash > 0.12 && nearScanner > 0.15 ? scRGB : [255, 206, 128];
    const rimAlp =
      scanFlash > 0.12 && nearScanner > 0.15
        ? scanFlash * nearScanner * 0.9
        : 0.25 + dawnAmt * 0.25;

    drawPip({
      x: pipX,
      y: pipY,
      lean: pipLean,
      squash: pipSquash,
      wheelAngle: pipX * 0.044,
      keyAngle: pipKey,
      springWind: pipSpringWind,
      springGlow: pipSpringGlow,
      cutaway: pipCutaway,
      eyeMood: pipMood,
      lookX: pipLookX,
      lookY: pipLookY,
      blink: naturalBlink,
      antLag: pipAntLag,
      hasParcel: 1,
      parcelLift: pipParcelLift,
      armPoke: pipArmPoke,
      wavePhase: 0,
      rimColor: rimCol,
      rimAlpha: rimAlp,
      scale: pipScale,
      facing: 1,
      shadowScale: pipShadowScale,
      sighAmt: pipSigh,
    });
  }

  if (i === 4 && u > 0.24 && u < 0.68) {
    const streakA = Math.sin(seg(u, 0.24, 0.68) * PI) * 0.42;
    c.strokeStyle = rgba([255, 240, 198], streakA);
    c.lineWidth = 2.5;
    c.lineCap = 'round';
    for (let k = 0; k < 10; k++) {
      const sy = -15 - k * 24 + Math.sin(k * 2.1) * 10;
      const sx = pipX - 60 - ((t * 520 + k * 73) % 260);
      const len = 34 + (k % 3) * 26;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx - len, sy);
      c.stroke();
    }
  }

  c.restore();

  if (i === 5) {
    drawBackoffOverlay(u);
  }

  const moteCol = mixRGB([175, 210, 255], [255, 224, 162], dawnAmt);
  for (let m = 0; m < 16; m++) {
    const mx = ((hash(m * 9.3) * W + t * (10 + (m % 4) * 5)) % (W + 40)) - 20;
    const my = (((hash(m * 4.7) * H - t * (6 + (m % 3) * 4)) % H) + H) % H;
    const ma =
      (0.14 + 0.16 * Math.sin(t * 2.2 + m * 3.1)) * (0.6 + 0.4 * dawnAmt);
    fillCircle(mx, my, 1.4 + (m % 3) * 0.9, rgba(moteCol, ma));
  }

  const vig = c.createRadialGradient(
    W * 0.5,
    H * 0.5,
    W * 0.34,
    W * 0.5,
    H * 0.5,
    W * 0.74,
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(6,10,22,0.38)');
  c.fillStyle = vig;
  c.fillRect(0, 0, W, H);
}

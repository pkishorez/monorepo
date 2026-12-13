export default function draw(c, { t, p }) {
  const { sin, PI } = Math,
    tau = 2 * PI;
  const ink = '#142940',
    jade = '#087677',
    mint = '#65ead0',
    paper = '#fff0cb',
    orange = '#ff704d',
    gold = '#ffc253';
  const ramp = (a, b) => {
    const f = Math.min(1, Math.max(0, (p - a) / (b - a)));
    return f * f * (3 - 2 * f);
  };
  const beat = (a, b, d, e) => ramp(a, b) - ramp(d, e);
  const group = (x, y, s, r, fn, alpha = 1) => {
    if (alpha <= 0 || s <= 0) return;
    c.save();
    c.globalAlpha *= alpha;
    c.translate(x, y);
    c.rotate(r);
    c.scale(s, s);
    fn();
    c.restore();
  };
  const fill = (color) => {
    c.fillStyle = color;
    c.fill();
  };
  const box = (x, y, w, h, r, color) => {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    if (color) fill(color);
    else c.clip();
  };
  const oval = (x, y, w, h, color) => {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, tau);
    fill(color);
  };
  const dot = (x, y, r, color) => oval(x, y, r, r, color);
  const path = (color, width, ...a) => {
    c.beginPath();
    c.moveTo(a[0], a[1]);
    for (let j = 2; j < a.length; j += 2) c.lineTo(a[j], a[j + 1]);
    if (width) {
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
    } else fill(color);
  };
  const label = (str, x, y, size, color) => {
    c.font = 'bold ' + size + 'px Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(str, x, y);
  };
  const wash = (a, b, top, bottom) => {
    const grad = c.createLinearGradient(0, a, 0, b);
    grad.addColorStop(0, top);
    grad.addColorStop(1, bottom);
    return grad;
  };
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const left = beat(0.19, 0.38, 0.43, 0.64) + beat(3.92, 4.22, 4.47, 4.82);
  const right = beat(0.44, 0.64, 0.7, 0.86) + beat(2.32, 2.78, 3.75, 4.08);
  const reels = beat(1.41, 1.95, 2.27, 2.72);
  const receipt = beat(6.11, 6.37, 6.8, 7.08);
  const movie = beat(2.79, 3.06, 3.33, 3.64);
  const queue = beat(3.38, 3.62, 3.79, 4.07) + beat(4.42, 4.84, 4.98, 5.25);
  const zoom =
    1 +
    0.58 * left +
    0.65 * right +
    1.19 * movie +
    0.33 * reels +
    0.33 * receipt +
    0.12 * beat(0.79, 0.92, 1.16, 1.56) +
    0.065 * beat(5, 5.2, 7.36, 8);
  const dx = (right - left) * (245 + 69 * movie) - 135 * receipt;
  const cut = beat(0.78, 0.93, 5, 5.19);
  const play = ramp(3.025, 3.31),
    pause = ramp(3.25, 3.37);
  const resend = ramp(6, 6.25),
    delivery = ramp(5.39, 5.69);
  const ack = ramp(6.75, 7.06);
  c.save();
  c.translate(640, 360);
  c.scale(zoom, zoom);
  c.translate(
    -640 - dx,
    -360 - Math.min(360 - 360 / zoom, 55 * reels + 125 * queue) + 50 * movie,
  );

  box(-40, -30, 680, 790, 0, wash(0, 580, '#ed9a65', '#ffdb93'));
  for (let j = -3; j < 8; j++) {
    const x = j * 148 + 18 * sin(t * 0.19);
    path('#fff5ba4a', 0, x, 0, x + 91, 0, x - 286, 585, x - 377, 585);
  }
  box(0, 546, 640, 200, 0, '#cf6746');
  path('#f58b54', 0, 0, 546, 640, 546, 640, 643, 0, 643);
  for (let k = 0; k < 12; k++)
    box(
      35 + ((k * 241) % 470),
      551 + ((k * 23) % 88),
      65 + ((k * 17) % 80),
      3,
      1,
      '#903d3533',
    );
  oval(319, 580, 202, 20, '#772e3444');
  path(ink, 0, 283, 450, 354, 450, 372, 577, 265, 577);
  box(212, 567, 218, 17, 8, ink);
  box(212, 567, 218, 6, 3, '#456276');

  group(54, 478, 1, 0, () => {
    for (let k = -2; k <= 2; k++)
      group(0, 0, 1, k * 0.38 + 0.05 * sin(t * 1.4 + k), () => {
        const h = 132 - k * k * 16;
        path(jade, 5, 0, 0, 0, -h);
        oval(0, -h, 21, 55, k % 2 ? jade : '#21977e');
        path('#9ccd90', 2, 0, -h + 46, 0, -h - 29);
      });
    path(paper, 0, -50, 0, 48, 0, 34, 87, -33, 87);
    box(-55, -6, 107, 19, 6, orange);
    path(orange, 6, -37, 37, 38, 37);
  });

  box(640, -30, 680, 790, 0, '#236071');
  box(669, 33, 587, 531, 68, '#144354');
  box(672, 21, 585, 528, 68, '#9fcfc5');
  c.save();
  box(689, 39, 550, 488, 55);
  box(680, 35, 570, 500, 0, wash(50, 394, '#62c7d5', '#ffe49b'));
  dot(1101, 158, 62, '#fff1b2');
  for (let k = 0; k < 7; k++) {
    const x = 570 + ((k * 145 + 1040 - ((t * 22) % 1040)) % 1040);
    box(x, 85 + (k % 3) * 41, 64 + k * 10, 10, 5, '#fff9ddae');
  }
  for (let k = 0; k < 2; k++)
    for (let j = 0; j < 7; j++) {
      const x = 420 + j * 190 - ((t * (32 + 55 * k)) % 190);
      path(
        k ? '#34898a' : '#84b5a2',
        0,
        x - 90,
        385,
        x + 79,
        165 + k * 89,
        x + 281,
        385,
      );
      path(
        k ? '#297485' : '#659d98',
        0,
        x + 79,
        165 + k * 89,
        x + 281,
        385,
        x + 140,
        385,
      );
    }
  box(680, 346, 580, 200, 0, '#86dbca');
  for (let j = 0; j < 26; j++)
    box(
      555 + ((j * 127 + 820 - ((t * 167) % 820)) % 820),
      357 + ((j * 41) % 122),
      60,
      4,
      2,
      '#ffecbbba',
    );
  for (let j = 0; j < 4; j++) {
    const x = 560 + j * 320 - ((t * 385) % 320);
    box(x, 389, 16, 150, 3, '#124d60');
    path('#124d60', 6, x, 481, x + 320, 396);
  }
  box(680, 390, 570, 14, 0, '#235766');
  for (let j = 0; j < 3; j++)
    path(
      '#ffffff25',
      0,
      810 + 156 * j,
      35,
      867 + 156 * j,
      35,
      658 + 156 * j,
      527,
      601 + 156 * j,
      527,
    );
  c.restore();
  box(640, 556, 666, 24, 8, '#79a9a2');
  box(640, 580, 666, 166, 0, '#184055');
  for (let j = 0; j < 9; j++) box(660 + j * 80, 612, 51, 125, 22, '#21536a');
  box(630, -40, 20, 805, 3, ink);

  const link = (x1, x2, y, col) => {
    path(ink, 13, x1, y, x2, y);
    path(col, 5, x1, y, x2, y);
    dot(x2, y, 10, ink);
    dot(x2, y, 6, col);
  };
  const gap = cut * 43;
  link(494, 640 - gap, 325, cut > 0.5 ? orange : mint);
  link(850, 640 + gap, 325, cut > 0.5 ? orange : mint);
  group(640, 325, cut, 0, () => {
    dot(0, 0, 30, ink);
    path(orange, 6, -10, -10, 10, 10);
    path(orange, 6, -10, 10, 10, -10);
  });
  const burst = (x, y, f, col) => {
    group(
      x,
      y,
      1,
      0,
      () => {
        for (let j = 0; j < 9; j++)
          group(0, 0, 1, (j * tau) / 9, () =>
            path(col, 4, 0, 26 + f * 38, 0, 28 + f * 61),
          );
      },
      4 * f * (1 - f),
    );
  };
  burst(640, 325, ramp(0.8, 1.01), paper);

  const reel = (x, y, full, focus) => {
    group(x, y, 1 + 0.52 * focus, t * 0.58 + full * PI * 2 + play * 3, () => {
      dot(0, 0, 40, ink);
      dot(0, 0, 36, full > 0.12 ? gold : '#627f8a');
      dot(0, 0, 32, ink);
      for (let j = 0; j < 20; j++)
        group(0, 0, 1, (j * tau) / 20, () => box(-2, -35, 4, 4, 1, paper));
      dot(0, 0, 10 + 19 * full, orange);
      for (let j = 0; j < 3; j++)
        dot(0, 0, 7 + (17 - j * 5) * full, j % 2 ? orange : '#ce4831');
      dot(0, 0, 11, paper);
      dot(0, 0, 5, ink);
    });
  };
  const ticket = (x, y, s, r = 0) => {
    group(x, y, s, r, () => {
      box(-53, -23, 106, 51, 8, ink);
      box(-53, -25, 106, 49, 8, gold);
      dot(-53, 0, 7, ink);
      dot(53, 0, 7, ink);
      label('0:30', 0, 2, 30, ink);
    });
  };
  const sprout = (x, y, s, r = 0) => {
    group(x, y, s, r, () => {
      box(-47, -29, 94, 62, 12, ink);
      box(-44, -30, 88, 58, 10, mint);
      path(jade, 5, 0, 19, 0, -5);
      group(-11, -4, 1, 0.61, () => oval(0, 0, 15, 7, jade));
      group(11, -11, 1, -0.59, () => oval(0, 0, 16, 8, jade));
      path(ink, 4, -15, 19, 15, 19);
    });
  };

  for (const phone of [false, true]) {
    const x = phone ? 954 : 320,
      bob = phone ? sin(t * 2.8) * 2 : 0;
    const progress = phone ? play : delivery;
    const extra = phone ? ramp(5.37, 5.46) : ramp(4.04, 4.37);
    const full = phone ? ramp(2.51, 2.86) : 1;
    const focus = reels * (phone ? 1 : 0.88);
    group(x, 320 + bob, 1, phone ? 0.012 * sin(t * 1.7) : 0, () => {
      const w = phone ? 302 : 447,
        h = phone ? 492 : 336;
      box(-w / 2 - 5, -h / 2 + 4, w + 10, h + 11, 34, '#071929');
      box(-w / 2, -h / 2, w, h, 31, '#456276');
      box(-w / 2 + 4, -h / 2 + 5, w - 8, h - 9, 28, ink);
      if (phone) {
        box(-42, -230, 84, 11, 6, '#071929');
        box(-155, -122, 6, 60, 3, ink);
        box(150, -81, 6, 64, 3, ink);
        box(-50, 221, 100, 5, 3, paper);
      }
      const titleGlow = beat(0.92, 1.08, 1.33, 1.6);
      group(0, phone ? -161 : -118, 1 + 0.08 * titleGlow, 0, () => {
        label('Sailing', 0, 0, 36, paper);
        box(-54, 24, 108 * titleGlow, 3, 1, mint);
      });
      const fw = phone ? 264 : 391;
      c.save();
      box(-fw / 2, -83, fw, 158, 15);
      box(-fw / 2, -83, fw, 158, 0, wash(-83, 30, '#ff825d', '#ffda80'));
      dot(57 - 35 * progress, -34, 33, paper);
      path('#ce5850', 0, -210, 22, -130, -24, -74, 4, -46, -8, 10, 25);
      for (let k = 0; k < 3; k++) {
        const y = 7 + k * 24;
        box(-210, y + 4, 420, 40, 0, ['#259e9b', jade, '#114959'][k]);
        for (let j = 0; j < 17; j++) {
          const xx = -240 + j * 32 - ((progress * 164 + k * 11) % 32);
          oval(xx, y + 6, 18, 10, ['#259e9b', jade, '#114959'][k]);
          box(xx, y + 12, 13, 2, 1, '#b4f4d7aa');
        }
        if (k === 0)
          group(
            -59 + 107 * progress,
            y + 4 * sin(progress * 16),
            1,
            0.09 * sin(progress * 14),
            () => {
              path(ink, 4, 0, -68, 0, 8);
              path(paper, 0, -5, -65, -5, -3, -45, -3);
              path(orange, 0, 5, -55, 36, -3, 5, -3);
              path(ink, 0, -52, 4, 51, 4, 31, 22, -36, 22);
              path(paper, 3, -45, 10, 42, 10);
            },
          );
      }
      c.restore();
      const run = phone ? beat(2.83, 3.01, 3.23, 3.36) : 0;
      group(0, -4, 1 - run, 0, () => {
        dot(0, 0, 25, '#142940d9');
        if (phone && pause > 0)
          group(
            0,
            0,
            1,
            0,
            () => {
              box(-10, -11, 7, 22, 2, paper);
              box(3, -11, 7, 22, 2, paper);
            },
            pause,
          );
        group(
          0,
          0,
          1,
          0,
          () => path(paper, 0, -6, -12, 13, 0, -6, 12),
          phone ? 1 - pause : 1,
        );
      });
      box(-fw / 2, 82, fw, 5, 2, '#426579');
      box(-fw / 2, 82, fw * progress * 0.5, 5, 2, mint);
      dot(-fw / 2 + fw * progress * 0.5, 84, 5, mint);
      const rx = phone ? -83 : 145;
      reel(rx, phone ? 145 : 128, full, focus);
      if (phone)
        group(rx, 145, beat(2.29, 2.46, 2.56, 2.78), 0, () => {
          dot(0, 0, 31, mint);
          path(ink, 5, 0, -16, 0, 12, -12, 0);
          path(ink, 5, 0, 12, 12, 0);
        });
      sprout(phone ? 75 : -141, phone ? 145 : 126, extra);
      if (!phone)
        ticket(0, 125, ramp(5.64, 5.74) + 0.14 * beat(6.19, 6.25, 6.25, 6.33));
      else group(0, 0, 1, 0, () => label('0:30', 0, 106, 19, mint), pause);
    });
  }

  oval(541, 607, 70, 12, '#843c3744');
  dot(583, 559, 32, paper);
  dot(583, 559, 21, '#f58b54');
  box(486, 511, 99, 96, 24, paper);
  oval(535, 519, 49, 13, paper);
  oval(535, 520, 42, 9, '#793e34');
  for (let j = 0; j < 3; j++) {
    const f = (t * 0.54 + j / 3) % 1;
    group(
      529 + 11 * sin(f * 7 + j),
      501 - f * 72,
      1,
      0,
      () => oval(0, 0, 5 + 7 * f, 14, paper),
      0.7 * sin(f * PI),
    );
  }
  path(
    '#bd5a41',
    0,
    1117,
    377,
    1175,
    404,
    1242,
    580,
    1320,
    660,
    1320,
    755,
    1018,
    755,
    969,
    564,
    1108,
    556,
  );
  for (let j = 0; j < 3; j++) box(770, 367 + j * 48, 46, 48, 23, '#ee9866');
  group(1115, 401, 1, -0.39, () => {
    box(-27, -48, 65, 214, 33, '#ffae79');
    box(-16, -34, 36, 50, 17, '#ffcf9f');
  });
  path('#e94f3f', 0, 1016, 638, 1260, 562, 1360, 750, 1045, 750);
  path(gold, 12, 1027, 659, 1262, 588);

  const pending = beat(3.31, 3.54, 7, 7.18);
  const tuck = ramp(3.32, 3.59);
  const tx = 953 - 186 * tuck,
    ty = 414 + 139 * tuck - 75 * sin(PI * tuck);
  group(767, 559, pending, 0, () => {
    box(-73, -32, 146, 81, 14, ink);
    for (let j = 0; j < 3; j++) box(-52, -22 + j * 8, 104, 37, 4, '#60989c');
  });
  ticket(tx, ty, pending, -0.22 * sin(tuck * PI));
  group(767, 579, pending, 0, () => {
    box(-73, 0, 146, 32, 9, jade);
    for (let j = -1; j <= 1; j++) dot(j * 13, -1 + 15, 4, paper);
  });
  const travel = (a, b, h, start, end, icon) => {
    const f = ramp(start, end);
    if (f > 0 && f < 1) {
      const x = a + (b - a) * f,
        y = 451 - h * sin(PI * f);
      for (let k = 1; k <= 9; k++) {
        const v = Math.max(0, f - k * 0.026);
        dot(
          a + (b - a) * v,
          451 - h * sin(PI * v),
          5 * (1 - k / 10) * sin(f * PI),
          paper,
        );
      }
      icon(x, y, Math.min(1, 9 * f, 9 * (1 - f)), 0.18 * sin(f * tau));
    }
  };
  travel(180, 1030, 257, 5.15, 5.43, sprout);
  for (const f of [delivery, resend]) {
    const v = 1 - f;
    ticket(
      320 + 447 * v,
      445 + 110 * v - 88 * sin(PI * v),
      Math.min(1, 8 * v, 8 * f),
      -0.23 * sin(v * tau),
    );
    burst(320, 445, f ** 8, gold);
  }
  for (const failed of [true, false]) {
    const f = failed ? ramp(5.71, 5.98) : ack;
    group(
      320 + 447 * f,
      445 + 110 * f - 140 * sin(PI * f),
      Math.min(1, 10 * f, 10 * (1 - f)),
      0,
      () => {
        dot(0, 0, 26, ink);
        path(mint, 6, -12, 0, -3, 9, 14, -10);
      },
      failed ? 1 - ramp(5.81, 5.9) : 1,
    );
  }
  burst(584, 373, ramp(5.81, 5.94), orange);
  burst(767, 550, ramp(7, 7.26), mint);
  group(640, 325, ramp(7.04, 7.21), 0, () => {
    dot(0, 0, 36, ink);
    dot(0, 0, 30, mint);
    path(ink, 7, -14, 0, -4, 10, 15, -11);
  });
  c.restore();
}

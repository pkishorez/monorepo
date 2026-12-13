export default function draw(c, { t, p }) {
  const { PI, sin, cos, max, min } = Math,
    tau = 2 * PI;
  const ink = '#102e36',
    dark = '#081f29',
    teal = '#166066',
    sea = '#328889',
    mint = '#80e5b2',
    red = '#ed5335',
    rust = '#a53725',
    gold = '#ffb843',
    cream = '#ffe9b8',
    white = '#fff6d9';
  const E = (a, b, x = p) => {
    const n = max(0, min(1, (x - a) / (b - a)));
    return n * n * (3 - 2 * n);
  };
  const pulse = (a, b, d, e) => E(a, b) - E(d, e);
  function at(x, y, z, r, fn) {
    c.save();
    c.translate(x, y);
    c.rotate(r);
    c.scale(z, z);
    fn();
    c.restore();
  }
  function fade(n, fn) {
    if (n <= 0) return;
    c.save();
    c.globalAlpha *= min(1, n);
    fn();
    c.restore();
  }
  function box(x, y, w, h, f, r = 0) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = f;
    c.fill();
  }
  function dot(x, y, r, f) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fillStyle = f;
    c.fill();
  }
  function path(f, w, ...a) {
    c.beginPath();
    c.moveTo(a[0], a[1]);
    for (let j = 2; j < a.length; j += 2) c.lineTo(a[j], a[j + 1]);
    if (w) {
      c.strokeStyle = f;
      c.lineWidth = w;
      c.stroke();
    } else {
      c.closePath();
      c.fillStyle = f;
      c.fill();
    }
  }
  function type(s, x, y, h, f) {
    c.font = 'bold ' + h + 'px Arial';
    c.fillStyle = f;
    c.fillText(s, x, y);
  }
  function burst(x, y, start, f, size = 1) {
    const k = E(start, start + 0.15);
    if (k <= 0 || k >= 1) return;
    for (let j = 0; j < 12; j++)
      at(x, y, size, (j * tau) / 12, () =>
        path(f, 6 * (1 - k), 45 + 120 * k, 0, 87 + 78 * k, 0),
      );
  }
  function screw(x, y) {
    dot(x, y, 7, dark);
    dot(x, y - 1, 5, gold);
    path(rust, 2, x - 3, y + 2, x + 3, y - 4);
  }
  function coin(x, y, z, r) {
    at(x, y, z, r, () => {
      dot(0, 4, 49, rust);
      dot(0, 0, 49, gold);
      dot(0, 0, 42, cream);
      dot(0, 0, 37, '#eb8c23');
      type('$', 0, 2, 56, white);
    });
  }
  function key(x, y, z, r) {
    at(x, y, z, r, () => {
      for (const d of [5, 0]) {
        const f = d ? rust : gold;
        box(-47, d - 8, 124, 16, f, 5);
        box(46, d, 13, 24, f, 2);
        box(67, d, 11, 18, f, 2);
        dot(-45, d, 36, f);
        dot(-45, d, 23, ink);
      }
      type('7', -45, 1, 32, white);
      path(cream, 3, -7, -4, 73, -4);
    });
  }
  function ticket(x, y, z, r, duplicate = false) {
    at(x, y, z, r, () => {
      box(-133, -73, 266, 153, dark, 14);
      box(-133, -77, 266, 150, duplicate ? '#ffb28b' : cream, 14);
      box(-124, -68, 248, 132, rust, 9);
      box(-121, -65, 242, 126, cream, 7);
      for (let j = 0; j < 8; j++) box(61, -58 + 15 * j, 3, 8, rust);
      for (const d of [-1, 1]) dot(62, d * 76, 12, ink);
      type('EXPRESS', -29, -44, 21, rust);
      type('07', -30, 7, 78, ink);
      path(rust, 3, -104, 45, 42, 45);
      for (let n = 0; n < 7; n++) box(78 + n * 5, -48, (n % 3) + 1, 48, ink);
      fade(E(3.755, 3.775), () => {
        dot(95, 31, 18, rust);
        dot(95, 31, 14, ink);
      });
    });
  }
  function landscape(clock) {
    box(-900, -600, 3100, 1600, '#f9b068');
    dot(545, 216, 144, '#ffdf91');
    for (let j = 0; j < 6; j++) {
      const x = ((j * 461 + clock * 13) % 2766) - 740;
      box(x, 75 + (j % 3) * 60, 204, 15, cream, 9);
      box(x + 78, 53 + (j % 3) * 60, 88, 31, cream, 18);
    }
    for (let j = -5; j <= 10; j++) {
      const x = j * 200;
      path(
        '#c5613d',
        0,
        x - 230,
        430,
        x + 40,
        150 + 64 * cos(j * 5),
        x + 292,
        430,
      );
    }
    for (let j = -9; j < 19; j++) {
      const h = 94 + 66 * cos(j * 17);
      box(j * 119, 400 - h, 119, 300, teal);
      for (let n = 0; n < 4; n++)
        box(j * 119 + n * 25 + 10, 416 - h, 13, 23, sea, 6);
    }
    box(-900, 409, 3100, 500, ink);
  }
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const out =
    E(0.23, 0.73) -
    E(0.99, 1.25) +
    E(1.4, 1.63) -
    E(1.71, 1.96) +
    E(2.13, 2.49) -
    E(2.58, 2.98) +
    E(3.14, 3.42) -
    E(3.86, 4.32) +
    E(4.38, 4.68) -
    E(4.85, 5.08) +
    E(5.17, 5.39) -
    E(5.4, 5.51) +
    E(5.53, 5.73) -
    E(5.82, 6.31);
  const x = 190 + 810 * out;
  const wake = E(2, 2.14),
    buy = E(3, 3.21);
  const fail = pulse(0.82, 0.97, 1.29, 1.43) + pulse(1.63, 1.7, 2, 2.13);
  const right =
    pulse(0.43, 0.85, 0.99, 1.28) * 0.63 +
    pulse(1.44, 1.64, 1.72, 1.96) * 0.4 +
    pulse(2.01, 2.26, 2.57, 2.9) * 0.69 +
    pulse(3.15, 3.5, 3.87, 4.21) * 0.82 +
    pulse(4.43, 4.68, 4.86, 5.09) * 0.61 +
    pulse(5.51, 5.73, 5.89, 6.18) * 0.65;
  const left =
    1 -
    E(0.05, 0.48) +
    0.44 * pulse(1.01, 1.29, 1.41, 1.64) +
    0.54 * pulse(2.64, 3, 3.13, 3.4) +
    0.65 * pulse(4.83, 5.1, 5.18, 5.46) +
    E(6, 6.45);
  const zoom =
    1 +
    0.92 * right +
    left * (1.07 + E(6.17, 6.55) * 1.35) +
    0.37 * pulse(3.86, 4.07, 4.18, 4.37);
  const cx = 640 + 415 * right - 450 * left,
    cy = 357 - 48 * right + 45 * left + 14 * sin(t * 0.73);
  at(640, 360, zoom, 0, () => {
    c.translate(-cx, -cy);
    landscape(t);
    for (let j = -1; j < 5; j++) {
      const a = j * 434;
      box(a, -80, 33, 598, ink);
      path(ink, 29, a, 198, a + 122, 26);
      path(ink, 29, a, 198, a - 122, 26);
      box(a - 11, 164, 55, 14, gold, 4);
    }
    box(-1000, -125, 3400, 174, dark);
    box(-1000, 43, 3400, 9, gold);
    for (let j = -3; j < 14; j++) {
      box(71 + j * 126, 44, 76, 24, ink, 12);
      box(81 + j * 126, 59, 56, 7, cream, 3);
    }
    box(-800, 512, 2900, 225, dark);
    for (let j = -10; j < 28; j++) {
      box(j * 71, 534, 50, 69, teal, 6);
      screw(j * 71 + 25, 572);
    }
    for (let j = 0; j < 2; j++) {
      box(-800, 514 + j * 79, 2900, 16, sea);
      box(-800, 514 + j * 79, 2900, 5, cream);
    }
    for (let j = -2; j < 10; j++)
      path(teal, 18, j * 184, 622, j * 184 + 92, 732, j * 184 + 184, 622);
    at(1000, 0, 1, 0, () => {
      box(-189, 220, 378, 285, dark, 28);
      dot(0, 220, 189, dark);
      dot(0, 220, 176, teal);
      box(-176, 221, 352, 269, teal);
      for (const d of [-1, 1]) {
        box(d * 155 - 14, 252, 28, 243, ink, 8);
        for (let j = 0; j < 4; j++) screw(d * 155, 278 + j * 61);
      }
      const y = 177;
      dot(0, y, 118, dark);
      dot(0, y, 111, gold);
      dot(0, y, 102, cream);
      for (let j = 0; j < 60; j++)
        at(0, y, 1, (tau * j) / 60, () =>
          path(ink, j % 5 ? 2 : 5, 0, -94, 0, j % 5 ? -89 : -80),
        );
      at(0, y, 1, -0.7 + E(0, 2.13) * 1.6, () => path(ink, 10, 0, 4, 0, -55));
      at(0, y, 1, -1.8 + E(0, 2.13) * (tau * 2 + 1.8) + 0.035 * t, () =>
        path(rust, 5, 0, 12, 0, -77),
      );
      dot(0, y, 10, ink);
      fade(1 - wake, () => {
        dot(0, y, 62, ink);
        at(0, y, 1, t * 3.3, () => {
          for (let j = 0; j < 10; j++)
            at(0, 0, 1, (j * tau) / 10, () =>
              box(-5, -49, 10, 24, j < 6 ? red : cream, 4),
            );
        });
      });
      fade(buy, () => {
        dot(0, y, 100, ink);
        box(-55, y - 13, 110, 26, dark, 10);
        box(-47, y - 5, 94, 10, gold, 5);
        for (let j = 0; j < 3; j++) {
          box(-80, y + 33 + j * 10, 160, 5, sea, 2);
        }
        fade(E(5.66, 5.74), () => key(0, y, 0.98, 0));
      });
      box(-145, 294, 290, 60, dark, 12);
      box(-136, 302, 272, 14, sea, 5);
      for (const d of [-1, 1]) {
        dot(d * 144, 150, 24, dark);
        dot(d * 144, 150, 17, wake > 0.5 ? mint : red);
        dot(d * 144 - 5, 145, 5, white);
      }
      burst(0, 177, 2, mint, 1.3);
    });
    const used = E(0.9, 1.06) + E(1.65, 1.78);
    fade(1 - buy, () => {
      box(75, 176, 230, 76, ink, 38);
      for (let j = 0; j < 3; j++) {
        const a = 120 + 70 * j;
        dot(a, 214, 29, dark);
        fade(1 - E(2 - j, 3 - j, used), () => {
          dot(a, 214, 24, gold);
          dot(a - 4, 208, 9, cream);
        });
      }
    });
    const paid = pulse(3.18, 3.32, 3.52, 3.59) + pulse(4.41, 4.51, 4.7, 4.8);
    const keyed = E(5, 5.15);
    const print = E(3.54, 3.74);
    const returned = E(5.77, 5.93);
    const mailed = E(3.77, 3.87);
    const press = pulse(3.68, 3.76, 3.78, 3.87);
    const bend = sin(PI * out);
    at(x, 471, 1, 0, () => {
      box(-132, -15, 264, 35, rust, 11);
      box(-125, -13, 250, 10, gold, 4);
      for (const d of [-1, 1])
        at(d * 81, 16, 1, x / 27, () => {
          dot(0, 0, 27, dark);
          dot(0, 0, 22, cream);
          dot(0, 0, 17, ink);
          for (let j = 0; j < 3; j++)
            at(0, 0, 1, (j * PI) / 3, () => path(sea, 5, 0, -16, 0, 16));
          dot(4, -6, 6, gold);
        });
    });
    const envelope = (a, b, s, angle, color) => {
      at(a, b, s, angle, () => {
        box(-97, -59, 194, 122, dark, 11);
        box(-94, -58, 188, 113, color, 9);
        path('#d29761', 4, -90, 48, 0, -16, 90, 48);
        path(white, 0, -91, -54, 91, -54, 0, 12);
        path('#d29761', 4, -90, -52, 0, 12, 90, -52);
      });
    };
    const packet =
      1 -
      E(3.42, 3.59) +
      pulse(3.78, 3.91, 4.01, 4.16) +
      pulse(4.22, 4.39, 4.71, 4.92) +
      pulse(4.98, 5.12, 5.71, 5.8);
    fade(packet, () => {
      const a = E(3.99, 4.16);
      const flying = pulse(3.86, 3.99, 4.16, 4.22);
      const y = 395 - 24 * bend - 96 * a * flying + 2 * sin(t * 4);
      envelope(
        x,
        y,
        1 - a * flying,
        0.07 * sin(t * 2) * bend + flying * a * 2,
        cream,
      );
      fade(1 - E(3, 3.12), () => {
        const ok = E(2.49, 2.61);
        dot(x, y, 41, ink);
        fade(1 - fail - ok, () => type('?', x, y + 2, 62, cream));
        fade(fail, () => {
          dot(x, y, 38, red);
          path(white, 10, x - 15, y - 15, x + 15, y + 15);
          path(white, 10, x - 15, y + 15, x + 15, y - 15);
        });
        fade(ok, () => {
          dot(x, y, 38, mint);
          path(ink, 10, x - 21, y, x - 6, y + 15, x + 22, y - 16);
        });
      });
      fade(pulse(3, 3.12, 3.31, 3.36) + pulse(4.24, 4.36, 4.5, 4.54), () =>
        coin(x, y, 0.86, 0),
      );
      fade(keyed, () => key(x, y, 1.15, -0.12));
    });
    fade(paid, () => {
      const k = p < 4 ? E(3.29, 3.53) : E(4.47, 4.71);
      coin(
        x + (1000 - x) * k,
        395 - 218 * k - 94 * sin(k * PI),
        1 - 0.69 * k,
        tau * k,
      );
    });
    burst(1000, 177, 3.51, gold);
    burst(1000, 390, 0.87, red);
    burst(1000, 390, 1.66, red);
    burst(1000, 390, 2.54, mint);
    burst(635, 310, 4.075, cream, 1.6);
    fade(print, () => {
      const k = E(4.61, 4.75) - E(4.87, 5.03);
      const tx = 1000 + (x - 1000) * returned - 100 * k;
      const ty =
        290 +
        104 * print -
        91 * mailed * (1 - returned) +
        98 * returned * (1 - returned) -
        30 * k;
      ticket(
        tx,
        ty,
        0.6 + 0.4 * print - 0.55 * mailed * (1 - returned),
        -0.2 * k,
      );
      fade(k, () => {
        ticket(1100, ty + 40, 0.54, 0.25, true);
        type('×2', 1000, 395, 83, red);
      });
    });
    fade(pulse(3.51, 3.62, 3.85, 3.95), () => {
      const y = 282 + 141 * press;
      box(1082, 251, 26, y - 226, ink, 7);
      box(1071, y - 18, 48, 37, red, 8);
      box(1079, y + 16, 32, 10, gold);
      path(ink, 15, 1095, y, 1198, 275 + 155 * press);
      dot(1198, 275 + 155 * press, 22, red);
      screw(1095, y);
      burst(1095, 425, 3.75, cream, 0.66);
    });
    fade(E(5.35, 5.41) - E(5.63, 5.8), () => key(1000, 176, 0.88, 0));
    burst(1000, 178, 5.7, mint);
  });
  const iris = E(6.36, 6.68);
  if (iris > 0) {
    c.save();
    c.beginPath();
    c.arc(
      640 + zoom * (285 - cx),
      360 + zoom * (425 - cy),
      iris * 1220,
      0,
      tau,
    );
    c.clip();
    box(0, 0, 1280, 720, ink);
    at(640, 350, 1.16 - 0.22 * E(6.4, 7), 0, () => {
      box(-547, -292, 1094, 520, gold, 94);
      box(-537, -282, 1074, 500, dark, 86);
      c.save();
      box(-516, -260, 1032, 460, cream, 72);
      c.clip();
      dot(274, -91, 96, gold);
      for (let j = 0; j < 3; j++)
        for (let n = 0; n < 10; n++) {
          const x =
            ((((n * 238 + 3000 - (t % 1000) * (58 + j * 84)) % 2380) + 2380) %
              2380) -
            1190;
          dot(x, 179 + j * 73 + 43 * sin(n * 17), 212, [sea, teal, ink][j]);
        }
      c.restore();
      for (const d of [-1, 1]) box(d * 355 - 10, -270, 20, 482, ink);
      box(-530, 214, 1060, 18, gold, 9);
      at(0, 12 + 135 * (1 - E(6.52, 6.84)), 1, 0, () => {
        box(-150, -147, 300, 378, dark, 52);
        box(-138, -142, 276, 352, rust, 41);
        for (let j = -3; j <= 3; j++) box(j * 36 - 16, -135, 32, 326, red, 15);
        box(-92, -154, 184, 103, cream, 18);
        type('07', 0, -103, 61, ink);
        box(-174, 154, 348, 89, dark, 31);
        box(-166, 145, 332, 73, red, 31);
        for (const d of [-1, 1]) {
          box(165 * d - 18, 99, 36, 208, dark, 9);
          box(165 * d - 31, 81, 62, 47, gold, 16);
          screw(165 * d, 107);
        }
      });
    });
    c.restore();
  }
}

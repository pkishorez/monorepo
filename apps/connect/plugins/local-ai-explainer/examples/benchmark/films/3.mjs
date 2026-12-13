export default function draw(c, { t, p }) {
  const { sin, cos, PI } = Math,
    tau = 2 * PI;
  const ink = '#0b1732',
    white = '#fffbe6',
    amber = '#ffb541',
    aqua = '#59e4e3',
    coral = '#ff684f';
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const S = (l, r, x = p) => {
    const n = clamp((x - l) / (r - l));
    return n * n * (3 - 2 * n);
  };
  const mix = (x, y, h) => x + (y - x) * h;
  const at = (x, y, s, r, draw) => {
    c.save();
    c.translate(x, y);
    c.rotate(r);
    c.scale(s, s);
    draw();
    c.restore();
  };
  const alpha = (n, draw) => {
    if (n <= 0) return;
    c.save();
    c.globalAlpha *= clamp(n);
    draw();
    c.restore();
  };
  const disc = (x, y, r, col) => {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fill();
  };
  const ring = (x, y, r, col, width = 2, start = 0, end = tau) => {
    c.beginPath();
    c.arc(x, y, r, start, end);
    c.strokeStyle = col;
    c.lineWidth = width;
    c.stroke();
  };
  const poly = (pts, col, width = 0) => {
    c.beginPath();
    c.moveTo(...pts[0]);
    for (let k = 1; k < pts.length; k++) c.lineTo(...pts[k]);
    if (width) {
      c.strokeStyle = col;
      c.lineWidth = width;
      c.stroke();
    } else {
      c.fillStyle = col;
      c.closePath();
      c.fill();
    }
  };
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const sky = (a, b, d) => {
    const g = c.createLinearGradient(0, 0, 0, 720);
    g.addColorStop(0, a);
    g.addColorStop(0.67, b);
    g.addColorStop(1, d);
    rect(0, 0, 1280, 720, g);
  };
  const star = (x, y, r, angle) =>
    at(x, y, r, angle, () => {
      disc(0, 0, 0.55, '#ffd76445');
      poly(
        [
          [0, -1],
          [0.13, -0.14],
          [0.83, 0],
          [0.13, 0.14],
          [0, 1],
          [-0.13, 0.14],
          [-0.83, 0],
          [-0.13, -0.14],
        ],
        white,
      );
    });
  const glint = (x, y, r) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, '#ffec85ed');
    g.addColorStop(0.23, '#ffb54a80');
    g.addColorStop(1, '#ffa13400');
    disc(x, y, r, g);
  };
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const enter = S(0.5, 1.02),
    out = S(6.42, 6.87),
    close = S(0.12, 0.56) * (1 - out);
  const landscape = () => {
    const float = t * 1.78;
    sky('#324cbc', '#f78175', '#ffdca0');
    const sunX = 947 - 150 * sin(t * 0.27);
    disc(sunX, 366, 230, '#ffcc7f34');
    disc(sunX, 366, 195, '#ffde903f');
    disc(sunX, 366, 162, '#ffe59e');
    for (let n = 0; n < 40; n++) {
      const x = 1550 - ((n * 617 + t * (24 + (n % 5) * 13)) % 2040),
        y = 70 + ((n * 73) % 393);
      const w = 65 + 26 * (n % 8);
      poly(
        [
          [x, y],
          [x + w * 0.7, y - 5],
          [x + w, y],
          [x + w * 0.42, y + 2],
        ],
        '#fff4d254',
      );
    }
    for (let layer = 0; layer < 3; layer++) {
      const step = 230 + layer * 28,
        shift = t * (34 + layer * 47);
      for (
        let k = Math.floor(shift / step) - 2;
        k < Math.floor(shift / step) + 8;
        k++
      ) {
        const x = k * step - shift,
          y =
            401 + layer * 105 + sin(k * 6.83 + layer) * 80 + cos(k * 3.3) * 45;
        poly(
          [
            [x - step, y + 313],
            [x, y],
            [x + step, y + 310],
            [x + step, 810],
            [x - step, 810],
          ],
          ['#bd6882', '#754d85', '#242f60'][layer],
        );
        poly(
          [
            [x, y],
            [x + step, y + 310],
            [x + step * 0.27, y + 167],
          ],
          ['#ef9382', '#ab658a', '#414272'][layer],
        );
        if (layer === 0)
          poly(
            [
              [x, y],
              [x + 61, y + 83],
              [x + 15, y + 53],
              [x + 2, y + 61],
              [x - 10, y + 37],
              [x - 49, y + 66],
            ],
            '#ffd1a3',
          );
      }
    }
    const wing = sin(float * 1.65 + 0.65),
      lift = -136 + wing * 84;
    const x = -91,
      y = lift * 0.67;
    const zoom =
      1.03 + 0.16 * sin(t * 0.84) + close * 2.8 + 0.8 * (1 - out) * S(6, 6.2);
    const targetX = mix(520 + 220 * sin(0.67 * t - 0.78), 640, close),
      targetY = mix(295 + 46 * sin(float * 0.74), 360, close);
    at(targetX, targetY, zoom, -0.065 + 0.055 * cos(float), () => {
      c.translate(-x, -y);
      poly(
        [
          [3, -1],
          [72, -96 + wing * 53],
          [104, -149 + wing * 96],
          [100, -42],
          [72, -4],
        ],
        '#303665',
      );
      poly(
        [
          [-44, 3],
          [-190, -35],
          [-116, 9],
          [-207, 55],
          [-30, 35],
          [66, 26],
        ],
        ink,
      );
      poly(
        [
          [-100, 12],
          [18, -21],
          [80, -22],
          [123, 4],
          [80, 30],
          [26, 39],
          [-25, 28],
        ],
        ink,
      );
      poly(
        [
          [-31, 22],
          [28, 17],
          [77, 5],
          [112, 7],
          [85, 28],
          [53, 42],
          [6, 37],
        ],
        '#fff0c6',
      );
      disc(82, -5, 28, ink);
      poly(
        [
          [103, -9],
          [141, 0],
          [100, 6],
        ],
        '#ffb64e',
      );
      disc(91, -10, 4.8, white);
      disc(92, -10, 2.8, ink);
      poly(
        [
          [52, 5],
          [6, -37],
          [-38, lift * 0.55],
          [-191, lift * 1.36],
          [-120, lift * 0.57],
          [-78, -15],
          [-32, 8],
        ],
        ink,
      );
      for (let n = 0; n < 5; n++) {
        const tip = -174 - n * 6;
        poly(
          [
            [18 - n * 17, 1],
            [tip, lift * (1.22 - n * 0.121)],
            [-80 - n * 7, lift * (0.5 - n * 0.076)],
            [-19 - n * 10, 3],
          ],
          n % 2 ? '#24366a' : '#254988',
        );
      }
      poly(
        [
          [12, -13],
          [x - 33, y - 24],
          [x - 12, y + 5],
          [-39, 0],
        ],
        aqua,
      );
      glint(x, y, 31 + 7 * cos(t * 6));
      star(x, y, 13 + 5 * sin(t * 5) + 6 * close, t * 0.65);
    });
    for (let n = 0; n < 12; n++) {
      const x = 1720 - ((t * 405 + n * 523) % 2250),
        y = 635 + 70 * sin(n * 123);
      poly(
        [
          [x - 100, y + 73],
          [x, y - 36],
          [x + 146, y + 120],
          [x + 244, 773],
          [x - 160, 773],
        ],
        '#101e47',
      );
    }
  };
  if (p < 0.82 || p > 6.18) landscape();
  if (p < 0.54 || p > 6.58) return;
  const opening = S(0.54, 0.82),
    ending = S(6.18, 6.58);
  c.save();
  if (opening < 1 || ending > 0) {
    const r = 775 * opening * (1 - ending);
    c.beginPath();
    c.arc(640, 360, r, 0, tau);
    c.clip();
  }
  sky('#050c21', '#112e56', '#071028');
  const sprint = S(5.29, 5.78) - S(5.78, 6.13);
  const track = S(1.5, 2.18) - S(2.81, 3.43);
  const race = track + sprint;
  const vx = 640 + race * 205 * sin(t * 1.49),
    vy = 360 + race * 117 * cos(t * 1.34);
  const phase = t * 0.43 + S(1.67, 2.93) * 3 + S(5.28, 6.04) * 2.4;
  for (let n = 0; n < 112; n++) {
    const h = (phase * 0.57 + n * 0.618034) % 1;
    const angle = n * 2.39996 + 0.12 * t;
    const radius = 44 + h * h * 785;
    const X = cos(angle),
      Y = sin(angle);
    const len = (1 + race * 46) * h * h;
    poly(
      [
        [vx + radius * X, vy + radius * Y],
        [vx + (radius + len) * X, vy + (radius + len) * Y],
      ],
      n % 4 ? '#90b3f580' : '#fffac3',
      0.6 + h * 1.6,
    );
  }
  const tube = (1 - S(3, 3.58)) * 0.91 + sprint * 0.95;
  alpha(tube, () => {
    for (let n = 0; n < 16; n++) {
      const h = (n / 16 + phase / 4) % 1;
      const r = 35 + 946 * h * h * h;
      const a = t * 0.36 + h * 1.2;
      alpha(sin(PI * h), () => {
        ring(vx, vy, r, '#75ddff39', 1 + h * 3);
        for (let m = 0; m < 3; m++) {
          const start = a + (tau * m) / 3;
          ring(
            vx,
            vy,
            r,
            m === 1 ? '#ffb54e99' : '#4ef5eea0',
            1 + h * 6,
            start,
            start + 0.58,
          );
          ring(vx, vy, r + 9, '#e5f5ff84', 2, start + 0.15, start + 0.35);
        }
      });
    }
  });
  const packet = (x, y, n, k, a = 0, lost = false) => {
    if (k < 0.001) return;
    at(x, y, k, a, () => {
      const hi = n === 3,
        face = lost ? coral : hi ? amber : aqua;
      const hull = [
        [-60, -31],
        [-46, -45],
        [43, -45],
        [60, -29],
        [60, 29],
        [44, 45],
        [-46, 45],
        [-60, 29],
        [-60, -31],
      ];
      if (hi) glint(0, 0, 104);
      poly(hull, ink);
      poly(hull, face, 4);
      poly(
        [
          [-60, -31],
          [-39, -58],
          [53, -58],
          [43, -45],
          [-46, -45],
        ],
        hi ? '#ffeeb6' : '#b3fcf8',
      );
      poly(
        [
          [43, -45],
          [53, -58],
          [73, -36],
          [73, 17],
          [60, 29],
          [60, -29],
        ],
        hi ? '#ad6429' : '#228d99',
      );
      rect(-46, -32, 92, 61, face);
      for (let q = 0; q < 5; q++)
        rect(-38 + q * 16, 35, 9, 3, q === 2 ? white : face);
      c.font = 'bold 48px Arial';
      c.fillStyle = ink;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(n, 0, 1);
      if (hi) star(42, -39, 12 + 4 * sin(6 * t), t * 1.8);
    });
  };
  const row = (n) => 640 + (n - 3) * 193;
  const route = (n, h) => {
    const x = 140 + 1070 * h;
    return [x, 360 + (n - 1) * 217 * S(0.16, 0.73, h) + sin(h * PI) * -54];
  };
  alpha(S(2.11, 2.42) - S(2.84, 3.13), () => {
    for (let n = 0; n < 3; n++) {
      const lane = Array.from({ length: 38 }, (_, m) => route(n, m / 37));
      poly(lane, n === 0 ? aqua : '#326088', n === 0 ? 7 : 4);
      for (let m = 0; m < 5; m++)
        disc(
          ...route(n, (m / 5 + t * 0.46) % 1),
          4,
          n === 0 ? white : '#608aaf',
        );
    }
    at(468, 315, 1, 0, () => {
      disc(0, 0, 108, '#07162c');
      ring(0, 0, 104, aqua, 4, -t * 2, -t * 2 + 5.19);
      ring(0, 0, 87, white, 3, t * 2, t * 2 + 2.5);
      for (let n = 0; n < 16; n++)
        ring(0, 0, 95, aqua, 6, (n * PI) / 8, (n * PI) / 8 + 0.12);
    });
  });
  const queue = S(2.9, 3.27) - S(3.79, 4.16);
  alpha(queue, () =>
    at(765 * (1 - S(2.9, 3.31)), 0, 1, 0, () => {
      for (let k = 0; k < 5; k++) {
        const h = S(3.02 + k * 0.081, 3.22 + k * 0.081);
        const y = 176 + k * 85;
        rect(744, y, 136, 65, '#203456');
        rect(744, y, 136 * h, 65, coral);
        for (let q = 0; q < 6; q++)
          rect(756 + q * 20, y + 10, 7, 45, '#1a1b375f');
        const pos = mix(1480, 928, S(2.97 + k * 0.063, 3.2 + k * 0.063));
        at(pos, y + 33, 0.65, 0, () => {
          rect(-46, -42, 92, 84, '#515490');
          rect(-37, -32, 74, 64, '#9184cc');
        });
      }
      const pulse = 0.5 + 0.45 * cos(t * 6);
      alpha(S(3.32, 3.52) * pulse, () => {
        rect(702, 160, 8, 431, coral);
        rect(898, 160, 8, 431, coral);
      });
    }),
  );
  const join = S(3.77, 4.08);
  const rotate = S(5.2, 5.44) - S(5.71, 6.03);
  const settle = S(5.74, 6.16);
  const slotY = 365 - 112 * rotate + 22 * sin(t * 1.5) * rotate;
  alpha(join, () => {
    for (let n = 1; n <= 5; n++) {
      const x = row(n);
      const col = n === 3 ? amber : aqua;
      alpha(n === 3 ? 0.6 + 0.3 * sin(t * 5) : 0.4, () => {
        ring(x, slotY, 78, col, 3, n + 0.6 * t, n + 0.6 * t + 4.91);
        ring(x, slotY, 84, col, 4, n - 0.7 * t, n - 0.7 * t + 0.75);
        for (let l = 0; l < 9; l++)
          rect(x - 48 + l * 12, slotY + 110, l % 3 === 0 ? 6 : 3, 17, col);
      });
    }
    if (p < 6.16) {
      alpha(1 - settle, () => {
        ring(640, slotY, 48, amber, 3);
        poly(
          [
            [627, slotY - 10],
            [627, slotY - 18],
            [642, slotY - 23],
            [653, slotY - 14],
            [653, slotY - 7],
            [640, slotY + 5],
          ],
          amber,
          6,
        );
        disc(640, slotY + 19, 3.5, amber);
      });
    }
    const ack = S(4.9, 5.36);
    alpha(S(4.84, 5.04) - S(5.35, 5.56), () => {
      const line = Array.from({ length: 35 }, (_, q) => {
        const h = (q / 34) * ack;
        return [640 - 540 * h, slotY + 116 + 160 * sin(h * PI * 0.64)];
      });
      poly(line, '#ffd584ad', 4);
      const [x, y] = line.at(-1);
      star(x, y, 26, t * 3);
    });
  });
  const group = S(1.08, 1.76);
  const split = S(1.83, 2.22);
  const flight = S(2.18, 2.94);
  const fall = S(3.45, 3.96);
  const vanish = S(3.71, 3.97);
  const final = S(6.05, 6.34);
  for (const n of [1, 5, 2, 4, 3]) {
    const h = n - 3;
    const bright = n === 3;
    const startX = 640 + h * (145 + 74 * group);
    const startY = 360 + sin(t * 2 + h) * 54 * (1 - group);
    const size = bright ? 1 : 1 - split;
    const end =
      n === 1 || n === 2
        ? S(3.7 + n * 0.065, 3.95 + n * 0.065)
        : n === 4
          ? S(3.89, 4.28)
          : S(4.28, 4.69);
    if (!bright) {
      alpha(1 - split, () =>
        packet(
          startX,
          startY,
          n,
          size * group,
          -0.09 * sin(t + h) * (1 - group),
        ),
      );
      const x = mix(n <= 2 ? row(n) : 1520, row(n), end);
      const y = slotY + (n <= 2 ? -500 * (1 - end) : 137 * sin(PI * end));
      if (end > 0)
        packet(
          mix(x, 640, final),
          mix(y, 360, final),
          n,
          0.91 * (1 - final),
          -0.37 * sin(PI * end),
        );
    }
  }
  alpha(S(0.74, 1.08) - S(1.39, 1.74), () => {
    for (let n = 0; n < 55; n++) {
      const h = (n / 55 + t * 0.31) % 1;
      const x = h * 1480 - 100,
        y = 360 + sin(h * 8 - t * 2) * 67 * (1 - group);
      const z = 9 + 6 * sin(h * PI);
      rect(x - z * 0.5, y - z * 0.5, z, z, n % 5 === 0 ? amber : aqua);
    }
  });
  const scatter = S(0.85, 1.41);
  const z = mix(1.03, 1.65, split) - 0.26 * S(2.88, 3.31);
  const X =
    mix(640, 235, split) + 895 * flight - 563 * S(2.88, 3.31) - 121 * fall;
  const Y =
    mix(360 + sin(t * 2) * 54 * (1 - group), 360, split) -
    204 * flight +
    194 * S(2.88, 3.31) +
    592 * fall * fall;
  const bank =
    0.24 * sin(flight * tau) * split - 0.09 * sin(t) * (1 - group) - fall * 2.2;
  alpha(1 - vanish, () => {
    if (split > 0)
      for (let n = -1; n <= 1; n++) {
        const length = (140 + 75 * sin(t * 3 + n)) * split;
        poly(
          [
            [X - length, Y + 25 * n + 14 * sin(t + n)],
            [X - 44, Y + 25 * n],
          ],
          n ? '#ffb040a0' : white,
          3,
        );
      }
    packet(X, Y, 3, z * scatter, bank, p > 3.44);
    if (p < 1.42) {
      glint(X, Y, 110 * (1 - scatter));
      star(X, Y, 65 * (1 - scatter), t * 1.2);
    }
  });
  const rebirth = S(5.25, 5.52);
  if (p > 5.25) {
    const arc = S(5.44, 6.05);
    const x = mix(105, 640, arc) + 143 * sin(arc * PI);
    const y = mix(510, slotY, arc) + 137 * sin(arc * PI);
    for (let n = 0; n < 16; n++) {
      const h = clamp(arc - n * 0.018);
      alpha((1 - n / 16) * rebirth * (1 - settle), () =>
        disc(
          mix(105, 640, h) + 143 * sin(h * PI),
          mix(510, slotY, h) + 137 * sin(h * PI),
          17 - n * 0.8,
          amber,
        ),
      );
    }
    packet(
      x,
      y,
      3,
      rebirth * (0.91 + 0.51 * sin(arc * PI)) * (1 - final),
      -0.48 * sin(arc * PI),
    );
    alpha(S(6, 6.08) - S(6.17, 6.42), () => {
      const r = S(6, 6.41);
      ring(640, 360, 35 + r * 679, white, 8 * (1 - r) + 1);
      glint(640, 360, 175 + 243 * r);
      star(640, 360, 53 + 67 * r, t);
    });
  }
  alpha(1 - enter, () => {
    glint(640, 360, 200);
    star(640, 360, 65, t);
  });
  c.restore();
}

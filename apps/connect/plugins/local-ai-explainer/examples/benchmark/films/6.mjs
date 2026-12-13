export default function draw(c, { t, p }) {
  const { sin, cos, PI, abs, min, max } = Math;
  const tau = 2 * PI;
  const ink = '#172e39',
    snow = '#fff5d8',
    red = '#d94c3d',
    mint = '#107f69',
    gold = '#ffc24e',
    shadow = '#1a3b423a';
  const clamp = (x) => max(0, min(1, x)),
    smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const ramp = (l, r) => smooth((p - l) / (r - l));
  const mix = (x, y, u) => x + (y - x) * u;
  function pose(x, y, z, fn, theta = 0) {
    if (z <= 0.001) return;
    c.save();
    c.translate(x, y);
    c.scale(z, z);
    c.rotate(theta);
    fn();
    c.restore();
  }
  function paint(color, size) {
    if (size) {
      c.strokeStyle = color;
      c.lineWidth = size;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
  }
  function shape(color, pts, size) {
    c.beginPath();
    for (const [x, y] of pts) c.lineTo(x, y);
    if (!size) c.closePath();
    paint(color, size);
  }
  function ellipse(x, y, rx, ry, color, size) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, tau);
    paint(color, size);
  }
  function box(x, y, w, h, r, color) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    paint(color);
  }
  function burst(x, y, k, color) {
    if (k <= 0 || k >= 1) return;
    for (let h = 0; h < 11; h++)
      pose(
        x,
        y,
        1,
        () => {
          const d = 80 + 115 * (1 - (1 - k) ** 3);
          shape(
            color,
            [
              [d, 0],
              [d + 30 * (1 - k), 0],
            ],
            5 * (1 - k),
          );
        },
        (h * tau) / 11,
      );
  }
  const keys = [
    [0, -238, 104, 3.1],
    [0.14, -145, 72, 1.98],
    [0.25, 0, -28, 1.57],
    [0.48, -34, -65, 2.34],
    [0.71, 65, -40, 2.15],
    [0.94, 0, -30, 1.61],
    [1.28, 0, -27, 1.87],
    [1.53, 0, -25, 1.72],
    [1.8, -25, -56, 2.21],
    [2.02, -15, -57, 2.08],
    [2.3, 25, -58, 1.93],
    [2.61, 0, -50, 1.74],
    [2.98, 112, -11, 1.37],
    [3.36, 467, -222, 1.51],
    [3.52, 520, -216, 1.79],
    [3.66, 196, 44, 1.11],
    [3.91, 501, 193, 1.61],
    [4.04, 535, 181, 1.53],
    [4.33, 751, -9, 0.96],
    [4.64, 508, -9, 0.93],
    [4.9, 180, -30, 1.25],
    [5.12, 529, -5, 0.95],
    [5.43, 984, -8, 1.44],
    [5.66, 1052, -35, 1.7],
    [5.98, 700, -16, 0.93],
    [6.24, 1051, -88, 2.18],
    [6.45, 1057, -90, 2.31],
    [6.68, 1058, -42, 1.65],
    [6.92, 528, -17, 0.92],
    [7.05, 525, -8, 0.91],
  ];
  const a = max(
      0,
      keys.findLastIndex((k) => p >= k[0]),
    ),
    b = min(keys.length - 1, a + 1);
  const get = (n) =>
    mix(
      keys[a][n],
      keys[b][n],
      smooth((p - keys[a][0]) / (keys[b][0] - keys[a][0] || 1)),
    );
  const cx = get(1),
    cy = get(2),
    zoom = get(3) * (1 + 0.014 * sin(t * 1.2));
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const ground = c.createLinearGradient(0, 0, 1280, 720);
  ground.addColorStop(0, '#bcd8b3');
  ground.addColorStop(0.65, '#a1c8a8');
  ground.addColorStop(1, '#78b6a5');
  box(0, 0, 1280, 720, 0, ground);
  c.save();
  c.translate(640, 360);
  c.scale(zoom, zoom);
  c.translate(-cx, -cy);
  function trail(x, y, X, Y, width, col) {
    shape(
      col,
      [
        [x, y],
        [X, Y],
      ],
      width,
    );
  }
  for (let k = -13; k <= 14; k++) {
    trail(-540, k * 120 - 460, 1680, k * 120 + 650, 1, '#325d5221');
    trail(-540, k * 120 + 650, 1680, k * 120 - 460, 1, '#325d5221');
  }
  const river = (y) => 335 + 118 * sin(y * 0.008 + 0.5);
  const water = Array.from({ length: 131 }, (_, i) => [
    river(i * 10 - 650),
    i * 10 - 650,
  ]);
  shape('#769f8a', water, 119);
  shape('#f4deb2', water, 111);
  shape('#50afbb', water, 97);
  shape('#499fac', water, 64);
  for (let k = 0; k < 46; k++) {
    const y = ((k * 103 + t * 37) % 1100) - 550,
      x = river(y) + sin(k * 7) * 26;
    trail(x - 5, y, x + 6, y, 2, '#d6ffed96');
  }
  function pine(x, y, z) {
    if (abs(x - cx) > 720 / zoom + 26 || abs(y - cy) > 396 / zoom + 65) return;
    pose(
      x,
      y,
      z,
      () => {
        ellipse(9, 2, 19, 6, shadow);
        box(-3, -24, 6, 24, 2, '#805341');
        for (let k = 0; k < 2; k++) {
          const h = -k * 17;
          shape(k ? '#478e66' : '#2d7157', [
            [-19, h - 11],
            [0, h - 50],
            [19, h - 11],
            [0, h - 4],
          ]);
          shape('#205d51', [
            [0, h - 50],
            [19, h - 11],
            [0, h - 4],
          ]);
        }
      },
      sin(t * 2 + y) * 0.036,
    );
  }
  for (let j = 0; j < 110; j++) {
    const x = ((j * 313) % 1830) - 376,
      y = ((j * 157) % 931) - 453;
    if (abs(x - river(y)) < 87) continue;
    if (
      abs(y) > 332 ||
      x < -178 ||
      x > 1253 ||
      (x > 390 && x < 795 && abs(y) < 93)
    )
      pine(x, y, 0.6 + (0.54 * (j % 5)) / 5);
    else if (abs(y) > 90) ellipse(x, y, 6, 2, '#578c6940');
  }
  const green = ramp(3, 3.33),
    scarlet = ramp(3.48, 3.88),
    bridge = ramp(4, 4.38);
  const point = (q, s) => [530 * q, s * 220 * (0.5 - 0.5 * cos(q * PI))];
  function rails(s, reach) {
    if (reach < 0.001) return;
    const path = Array.from({ length: Math.ceil(70 * reach) + 1 }, (_, k) =>
      point(min(k / 70, reach), s),
    );
    shape(
      '#152f393d',
      path.map(([x, y]) => [x + 2, y + 8]),
      51,
    );
    shape('#6c6453', path, 48);
    shape('#dec69a', path, 40);
    for (let n = 0; n < reach * 32; n++) {
      const q = n / 32,
        [x, y] = point(q, s);
      pose(
        x,
        y,
        1,
        () => box(-4, -20, 8, 40, 2, '#967558'),
        Math.atan(s * 0.652 * sin(q * PI)),
      );
    }
    for (const dy of [-11, 11]) {
      const lane = path.map(([x, y]) => [x, y + dy]);
      shape(ink, lane, 6);
      shape('#e0e4cd', lane, 2);
    }
    shape(s < 0 ? mint : red, path, 4);
  }
  trail(-850, 425, 0, 0, 49, '#6c6453');
  for (let n = 0; n < 47; n++)
    pose(-n * 15, n * 7.5, 1, () => box(-4, -20, 8, 40, 1, '#bd9568'), -0.464);
  for (const y of [-12, 12]) trail(-850, 425 + y, 0, y, 6, ink);
  rails(-1, green + bridge);
  rails(1, scarlet + bridge);
  function plot(x, y, z) {
    pose(x, y, z, () => {
      ellipse(12, 22, 161, 73, shadow);
      for (const [dy, col] of [
        [15, ink],
        [10, '#a97a50'],
        [0, snow],
        [-3, '#e7d5a7'],
      ]) {
        const r = dy === -3 ? 147 : 160;
        shape(col, [
          [0, dy - r * 0.47],
          [r, dy],
          [0, dy + r * 0.47],
          [-r, dy],
        ]);
      }
      trail(-118, 5, -17, 53, 7, snow);
      trail(-20, 54, 118, -10, 7, snow);
      for (let l = 0; l < 4; l++)
        ellipse(49 + l * 15, 27 - l * 7, 9, 6, l % 2 ? mint : '#70a958');
    });
  }
  function bakery(x, y, z, fixed) {
    pose(x, y, z, () => {
      shape('#d7a564', [
        [-63, -24],
        [-63, -98],
        [0, -65],
        [0, 7],
      ]);
      shape('#fff1c8', [
        [0, 7],
        [0, -65],
        [72, -101],
        [72, -28],
      ]);
      for (let h = 0; h < 3; h++)
        pose(9 + h * 21, -34 - h * 10.5, 1, () => {
          c.transform(1, -0.5, 0, 1, 0, 0);
          box(0, 0, 14, 26, 2, ink);
          box(2, 2, 10, 17, 1, '#ffcd6a');
          box(6, 2, 2, 18, 0, '#9f6948');
        });
      pose(-51, -65, 1, () => {
        c.transform(1, 0.5, 0, 1, 0, 0);
        box(0, 0, 35, 43, 4, '#754237');
        box(5, 4, 25, 23, 2, '#a7dbcc');
        ellipse(28, 33, 2, 2, gold);
      });
      shape('#a6382e', [
        [-76, -98],
        [-35, -141],
        [10, -61],
      ]);
      shape('#ee6540', [
        [-35, -141],
        [39, -177],
        [84, -98],
        [10, -61],
      ]);
      for (let n = 0; n < 8; n++) {
        const xx = 10 + n * 9,
          yy = -61 - n * 4.5;
        const offset = n === 4 ? -23 * (1 - fixed) : 0;
        pose(xx, yy + offset, 1, () => {
          shape(
            n === 4 && fixed < 0.5 ? '#93664c' : n % 2 ? '#c43e31' : '#f47742',
            [
              [0, 0],
              [-45, -80],
              [-36, -84],
              [9, -4],
            ],
          );
          shape(n % 2 ? snow : red, [
            [0, 0],
            [9, -4],
            [20, 11],
            [11, 15],
          ]);
          ellipse(15, 13, 5, 6, n % 2 ? snow : red);
        });
      }
      pose(
        -32,
        -94,
        0.83,
        () => {
          ellipse(0, 0, 30, 18, ink);
          ellipse(0, 0, 24, 12, gold);
          for (const n of [-11, 0, 11]) trail(n - 4, 5, n + 3, -5, 3, snow);
        },
        0.42,
      );
      box(28, -194, 18, 37, 2, '#974433');
      box(24, -198, 26, 9, 2, '#dd613e');
      for (let n = 0; n < 5; n++) {
        const f = (n / 5 + t * 0.47) % 1;
        c.save();
        c.globalAlpha *= 0.75 * (1 - f);
        ellipse(
          37 + f * 38 + sin(t * 3 + f * 6) * 6,
          -198 - f * 74,
          5 + f * 12,
          6 + f * 10,
          snow,
        );
        c.restore();
      }
    });
  }
  function glass(x, y, z, bloom) {
    pose(x, y, z, () => {
      shape('#286f69', [
        [-55, -20],
        [-55, -77],
        [0, -50],
        [57, -78],
        [57, -22],
        [0, 8],
      ]);
      shape('#98e4c7', [
        [-55, -77],
        [-27, -128],
        [29, -154],
        [57, -78],
        [0, -50],
      ]);
      shape('#4eafaa', [
        [-27, -128],
        [29, -154],
        [57, -78],
        [0, -50],
      ]);
      for (let n = 0; n < 4; n++) {
        const X = 14 * n,
          Y = -7 * n;
        shape(
          '#d4fcde',
          [
            [X, Y],
            [X, Y - 50],
            [X - 27, Y - 128],
            [X - 55, Y - 77],
          ],
          3,
        );
      }
      for (let k = 0; k < 6; k++)
        pose(
          -41 + k * 16,
          -20 - abs(k - 2) * 5,
          smooth(bloom * 1.6 - k * 0.09),
          () => {
            trail(0, 0, 0, -48, 3, '#093d39');
            ellipse(-5, -17, 8, 4, '#a0d64f');
            ellipse(5, -26, 7, 4, '#daec6d');
            ellipse(0, -40, 7, 7, k % 2 ? gold : '#ff9981');
            ellipse(0, -40, 3, 3, red);
          },
          sin(t * 3 + k) * 0.11,
        );
      shape(
        snow,
        [
          [-55, -21],
          [-55, -77],
          [-27, -128],
          [0, -50],
          [0, 6],
          [57, -22],
          [57, -78],
          [29, -154],
          [-27, -128],
        ],
        4,
      );
      shape(
        snow,
        [
          [-55, -77],
          [0, -50],
          [57, -78],
        ],
        4,
      );
    });
  }
  function train(x, y, color, z, angle) {
    pose(
      x,
      y,
      z,
      () => {
        ellipse(0, 17, 48, 11, shadow);
        for (const h of [-21, 18]) {
          ellipse(h, 11, 13, 13, ink);
          ellipse(h, 11, 8, 8, gold);
          pose(h, 11, 1, () => trail(-6, 0, 6, 0, 3, ink), t * 9);
        }
        box(-40, -21, 80, 29, 6, color);
        box(-38, -47, 34, 34, 4, color);
        box(-34, -43, 25, 20, 3, '#c5f3df');
        box(-44, -52, 46, 8, 3, ink);
        box(16, -35, 15, 17, 2, ink);
        box(12, -40, 23, 8, 2, ink);
        box(-43, 1, 87, 6, 2, gold);
        ellipse(38, -11, 6, 7, snow);
        for (let h = 0; h < 4; h++) {
          const f = (h / 4 + t * 0.9) % 1;
          c.save();
          c.globalAlpha *= 1 - f;
          ellipse(22 - f * 49, -42 - f * 39, 4 + f * 7, 4 + f * 7, snow);
          c.restore();
        }
      },
      angle,
    );
  }
  const flash = ramp(1, 1.16) - ramp(1.16, 1.23);
  plot(0, 0, 1);
  bakery(-28, 3, 0.82, 0);
  for (let k = 0; k < 4; k++)
    pose(
      42 + k * 14,
      -16 - k * 7,
      1,
      () => {
        box(-6, -8, 10, 29, 3, '#98694d');
        ellipse(0, -10, 5, 3, mint);
      },
      0.8,
    );
  const photo = ramp(0.84, 1.07) - ramp(1.31, 1.51);
  if (photo > 0)
    pose(0, -49, 1.28 - photo * 0.28, () => {
      c.globalAlpha = photo;
      for (const h of [-1, 1])
        for (const v of [-1, 1])
          shape(
            snow,
            [
              [h * 114, v * 119],
              [h * 159, v * 119],
              [h * 159, v * 74],
            ],
            6,
          );
    });
  burst(0, -42, ramp(1.14, 1.48), snow);
  const grow = ramp(3.18, 3.47),
    fix = ramp(3.74, 4.04),
    merged = ramp(5.23, 5.54);
  plot(530, -220, grow);
  glass(530, -220, grow * 0.88, ramp(3.29, 3.52));
  plot(530, 220, fix);
  bakery(530, 226, fix * 0.82, ramp(3.85, 4.15));
  plot(1060, 0, merged);
  const conflict = ramp(6, 6.21) - ramp(6.47, 6.66);
  bakery(1015, 12, merged * 0.8, 1);
  glass(1115, -10, merged * 0.75, 1);
  if (conflict > 0)
    pose(1056, -113, conflict, () => {
      ellipse(0, 0, 43, 43, ink);
      ellipse(0, 0, 38, 38, gold);
      c.font = 'bold 52px Arial';
      c.textAlign = 'center';
      c.fillStyle = ink;
      c.fillText('?', 0, 18);
      for (const h of [-1, 1]) {
        const x = h * (84 + sin(t * 4) * 7);
        box(x - 29, -22, 58, 44, 6, h < 0 ? red : mint);
        for (let k = -1; k < 2; k++)
          trail(x - 15, k * 9, x + 15, k * 9, 4, snow);
      }
    });
  for (const h of [-1, 1]) {
    const q = h < 0 ? green : scarlet;
    const join = h < 0 ? ramp(5, 5.34) : ramp(5.06, 5.4);
    const color = h < 0 ? mint : red;
    const [X, Y] = point(q + join, h);
    const waiting = 1 - ramp(2.92, 3.04);
    const enter = ramp(-0.08, 0.28);
    const x = X - waiting * (132 + (1 - enter) * 225 + h * 43);
    train(
      x,
      Y + waiting * (-x * 0.5) + (1 - waiting) * 44,
      color,
      0.87 * (1 - ramp(5.3, 5.51)),
      waiting * -0.38 + (1 - waiting) * 0.33 * h * sin(q * PI),
    );
    for (let k = 0; k < 2; k++) {
      const m = k === 0 ? ramp(4.38, 4.85) : ramp(5.56, 5.97);
      if (m > 0 && m < 1) {
        const [x0, y0] = point(1 + k - m, h);
        ellipse(x0, y0, 18, 18, snow);
        ellipse(x0, y0, 11, 11, color);
      }
    }
    const railQ = h < 0 ? q : q + join;
    const [x1, y1] = point(railQ, h);
    const raise = h < 0 ? ramp(2, 2.21) : ramp(1.36, 1.62);
    const signX = x1 - h * 91,
      signY = y1 + (h < 0 ? -35 : 3);
    pose(
      signX,
      signY,
      raise * (1 + 0.07 * sin(PI * raise)),
      () => {
        trail(0, 0, 0, -96, 6, ink);
        ellipse(0, 0, 9, 6, ink);
        const y = -107 + sin(t * 2.4) * 2;
        box(-49, y - 19, 98, 38, 7, ink);
        box(-47, y - 19, 94, 34, 6, color);
        c.font = 'bold 19px monospace';
        c.textAlign = 'center';
        c.fillStyle = snow;
        c.fillText(h === 1 ? 'main' : 'garden', 0, y + 5);
      },
      sin(railQ * 2 * PI) * 0.12,
    );
  }
  burst(530, -267, ramp(3.31, 3.6), gold);
  burst(530, 161, ramp(3.88, 4.23), snow);
  burst(1060, -59, ramp(5.4, 5.79), gold);
  burst(1060, -60, ramp(6.56, 6.91), snow);
  c.restore();
  if (flash > 0)
    box(0, 0, 1280, 720, 0, 'rgba(255,253,226,' + flash * 0.89 + ')');
}

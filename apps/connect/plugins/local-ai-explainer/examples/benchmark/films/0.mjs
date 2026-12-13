export default function draw(c, { t }) {
  const { sin, cos, PI, floor, max, min } = Math;
  const tau = 2 * PI;
  const clamp = (x) => min(1, max(0, x));
  const mix = (a, b, x) => a + (b - a) * x;
  const step = (a, b) => {
    const v = clamp((t - a) / (b - a));
    return v * v * v * (10 + v * (6 * v - 15));
  };
  const window = (a, b, d, e) => step(a, b) * (1 - step(d, e));
  const ink = '#0a1128',
    ice = '#8ff6ec',
    coral = '#f87353',
    silk = '#fff2d6';
  const group = (x, y, s, r, fn) => {
    c.save();
    c.translate(x, y);
    c.rotate(r);
    c.scale(s, s);
    fn();
    c.restore();
  };
  const fade = (a, fn) => {
    if (a <= 0) return;
    c.save();
    c.globalAlpha *= a;
    fn();
    c.restore();
  };
  const grad = (y, Y, ...colors) => {
    const g = c.createLinearGradient(0, y, 0, Y);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  };
  const box = (x, y, w, h, r, col) => {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    if (col) {
      c.fillStyle = col;
      c.fill();
    }
  };
  const dot = (x, y, r, col) => {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fill();
  };
  const ring = (x, y, r, col, width, end = tau, start = -PI / 2) => {
    c.beginPath();
    c.arc(x, y, r, start, start + end);
    c.strokeStyle = col;
    c.lineWidth = width;
    c.lineCap = 'round';
    c.stroke();
  };
  const line = (x, y, X, Y, col, width) => {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.strokeStyle = col;
    c.lineWidth = width;
    c.lineCap = 'round';
    c.stroke();
  };
  const poly = (color, ...points) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let n = 2; n < points.length; n += 2)
      c.lineTo(points[n], points[n + 1]);
    c.closePath();
    c.fill();
  };
  const type = (label, x, y, size, col, align = 'left') => {
    c.font = 'bold ' + size + 'px Arial, sans-serif';
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillStyle = col;
    c.fillText(label, x, y);
  };
  const glow = (x, y, r, col) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, col.slice(0, 7) + '00');
    box(x - r, y - r, 2 * r, 2 * r, 0, g);
  };
  const sparkle = (x, y, r, col) => {
    poly(
      col,
      x - r,
      y,
      x - r * 0.18,
      y - r * 0.18,
      x,
      y - r * 1.55,
      x + r * 0.18,
      y - r * 0.18,
      x + r,
      y,
      x + r * 0.18,
      y + r * 0.18,
      x,
      y + r * 1.55,
      x - r * 0.18,
      y + r * 0.18,
    );
  };
  const bird = (x, y, s, r, phase) => {
    const wing = sin(phase) * 50;
    group(x, y, s, r, () => {
      poly('#d96a5a', -12, 5, -59, -wing - 18, 21, 0);
      poly('#ffab73', -33, 1, -78, -13, -17, 21, 50, 1);
      poly('#fff9de', -33, 1, 47, -13, 62, 0, 13, 4, -17, 21);
      poly('#ffc982', 45, -12, 49, -1, 64, 0);
      poly('#ffe2ab', -34, 2, 16, 3, -11, 13, -78, 20);
      poly('#fdf4d1', -28, 4, -43, -wing - 30, 13, 3);
      poly('#ff956b', -28, 4, -43, -wing - 30, -13, 7);
      dot(43, -6, 1.9, ink);
    });
  };
  const dawn = step(27.9, 30.4);
  const night = grad(0, 610, '#101534', '#223970', '#925680', '#fc9167');
  const day = grad(0, 620, '#3077a1', '#73caca', '#ffeec5', '#f5a279');
  const sky = () => {
    box(-60, -80, 1400, 900, 0, night);
    fade(dawn, () => box(-60, -80, 1400, 900, 0, day));
    for (let n = 0; n < 82; n++) {
      const x = ((n * 553 - t * 4 + 3000) % 1440) - 70;
      const y = 18 + ((n * 107) % 384);
      fade((1 - dawn) * (0.59 + 0.31 * sin(n + 2.7 * t)), () =>
        n % 9 ? dot(x, y, 1.15 + (n % 3) * 0.35, silk) : sparkle(x, y, 5, silk),
      );
    }
    for (let n = 0; n < 7; n++) {
      const x = ((2600 + 313 * n - 27 * t) % 1800) - 300,
        y = 92 + ((n * 156) % 275);
      box(x, y, 170 + n * 11, 6, 3, '#ffe3b52b');
      box(x + 68, y - 9, 98, 12, 6, '#ffe3b522');
    }
  };
  const hills = (time, close) => {
    const mountain = (speed, h, base, col, detail) => {
      const q = speed * time;
      const vertices = [];
      for (let k = floor(q / 127) - 2; k < floor(q / 127) + 14; k++) {
        const x = k * 127 - q;
        const y = base - h * (0.5 + 0.2 * sin(k * 2.71) + 0.29 * cos(k * 1.91));
        vertices.push([x, y]);
      }
      poly(col, -400, 850, ...vertices.flat(), 1700, 850);
      if (detail)
        for (let n = 1; n < vertices.length - 1; n++) {
          const [x, y] = vertices[n],
            [X, Y] = vertices[n + 1],
            [l, m] = vertices[n - 1];
          if (y < m && y < Y) {
            poly(
              '#fff0c538',
              x,
              y,
              X,
              Y,
              x + 35,
              y + 90,
              x + 14,
              y + 38,
              x - 35,
              y + 75,
            );
            poly(
              '#fff0ce99',
              x,
              y,
              mix(x, X, 0.31),
              mix(y, Y, 0.31),
              x + 10,
              y + 17,
              x + 1,
              y + 10,
              mix(x, l, 0.22),
              mix(y, m, 0.22),
            );
          }
        }
    };
    mountain(33, 150 + close * 230, 535, '#725680', true);
    mountain(71, 125 + close * 155, 574, '#393863', false);
    box(
      -10,
      527,
      1300,
      215,
      0,
      grad(527, 720, '#dd7775', '#424976', '#192743'),
    );
    for (let l = 0; l < 38; l++) {
      const y = 531 + ((l * 127) % 161);
      box(
        ((l * 453 + 14000 - time * (83 + l * 3)) % 1470) - 140,
        y,
        12 + ((l * 53) % 104),
        2 + (l % 2),
        2,
        '#ffc18670',
      );
    }
    for (let l = 0; l < 10; l++) {
      const x = ((l * 329 + 19000 - time * 346) % 1630) - 300;
      const H = 60 + 26 * cos(l * 3) + close * 180;
      for (let n = 0; n < 3; n++) {
        const y = 689 - H * (1 - n * 0.17);
        poly(
          '#101936',
          x,
          y,
          x - 17 - H * 0.13,
          y + H * 0.53,
          x + 17 + H * 0.13,
          y + H * 0.53,
        );
      }
      box(x - 5, 689 - H * 0.4, 10, H, 0, '#101936');
    }
    box(0, 680, 1280, 42, 0, ink);
  };
  const moon = (x, y, r, play) => {
    glow(x, y, r * 2.8, '#ffd68b72');
    dot(x, y, r, silk);
    fade(1 - play, () => {
      dot(x - r * 0.48, y + r * 0.21, r * 0.13, '#f5d9ac');
      dot(x - r * 0.37, y + r * 0.45, r * 0.07, '#f5d9ac');
      dot(x + r * 0.18, y - r * 0.47, r * 0.09, '#f5d9ac');
    });
    fade(play, () =>
      group(x, y, r * play, -0.65 * (1 - play), () =>
        poly(ink, -0.23, -0.41, 0.42, 0, -0.23, 0.41),
      ),
    );
  };
  const home = window(7.05, 8.45, 10.3, 11.68);
  const hand = window(10.3, 11.72, 32.95, 34.95);
  const pocket = window(11.6, 12.8, 15.1, 16.85);
  const final = step(33.1, 35.12);
  const travel = t < 1 ? 0 : t < 3 ? (t - 1) ** 2 / 4 : t - 2;
  sky();
  const moonX = 640 + 172 * window(0, 1.5, 4.66, 7.2) + 211 * final;
  const moonY = 330 - 117 * window(0, 1.55, 4.2, 7.25) - 144 * final;
  moon(moonX, moonY, 65 + 64 * window(4.16, 6.98, 7.2, 8.5), step(6.83, 7.95));
  hills(travel, window(15, 19.6, 27.8, 30.4));
  if (t < 5.38) {
    const zoom = step(2.66, 5.34);
    const scale = 1.05 - 0.61 * step(0.81, 2.73) + 4 * zoom;
    const pan = step(1, 3.58);
    group(
      640 - 528 * pan * scale,
      365 + 79 * window(1.1, 2.6, 2.6, 4.45),
      scale,
      0,
      () => {
        box(-2500, -420, 5000, 846, 70, '#172443');
        box(
          -2500,
          -397,
          5000,
          756,
          40,
          grad(-390, 320, '#ffb667', '#fe6646', '#cb3c41'),
        );
        box(-2500, -230, 5000, 374, 36, '#1e2743');
        box(-2500, 177, 5000, 18, 4, silk);
        box(-2500, 219, 5000, 9, 1, '#ffc870');
        for (let side of [-1, 1]) {
          for (let n = 0; n < 4; n++) {
            const x = side * (528 + 555 * n);
            box(x - 243, -212, 486, 344, 46, '#0c1732');
            box(
              x - 229,
              -199,
              458,
              318,
              37,
              grad(-185, 128, '#ffd898', '#ed7354'),
            );
            for (let k = -1; k < 2; k++)
              box(x + 100 * k - 36, 13, 82, 109, 24, '#923d46');
            dot(x, 382, 76, ink);
            dot(x, 382, 39, '#455171');
            dot(x, 382, 15, '#c8cbda');
          }
        }
        box(-251, -322, 502, 649, 15, ink);
        box(-234, -308, 468, 627, 12, grad(-307, 290, '#ffe1a7', '#bf6374'));
        for (let y = 216; y < 310; y += 24) box(-230, y, 460, 11, 4, ink);
        for (let side of [-1, 1]) {
          const x = side * (119 + 166 * (1 - step(0.06, 0.99)));
          box(x - 116, -314, 232, 637, 12, '#e95442');
          box(x - 96, -218, 192, 343, 30, ink);
          box(
            x - 83,
            -202,
            166,
            310,
            24,
            grad(-202, 102, '#fff2cb', '#ef9060'),
          );
          box(x - 77, 177, 154, 12, 3, silk);
        }
        for (let n = 0; n < 2; n++)
          dot(-19 + n * 38, -350, 10, t < 1 ? coral : ice);
        const x = 528;
        c.save();
        box(x - 229, -199, 458, 318, 37);
        c.clip();
        const shift = step(3.6, 5.34);
        c.translate(x, -40 * (1 - shift));
        c.scale(1 / scale, 1 / scale);
        c.translate(-640, -365);
        sky();
        moon(moonX, moonY, 65 + 64 * window(4.16, 6.98, 7.2, 8.5), 0);
        hills(travel, 0);
        c.restore();
      },
    );
    const speed = step(1, 2.5);
    fade((1 - zoom) * speed, () => {
      for (let n = 0; n < 4; n++) {
        const x = ((n * 710 + 13747 - 1120 * travel) % 2840) - 760;
        box(x, 0, 19, 720, 0, ink);
        box(x - 39, 32, 97, 10, 3, ink);
      }
      box(0, 644, 1280, 22, 0, ink);
      for (let n = 0; n < 10; n++)
        box(
          ((22000 + n * 146 - 1220 * travel) % 1460) - 99,
          662,
          42,
          58,
          0,
          '#19213e',
        );
    });
  }
  fade(home, () => {
    box(0, 0, 1280, 720, 0, grad(0, 720, '#171833', '#59334f', '#db7249'));
    box(0, 568, 1280, 178, 0, grad(568, 728, '#ffae6d', '#6b3648'));
    group(1072, 563, 1, -0.06, () => {
      line(-44, 0, 49, -153, ink, 18);
      line(49, -153, -42, -317, ink, 17);
      dot(49, -153, 19, coral);
      glow(-67, -262, 208, '#ffcb6688');
      poly('#ffdb8444', -144, -250, -25, -250, 37, 10, -300, 10);
      dot(-85, -265, 30, silk);
      poly(coral, -120, -323, -60, -340, -6, -273, -164, -244);
      box(-116, -8, 172, 16, 7, ink);
    });
    for (let k = 0; k < 7; k++)
      group(133, 505, 1, (k - 3) * 0.36 + 0.05 * sin(t * 2 + k), () => {
        line(0, 0, 0, -107, ice, 3);
        c.fillStyle = k % 2 ? '#3fb5aa' : '#196d73';
        c.beginPath();
        c.ellipse(0, -122, 21, 68, 0, 0, tau);
        c.fill();
      });
    poly('#ef8157', 65, 473, 202, 473, 180, 587, 89, 587);
    box(55, 468, 157, 21, 6, '#ffb778');
  });
  const enter = step(22.15, 23.1),
    exit = step(28.48, 29.53);
  if (enter > 0 && exit < 1) {
    c.save();
    c.beginPath();
    c.rect(1280 * (1 - enter), 0, 1280 * (enter - exit), 720);
    c.clip();
    box(0, 0, 1280, 720, 0, grad(0, 720, '#04071a', '#241e3d', '#090d22'));
    for (let y of [88, 565, 614, 635]) box(0, y, 1280, 5, 0, '#44314d');
    for (let n = 0; n < 5; n++) {
      let x = ((26000 + 510 * n - 905 * t) % 2550) - 400;
      box(x, 0, 68, 720, 0, '#0f1326');
      glow(x + 50, 120, 188, '#fa694454');
      box(x, 113, 152, 11, 6, '#ffb275');
      box(x - 90, 612, 205, 7, 3, '#ad625f');
    }
    c.restore();
  }
  if (t >= 6.95 && t < 35.1) {
    const boot = step(6.95, 8.32);
    const landscape = step(14.76, 16.92);
    const rise = window(18.7, 21.5, 22.15, 23.7);
    const studio = step(10.25, 11.97);
    const reveal = step(32.87, 35.08);
    const W = 720 - 395 * studio + 502 * landscape;
    const H = 433 + 182 * studio - 186 * landscape;
    const screenX =
      640 +
      89 * sin(t * 1.45) * window(11.29, 13.4, 14, 16.51) +
      60 * sin(t * 1.33) * window(16.8, 19, 28, 31);
    const screenY = 330 + 31 * studio + 10 * sin(t * 2.25) * hand;
    const tilt =
      0.085 * sin(t * 2) * hand +
      0.1 * sin((t - 14.76) * 2.88) * window(14.76, 15.3, 16.2, 16.92);
    const scale =
      1 +
      1.1 * (1 - boot) +
      rise * 0.23 +
      0.19 * window(11.56, 13.1, 14.32, 15.6) +
      0.17 * window(24.5, 26.5, 28, 29);
    fade(boot * (1 - reveal), () =>
      group(screenX, screenY, scale, tilt, () => {
        const radius = 19 + 23 * studio;
        box(-W / 2 - 23, -H / 2 - 18, W + 46, H + 50, radius + 25, '#050c2177');
        box(-W / 2 - 18, -H / 2 - 18, W + 36, H + 36, radius + 16, '#97adc5');
        box(-W / 2 - 15, -H / 2 - 15, W + 30, H + 30, radius + 14, '#080f20');
        c.save();
        box(-W / 2, -H / 2, W, H, radius);
        c.clip();
        box(
          -W / 2,
          -H / 2,
          W,
          H,
          0,
          grad(-H / 2, H / 2, '#102553', '#675290', '#fb8e6c'),
        );
        for (let n = 0; n < 44; n++)
          dot(((n * 303) % 879) - 439, ((n * 139) % 489) - 245, 1.5, silk);
        const Y = -25 * landscape - 100 * pocket;
        const R = 66 - 25 * pocket + 18 * rise;
        moon(0, Y, R, 1 - step(24.8, 25.57));
        for (let n = 0; n < 2; n++) {
          let pts = [];
          for (let k = -9; k <= 10; k++) {
            let x = k * 68 - ((t * (32 + n * 38)) % 68);
            let h =
              111 +
              n * 52 +
              34 * sin((x + t * (32 + n * 38)) * 0.036) +
              17 * cos((x + t * (32 + n * 38)) * 0.016);
            pts.push(x, h);
          }
          poly(n ? '#211e43' : '#493363', -600, 410, ...pts, 600, 410);
        }
        fade(pocket, () => {
          box(-W / 2, -H / 2, W, 119, 0, ink);
          type('Library', -W / 2 + 29, -H / 2 + 76, 34, silk);
          box(-W / 2, 8, W, H / 2, 0, ink);
          for (let k = 0; k < 3; k++) {
            const y = 34 + k * 86;
            box(-131, y, 98, 64, 10, [coral, '#5e61a2', '#256e7d'][k]);
            dot(-81, y + 32, 17, silk);
            poly(ink, -86, y + 23, -72, y + 32, -86, y + 41);
            box(-17, y + 11, 139 - k * 12, 9, 4, silk);
            box(-17, y + 34, 73 + k * 8, 6, 3, '#7486a5');
          }
          fade(window(13.31, 13.95, 14.95, 15.41), () => {
            const v = clamp((t - 13.3) / 2.11);
            ring(0, Y, 46 + v * 116, ice, 4);
            ring(0, Y, 46 + v * 70, ice, 2);
          });
        });
        fade(window(18.17, 18.89, 23.36, 24.96), () => {
          let saved = step(19, 21.82);
          ring(0, Y, R + 22, '#e9f9ff44', 9);
          if (saved > 0) ring(0, Y, R + 22, ice, 9, tau * saved);
          group(
            0,
            Y + 134,
            1 + 0.22 * window(21.55, 21.8, 21.85, 22.28),
            0,
            () => {
              dot(0, 0, 28, ice);
              const m = step(21.52, 21.92);
              line(-12, 0, -2, 10, ink, 5);
              line(-2, 10, 12, -10 * m, ink, 5);
              fade(1 - m, () => line(-2, -13, -2, 8, ink, 5));
            },
          );
        });
        fade(window(16.19, 16.8, 24.5, 25.26), () => {
          for (let n = 0; n < 4; n++)
            box(
              W / 2 - 90 + n * 12,
              43 - H / 2 - n * 5,
              8,
              8 + n * 5,
              2,
              step(23.3, 24.2) > (4 - n) / 5 ? '#52607f' : silk,
            );
          fade(step(23.99, 24.25), () =>
            line(W / 2 - 96, 58 - H / 2, W / 2 - 41, 16 - H / 2, coral, 5),
          );
        });
        const fly = step(24.73, 25.72);
        if (fly > 0) {
          const q = t - 24.73;
          bird(
            133 * sin(q * 1.51),
            Y + 67 * sin(2.46 * q),
            fly * (1.2 + 0.7 * sin(q * 1.22)),
            0.29 * cos(q * 2),
            5.85 * q,
          );
          box(-322, 164, 644, 5, 3, '#ffffff55');
          box(-322, 164, 644 * step(24.7, 30.2), 5, 3, ice);
        }
        c.restore();
        fade(1 - studio, () => {
          box(-57, H / 2 + 18, 114, 49, 2, '#25334c');
          box(-125, H / 2 + 61, 250, 13, 6, '#101e32');
        });
        fade(studio, () => box(-34, -H / 2 + 9, 68, 10, 5, ink));
        fade(window(30, 30.51, 33.35, 34), () => {
          group(0, -290 + 192 * step(30, 30.77), 1, 0, () => {
            box(-258, -56, 516, 112, 31, silk);
            dot(-196, 0, 36, '#124854');
            ring(-196, 0, 24, ice, 2);
            dot(-196 + 24 * cos(t * 3), 24 * sin(t * 3), 6, coral);
            dot(-196, 0, 10, '#ffca87');
            type('AI Explainer', -138, -14, 21, '#477073');
            type('Your lesson is ready', -138, 17, 29, ink);
          });
        });
      }),
    );
  }
  fade(final, () => {
    box(0, 0, 1280, 720, 0, grad(0, 670, '#253761', '#cf6771', '#ffa25e'));
    glow(970, 295, 280, '#ffc16cbd');
    dot(970, 295, 117, '#ffe4ab');
    hills(travel, 0.03);
    const rail = step(33.46, 38.33);
    box(0, 555, 1280, 11, 0, ink);
    for (let k = -1; k < 10; k++)
      box(k * 160 - ((t * 110) % 160), 564, 12, 156, 0, ink);
    group(-145 + rail * 2050, 550, 1, 0, () => {
      box(-1102, -84, 1110, 84, 22, coral);
      poly(coral, -30, -84, 11, -78, 110, -16, 110, -4, -30, -4);
      box(-1093, -70, 1104, 42, 12, ink);
      poly(ink, -8, -70, 15, -68, 62, -34, -8, -34);
      for (let k = 0; k < 28; k++) box(-30 - k * 38, -65, 28, 31, 6, silk);
      line(-1090, -19, 72, -19, silk, 5);
      dot(86, -16, 6, silk);
    });
    bird(
      177 + 848 * step(34.1, 39.6),
      335 + 54 * sin(t * 2.7),
      0.8,
      0.12 * cos(t * 2),
      t * 6,
    );
    fade(step(35.27, 36.52), () =>
      group(125, 224 + 62 * (1 - step(35.27, 36.52)), 1, 0, () => {
        ring(55, 0, 53, ice, 22, PI * 1.57, 0.215 * PI);
        dot(95, -35, 11, silk);
        type('Connect', 143, 4, 114, silk);
      }),
    );
  });
}

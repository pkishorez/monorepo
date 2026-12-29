import { lightTheme, slab, word } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { model } from '../stories/kit.ts';

/** A white place with soft light. Only the screens have any colour. */
export const heaven = () => ({
  ...lightTheme,
  back: '#fbfbfb',
  ground: '#fdfdfd',
  zenith: '#dde3e8',
  key: [0.8, 0.79, 0.77] as const,
  tint: [1.02, 1.02, 1.03] as const,
  fall: 0.03,
  rim: 0.2,
  colours: {
    ...lightTheme.colours,
    clay: '#ffffff',
    sheet: '#ffffff',
    frame: '#e4e6e8',
    paper: '#ffffff',
    grey: '#c9ccd0',
    dark: '#19191b',
    ink: '#19191b',
  },
});

type Shop = Parameters<Parameters<typeof model>[1]>[0];

/** A flat plate with round corners, and a picture that fits it. */
export const plate = (w: number, h: number, corner: number) => {
  const [x, y, c] = [w / 2, h / 2, corner];
  const shape = new THREE.Shape();
  shape.moveTo(-x + c, -y);
  shape.lineTo(x - c, -y);
  shape.absarc(x - c, -y + c, c, -Math.PI / 2, 0, false);
  shape.lineTo(x, y - c);
  shape.absarc(x - c, y - c, c, 0, Math.PI / 2, false);
  shape.lineTo(-x + c, y);
  shape.absarc(-x + c, y - c, c, Math.PI / 2, Math.PI, false);
  shape.lineTo(-x, -y + c);
  shape.absarc(-x + c, -y + c, c, Math.PI, Math.PI * 1.5, false);
  const flat = new THREE.ShapeGeometry(shape, 24);
  const uv = flat.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1)
    uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / h + 0.5);
  return flat;
};

/** A body with round corners, standing up, its front at z = deep / 2. */
export const body = (
  w: number,
  h: number,
  deep: number,
  corner: number,
  edge: number,
) =>
  slab([w, deep, h], { corner, edge })
    .rotateX(Math.PI / 2)
    .translate(0, 0, -deep / 2);

/** What a screen shows from `at` on. A recording runs from `plays`. */
export interface Take {
  readonly url: string;
  readonly at: number;
  readonly plays?: number;
  readonly speed?: number;
}

/** A finger on the screen, at a share of its width and height. */
export interface Tap {
  readonly at: number;
  readonly spot: readonly [number, number];
  /** A share of the screen's width: a finger, or less for a mouse. */
  readonly size?: number;
}

interface Showing {
  readonly takes: readonly Take[];
  readonly taps?: readonly Tap[];
  /** From 0, off, to 1, on. */
  readonly lit?: (t: number) => number;
}

const heard = (target: EventTarget, name: string) =>
  new Promise((done) => target.addEventListener(name, done, { once: true }));

/** A picture or a recording, and how to have it ready at a time. */
const open = async (url: string) => {
  if (url.includes('.png')) {
    const image = new Image();
    image.src = url;
    await image.decode();
    return { image, last: 0, ratio: image.height / image.width };
  }
  const video = document.createElement('video');
  video.muted = true;
  video.preload = 'auto';
  video.src = URL.createObjectURL(await (await fetch(url)).blob());
  await heard(video, 'canplaythrough');
  return {
    image: video,
    last: video.duration - 0.02,
    ratio: video.videoHeight / video.videoWidth,
  };
};

/** The real app on a screen. `above` pixels of its own paper go on top. */
export const screen = (
  shop: Shop,
  shape: THREE.BufferGeometry,
  [width, height, above]: readonly [number, number, number],
  { takes, taps = [], lit = () => 1 }: Showing,
) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height + above;
  const pen = canvas.getContext('2d')!;
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 16;
  const face = shop.print(shape, { as: 'page', map });
  let opened: readonly Awaited<ReturnType<typeof open>>[] = [];
  let loading: Promise<void> | undefined;
  let now = 0;
  let painted = '';

  const current = () => {
    const i = takes.findLastIndex(({ at }) => at <= now);
    const { plays = Infinity, speed = 1 } = takes[i] ?? {};
    const one = opened[i];
    const at = Math.min(one?.last ?? 0, Math.max(0, (now - plays) * speed));
    return { i, one, at };
  };
  const paint = () => {
    const { i, one, at } = current();
    const on = lit(now);
    face.visible = one !== undefined && on > 0;
    if (!one || !face.visible) return;
    const touched = taps.filter(
      (tap) => now > tap.at - 0.3 && now < tap.at + 0.5,
    );
    const looks = `${i} ${at} ${on} ${touched.length ? now : ''}`;
    if (looks === painted) return;
    painted = looks;
    pen.drawImage(one.image, 0, 0, 2, 2, 0, 0, width, above + 2);
    pen.drawImage(one.image, 0, above, width, width * one.ratio);
    for (const { at: when, spot, size: wide = 0.085 } of touched) {
      const u = (now - when) / (now < when ? 0.3 : 0.5);
      const size = now < when ? 1 - 0.25 * (1 + u) : 0.75 + 0.5 * u;
      pen.fillStyle = `rgba(90, 96, 104, ${0.34 * (1 - Math.abs(u))})`;
      pen.beginPath();
      pen.arc(
        spot[0] * width,
        above + spot[1] * height,
        width * wide * size,
        0,
        Math.PI * 2,
      );
      pen.fill();
    }
    pen.fillStyle = `rgba(25, 25, 27, ${1 - on})`;
    pen.fillRect(0, 0, width, height + above);
    map.needsUpdate = true;
  };
  /** Moves the recording to its place, and says when it is there. */
  const wind = async () => {
    const { one, at } = current();
    if (!(one?.image instanceof HTMLVideoElement)) return;
    const { image } = one;
    if (Math.abs(image.currentTime - at) < 0.004 && !image.seeking) return;
    const there = heard(image, 'seeked');
    image.currentTime = at;
    await there;
  };
  return {
    face,
    settle: async () => {
      await (loading ??= Promise.all(takes.map(({ url }) => open(url))).then(
        (all) => {
          opened = all;
        },
      ));
      await wind();
      painted = '';
      paint();
    },
    show: (t: number) => {
      now = t;
      const { one } = current();
      if (!(one?.image instanceof HTMLVideoElement)) return paint();
      if (!one.image.seeking) void wind().then(paint);
    },
  };
};

const PHONE = [1.95, 4.03, 0.2] as const;
/** The phone, standing on its lower edge. */
export const phone = (showing: Showing) => {
  const [w, h, deep] = PHONE;
  const block = model([w, h, deep], (shop, group) => {
    const inside = new THREE.Group();
    inside.position.y = h / 2;
    group.add(inside);
    inside.add(
      shop.solid(body(w, h, deep, 0.31, 0.07), { colour: 'grey', rough: 0.35 }),
    );
    const glass = shop.solid(plate(w - 0.09, h - 0.09, 0.27), {
      colour: 'dark',
      rough: 0.2,
    });
    glass.position.z = deep / 2 + 0.003;
    inside.add(glass);
    const { face, settle, show } = screen(
      shop,
      plate(w - 0.17, h - 0.17, 0.235),
      [1170, 2388, 150],
      showing,
    );
    face.position.z = deep / 2 + 0.006;
    inside.add(face);
    const pill = shop.solid(plate(0.5, 0.145, 0.0725), { colour: 'dark' });
    pill.position.set(0, h / 2 - 0.21, deep / 2 + 0.009);
    inside.add(pill);
    group.userData['settle'] = settle;
    return show;
  });
  return withSettle(block);
};

/** A laptop, open. Its screen is 6 wide. */
export const laptop = (showing: Showing) => {
  const [w, h, deep] = [6.3, 4.05, 4.3];
  const block = model([w, h, deep], (shop, group) => {
    const base = shop.solid(
      slab([w, 0.16, deep], { corner: 0.28, edge: 0.06 }),
      { colour: 'frame', rough: 0.4 },
    );
    group.add(base);
    const lay = (mesh: THREE.Mesh, y: number, z: number) => {
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(0, y, z);
      group.add(mesh);
    };
    lay(
      shop.solid(plate(5.3, 1.72, 0.1), { colour: 'grey', rough: 0.8 }),
      0.163,
      -0.72,
    );
    lay(
      shop.solid(plate(2.1, 1.25, 0.1), { colour: 'sheet', rough: 0.5 }),
      0.163,
      1.15,
    );
    for (let row = 0; row < 5; row += 1)
      for (let i = 0; i < 14; i += 1) {
        const wide = row === 4 && i > 3 && i < 9 ? 0 : 0.31;
        if (!wide) continue;
        const key = shop.solid(
          slab([wide, 0.03, 0.28], { corner: 0.05, edge: 0.01 }),
          { colour: 'sheet', rough: 0.6 },
        );
        key.position.set(-2.4 + i * 0.369, 0.165, -1.4 + row * 0.335);
        group.add(key);
      }
    const space = shop.solid(
      slab([1.78, 0.03, 0.28], { corner: 0.05, edge: 0.01 }),
      { colour: 'sheet' },
    );
    space.position.set(-0.19, 0.165, -1.4 + 4 * 0.335);
    group.add(space);
    const lid = new THREE.Group();
    lid.position.set(0, 0.12, -deep / 2 + 0.1);
    lid.rotation.x = -0.2;
    group.add(lid);
    const shell = shop.solid(body(w, h, 0.1, 0.28, 0.04), {
      colour: 'frame',
      rough: 0.4,
    });
    shell.position.y = h / 2;
    lid.add(shell);
    const glass = shop.solid(plate(w - 0.06, h - 0.06, 0.25), {
      colour: 'dark',
      rough: 0.25,
    });
    glass.position.set(0, h / 2, 0.053);
    lid.add(glass);
    const { face, settle, show } = screen(
      shop,
      plate(6, 3.75, 0.14),
      [2048, 1280, 0],
      showing,
    );
    face.position.set(0, h / 2, 0.056);
    lid.add(face);
    group.userData['settle'] = settle;
    return show;
  });
  return withSettle(block);
};

/** `model` keeps no `settle`, and a screen has to wait for its recording. */
export const withSettle = (
  block: ReturnType<typeof model>,
): ReturnType<typeof model> => ({
  ...block,
  build: (shop, moves) => {
    const built = block.build(shop, moves);
    const settle = built.object.userData['settle'] as () => Promise<void>;
    return {
      ...built,
      frame: (t) => built.frame?.(t),
      settle: async () => {
        await settle();
      },
    };
  },
});

/** One soft cloud, painted in many faint puffs: white above, shade below. */
export const cloud = (seed: number, wide: number) =>
  model([wide, wide * 0.5, 0.1], (shop, group) => {
    let n = seed * 99.7;
    const chance = () => {
      n = Math.sin(n * 12.9898 + 4.1) * 43758.5453;
      n -= Math.floor(n);
      return n;
    };
    const puffs = Array.from({ length: 420 }, () => {
      const along = (chance() + chance() + chance()) / 3;
      const middle = Math.max(0, 1 - Math.abs(along - 0.5) * 2.5);
      const size = 18 + 74 * middle * (0.35 + chance() * 0.65);
      return {
        x: 60 + along * 904,
        y: 380 - size * 0.55 - chance() * 175 * middle,
        size,
      };
    });
    const layer = (down: number, strength: number) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 512;
      const pen = canvas.getContext('2d')!;
      for (const { x, y, size } of puffs) {
        const soft = pen.createRadialGradient(
          x,
          y + down,
          0,
          x,
          y + down,
          size,
        );
        soft.addColorStop(0, `rgba(255,255,255,${strength})`);
        soft.addColorStop(0.5, `rgba(255,255,255,${strength * 0.45})`);
        soft.addColorStop(1, 'rgba(255,255,255,0)');
        pen.fillStyle = soft;
        pen.fillRect(x - size, y + down - size, size * 2, size * 2);
      }
      return new THREE.CanvasTexture(canvas);
    };
    for (const [colour, down, strength, z] of [
      ['grey', 30, 0.05, 0],
      ['paper', -8, 0.12, 0.02],
    ] as const) {
      const print = shop.print(
        new THREE.PlaneGeometry(wide, wide / 2),
        { as: 'ink', map: layer(down, strength) },
        colour,
      );
      print.position.set(0, wide / 4, z);
      print.renderOrder = 2 + z;
      group.add(print);
    }
    return undefined;
  });

/** A plain white desk. Its top is at 3. */
export const desk = () =>
  model([11, 3, 6], (shop, group) => {
    const top = shop.solid(slab([11, 0.24, 6], { corner: 0.4, edge: 0.09 }), {
      colour: 'clay',
      rough: 0.6,
    });
    top.position.y = 2.76;
    group.add(top);
    for (const [x, z] of [
      [-4.8, -2.4],
      [4.8, -2.4],
      [-4.8, 2.4],
      [4.8, 2.4],
    ] as const) {
      const leg = shop.solid(
        new THREE.CylinderGeometry(0.13, 0.09, 2.78, 32).translate(0, 1.39, 0),
        { colour: 'clay', rough: 0.6 },
      );
      leg.position.set(x, 0, z);
      group.add(leg);
    }
    return undefined;
  });

/** An App on its tile, drawn with the same icons Connect uses. */
export const tile = (paths: readonly string[], name: string) =>
  model([1.3, 1.3, 0.2], (shop, group) => {
    const face = shop.solid(body(1.3, 1.3, 0.2, 0.32, 0.06), {
      colour: 'clay',
      rough: 0.5,
    });
    face.position.y = 0.65;
    group.add(face);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const pen = canvas.getContext('2d')!;
    pen.scale(512 / 24, 512 / 24);
    pen.lineWidth = 1.8;
    pen.lineCap = pen.lineJoin = 'round';
    pen.strokeStyle = '#fff';
    for (const path of paths) pen.stroke(new Path2D(path));
    const icon = shop.print(
      new THREE.PlaneGeometry(0.62, 0.62),
      { as: 'ink', map: new THREE.CanvasTexture(canvas) },
      'ink',
    );
    icon.position.set(0, 0.65, 0.104);
    group.add(icon);
    const label = word(shop, name, { tall: 0.3, fits: 1.7, colour: 'ink' });
    label.position.set(0, -0.24, 0.08);
    group.add(label);
    return undefined;
  });

export const words = (text: string, tall: number) =>
  model([1, tall, 0.1], (shop, group) => {
    const print = word(shop, text, { tall, colour: 'ink', strong: true });
    print.position.y = tall / 2;
    group.add(print);
    return undefined;
  });

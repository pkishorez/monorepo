import { word } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { body, plate } from '../heaven.ts';
import { model, settling, type Shop, smooth } from '../kit.ts';

const [WIDTH, HEIGHT] = [1280, 960];
const [W, H] = [3, 2.25];
const [PAPER, INK, QUIET] = ['#fffaf0', '#2b2623', '#8d8276'] as const;

const page = (paint: (pen: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = PAPER;
  pen.fillRect(0, 0, WIDTH, HEIGHT);
  paint(pen);
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 16;
  return { map, pen };
};

/** A few lines of a server, short enough to read. */
const CODE = [
  [['export const', '#8b3f6b'], [' today', INK], [' = () =>', QUIET]],
  [['  videos', INK], ['.where', '#2f6361'], ['({', QUIET]],
  [['    topic', INK], [': ', QUIET], ["'Black holes'", '#a9553a'], [',', QUIET]],
  [['    limit', INK], [': ', QUIET], ['1', '#a9553a'], [',', QUIET]],
  [['  });', QUIET]],
] as const; // prettier-ignore

const ROWS = [
  ['Note', 'Not a hole. A lot of matter.'],
  ['Note', 'The bright ring is hot gas.'],
  ['Note', 'Not even light gets out.'],
  ['Video', 'What a black hole is'],
  ['Video', 'Why time slows down'],
] as const;

const screenOf = (picture: string) => {
  const one = page(() => undefined);
  const image = new Image();
  image.src = picture;
  const ready = image.decode().then(() => {
    const high = image.height;
    // The app without the bar at its left, so that it is large.
    one.pen.drawImage(
      image,
      image.width * 0.13,
      0,
      high * (WIDTH / HEIGHT),
      high,
      0,
      0,
      WIDTH,
      HEIGHT,
    );
    one.map.needsUpdate = true;
  });
  return { map: one.map, ready };
};
const server = () =>
  page((pen) => {
    pen.font = '500 62px "JetBrains Mono Variable", ui-monospace, monospace';
    CODE.forEach((line, row) => {
      let x = 80;
      for (const [text, colour] of line) {
        pen.fillStyle = colour;
        pen.fillText(text, x, 230 + row * 132);
        x += pen.measureText(text).width;
      }
    });
  }).map;
const data = () =>
  page((pen) => {
    ROWS.forEach(([kind, text], row) => {
      const y = 70 + row * 168;
      pen.fillStyle = row % 2 ? PAPER : '#f3e8d3';
      pen.beginPath();
      pen.roundRect(50, y, WIDTH - 100, 150, 28);
      pen.fill();
      pen.fillStyle = kind === 'Note' ? '#2f6361' : '#a9553a';
      pen.font = '650 50px "Inter Variable", Inter, sans-serif';
      pen.fillText(kind, 95, y + 94);
      pen.fillStyle = INK;
      pen.font = '500 54px "Inter Variable", Inter, sans-serif';
      pen.fillText(text, 300, y + 94);
    });
  }).map;

/** When the three parts of the app come out of the screen, and go back into it. */
export interface Parts {
  readonly screen: number;
  readonly server: number;
  readonly data: number;
  readonly closes: number;
}

const pane = (
  shop: Shop,
  name: string,
  map: THREE.Texture,
  edge: `#${string}`,
) => {
  const one = new THREE.Group();
  one.add(
    shop.solid(body(W + 0.14, H + 0.14, 0.12, 0.2, 0.03), {
      colour: edge,
      rough: 0.6,
    }),
  );
  const face = shop.print(plate(W, H, 0.15), { as: 'page', map });
  face.position.z = 0.066;
  const label = word(shop, name, {
    tall: 0.5,
    colour: '#33261f',
    strong: true,
  });
  label.position.set(0, H / 2 + 0.36, 0.06);
  one.add(face, label);
  return { one, label };
};

/** The real parts of the app, one behind the other. Its origin is the middle of the laptop's screen. */
export const panes = (picture: string, at: Parts) => {
  const block = model([1, 1, 1], (shop, group) => {
    const { map, ready } = screenOf(picture);
    group.userData['ready'] = ready;
    const all = [
      {
        ...pane(shop, 'Screen', map, '#c0694a'),
        comes: at.screen,
        to: [-0.75, 0.7, 2.5],
      },
      {
        ...pane(shop, 'Server', server(), '#2f6361'),
        comes: at.server,
        to: [2.25, 0.7, 1.9],
      },
      {
        ...pane(shop, 'Data', data(), '#d9a34e'),
        comes: at.data,
        to: [5.25, 0.7, 1.3],
      },
    ] as const;
    for (const { one } of all) group.add(one);
    return (t) => {
      for (const { one, label, comes, to } of all) {
        const u =
          settling((t - comes + 0.15) / 1.1) *
          (1 - smooth((t - at.closes) / 1));
        one.visible = u > 0.003;
        one.position.set(to[0] * u, to[1] * u, 0.06 + to[2] * u);
        one.rotation.y = 0.42 * u;
        one.scale.setScalar(0.25 + 0.69 * u);
        shop.fade(label, smooth((u - 0.6) / 0.35));
      }
    };
  });
  return {
    ...block,
    build: (...tools: Parameters<typeof block.build>) => {
      const built = block.build(...tools);
      return {
        ...built,
        settle: () => built.object.userData['ready'] as Promise<void>,
      };
    },
  };
};

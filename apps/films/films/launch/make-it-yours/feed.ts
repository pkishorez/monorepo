import * as THREE from 'three';
import { plate } from '../heaven.ts';
import { clamp, model, smooth } from '../kit.ts';

/** One hot family of colours for the feed, on a dark ground. */
export const [DARK, RED, ORANGE, OCHRE, CREAM] = [
  '#3a1c26',
  '#a8322c',
  '#dd6a38',
  '#ecab48',
  '#fbe8c8',
] as const;
const PAIRS = [[RED, ORANGE], [ORANGE, OCHRE], [OCHRE, ORANGE], [CREAM, OCHRE], [OCHRE, CREAM], [ORANGE, CREAM]] as const; // prettier-ignore

/** What a video in the feed looks like: a ground and one big shape. It shows nothing. */
export const video = (i: number) => {
  const [ground, shape] = PAIRS[(i * 5 + Math.floor(i / 4)) % PAIRS.length]!;
  return {
    ground,
    shape,
    kind: (i * 3 + Math.floor(i / 4)) % 4,
    sign: shape === CREAM || ground === CREAM ? DARK : CREAM,
  };
};

const [WIDTH, HEIGHT, ABOVE] = [1170, 2538, 150];
const [CARD, TALL, GAP] = [1090, 690, 40];

const paintVideo = (
  pen: CanvasRenderingContext2D,
  x: number,
  y: number,
  i: number,
) => {
  const { ground, shape, kind, sign } = video(i);
  pen.save();
  pen.translate(x, y);
  pen.beginPath();
  pen.roundRect(0, 0, CARD, TALL, 60);
  pen.clip();
  pen.fillStyle = ground;
  pen.fillRect(0, 0, CARD, TALL);
  pen.fillStyle = shape;
  pen.beginPath();
  if (kind === 0) pen.arc(CARD / 2, TALL / 2, TALL * 0.34, 0, 7);
  if (kind === 1)
    pen.ellipse(CARD / 2, TALL, CARD * 0.42, TALL * 0.62, 0, 0, 7);
  if (kind === 2) pen.ellipse(CARD, 0, CARD * 0.52, TALL * 0.72, 0, 0, 7);
  if (kind === 3) pen.ellipse(0, TALL, CARD * 0.58, TALL * 0.76, 0, 0, 7);
  pen.fill();
  pen.fillStyle = pen.strokeStyle = sign;
  pen.lineJoin = 'round';
  pen.lineWidth = 22;
  pen.beginPath();
  pen.moveTo(CARD / 2 - 34, TALL / 2 - 52);
  pen.lineTo(CARD / 2 + 58, TALL / 2);
  pen.lineTo(CARD / 2 - 34, TALL / 2 + 52);
  pen.closePath();
  pen.fill();
  pen.stroke();
  pen.restore();
};

const QUESTION = 'How do black holes work?';

export interface Evening {
  /** The question is typed, the feed comes up under it and runs, faster and faster, and stops. */
  readonly types: number;
  readonly comes: number;
  readonly races: number;
  readonly stops: number;
  /** Touches that change nothing. */
  readonly taps: readonly number[];
  readonly off: number;
}

/** How far the feed has gone, in pixels. */
const scrolled = ({ comes, races, stops }: Evening, t: number) => {
  const slow = 520 * Math.max(0, Math.min(t, races) - comes - 1.1);
  const top = stops - 1.6;
  const run = clamp((t - races) / (top - races)) * (top - races);
  const fast = 520 * run + (1500 * run * run) / (top - races) / 2;
  const brake = clamp((t - top) / 1.6) * 1.6;
  return slow + fast + 2020 * (brake - (brake * brake) / 3.2);
};

/** The screen of an app that is not made for you, over the screen of the phone. */
export const feed = (evening: Evening) =>
  model([1.95, 4.03, 0.2], (shop, group) => {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const pen = canvas.getContext('2d')!;
    const map = new THREE.CanvasTexture(canvas);
    map.anisotropy = 16;
    const face = shop.print(plate(1.78, 3.86, 0.235), { as: 'page', map });
    face.position.set(0, 2.015, 0.1072);
    group.add(face);
    const font = (size: number, weight = 600) =>
      `${weight} ${size}px "Inter Variable", Inter, sans-serif`;
    return (t) => {
      const on = 1 - smooth((t - evening.off) / 0.5);
      face.visible = on > 0;
      if (!face.visible) return;
      const gone = scrolled(evening, t);
      const up = smooth((t - evening.comes) / 1.1);
      pen.fillStyle = DARK;
      pen.fillRect(0, 0, WIDTH, HEIGHT);
      // The feed, from below, and then over the question.
      const first = 860 + (1 - up) * 1900 - gone;
      const from = Math.max(0, Math.floor(-first / (TALL + GAP)) - 1);
      for (let i = from; i < from + 6; i += 1)
        paintVideo(pen, 40, first + i * (TALL + GAP), i);
      // The question, on its own at first.
      const y = 330 - gone + (1 - up) * 620;
      if (y > -500) {
        pen.fillStyle = CREAM;
        pen.beginPath();
        pen.roundRect(40, y, CARD, 440, 90);
        pen.fill();
        pen.fillStyle = DARK;
        pen.font = font(128, 650);
        pen.letterSpacing = '-4px';
        const said = QUESTION.slice(
          0,
          Math.round(clamp((t - evening.types) / 1.5) * QUESTION.length),
        );
        const cut = said.length > 12 ? 'How do black'.length : said.length;
        pen.fillText(said.slice(0, cut), 110, y + 190);
        pen.fillText(said.slice(cut).trim(), 110, y + 340);
        const row = said.length > 13 ? 1 : 0;
        const wide = pen.measureText(row ? said.slice(cut).trim() : said).width;
        if (t < evening.comes && t % 1 < 0.6)
          pen.fillRect(122 + wide, y + 80 + row * 150, 9, 140);
        pen.letterSpacing = '0px';
      }
      // The time, over everything.
      pen.fillStyle = DARK;
      pen.fillRect(0, 0, WIDTH, ABOVE);
      pen.fillStyle = CREAM;
      pen.font = font(58, 650);
      const minutes = Math.round(
        4 + 63 * smooth((t - evening.races) / (evening.stops - evening.races)),
      );
      pen.fillText(
        `${21 + Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`,
        130,
        112,
      );
      // The one wish the app lets you make. It dips under the finger, and that is all.
      const shown = smooth((t - evening.stops + 0.9) / 0.7);
      const dip = Math.max(
        0,
        ...evening.taps.map((tap) => 1 - Math.abs(t - tap) / 0.22),
      );
      if (shown > 0) {
        const wish = 1 - 0.07 * dip;
        pen.save();
        pen.translate(WIDTH / 2, HEIGHT - 260 + 420 * (1 - shown));
        pen.scale(wish, wish);
        pen.fillStyle = dip > 0 ? '#e6cfa8' : CREAM;
        pen.strokeStyle = DARK;
        pen.lineWidth = 26;
        pen.beginPath();
        pen.roundRect(-430, -125, 860, 250, 125);
        pen.stroke();
        pen.fill();
        pen.fillStyle = DARK;
        pen.font = font(136, 650);
        pen.letterSpacing = '-4px';
        pen.textAlign = 'center';
        pen.fillText('Show less', 0, 48);
        pen.restore();
      }
      for (const tap of evening.taps) {
        const u = (t - tap) / 0.55;
        if (Math.abs(u) >= 1) continue;
        pen.fillStyle = `rgba(58, 28, 38, ${0.5 * (1 - Math.abs(u))})`;
        pen.beginPath();
        pen.arc(WIDTH * 0.72, HEIGHT - 235, 120 + 40 * u, 0, 7);
        pen.fill();
      }
      pen.fillStyle = `rgba(20, 14, 16, ${1 - on})`;
      pen.fillRect(0, 0, WIDTH, HEIGHT);
      map.needsUpdate = true;
    };
  });

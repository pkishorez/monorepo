import { custom, type Hex } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { CAPITAL, DISC, type Drop, liquid, widthOf } from './liquid.ts';
import type { Now } from './now.ts';
import { ease, mix, span } from './time.ts';

const MORPHS = [0.3, 0.76] as const;
const STAGGER = 0.25;
const BEAD = 0.74;

export interface Line {
  readonly text: string;
  readonly wide: number;
  readonly most?: number;
  readonly deep?: number;
  readonly x?: number;
  readonly y: number;
  readonly z?: number;
}

export interface Title {
  readonly lines: readonly Line[];
  readonly colour: Hex;
  readonly atNight: Hex;
}

export const tallOf = ({ text, wide, most = 9 }: Line) => {
  const total = [...text].reduce((sum, one) => sum + widthOf(one), 0);
  return Math.min((wide / total) * CAPITAL, most);
};

const APART = 0.597 / 2;

export interface Dots {
  readonly across: number;
  readonly y: number;
}

const arriving = (
  { lines }: Title,
  { across, y }: Dots,
  part: number,
): readonly Drop[] => {
  const small = across / CAPITAL;
  return lines.flatMap((line) => {
    const em = tallOf(line) / CAPITAL;
    const letters = [...line.text];
    const long = letters.reduce((sum, one) => sum + widthOf(one), 0) * em;
    let left = (line.x ?? 0) - long / 2;
    return letters.flatMap((one, j): readonly Drop[] => {
      const wide = widthOf(one) * em;
      left += wide;
      const x = left - wide / 2;
      const away = Math.abs((j + 0.5) / letters.length - 0.5);
      const late = 0.12 * (1 - away * 2);
      const out = ease(part, late, 0.52 + late);
      const u = ease(part, 0.42 + late, 0.88 + late);
      return one === ' '
        ? []
        : [
            {
              from: DISC,
              to: one,
              u,
              em: mix(mix(small, em * BEAD, out), em, u),
              x: mix(Math.sign(x || 1) * across * APART, x, out),
              y:
                mix(y - across / 2, line.y, out) +
                (em * CAPITAL * (1 - BEAD) * out * (1 - u)) / 2,
            },
          ];
    });
  });
};

const GONE: Line = { text: '', wide: 1, y: 0 };

interface Pair {
  readonly from: string;
  readonly to: string;
}

const pairUp = (from: string, to: string): readonly Pair[] => {
  const many = Math.max(from.length, to.length);
  const spread = (text: string) => {
    const spots = Array.from({ length: many }, () => '');
    [...text].forEach((one, i) => {
      spots[Math.floor(((i + 0.5) * many) / text.length)] = one;
    });
    return spots;
  };
  const [first, second] = [spread(from), spread(to)];
  return first.map((one, i) => ({ from: one, to: second[i] ?? '' }));
};

const flowLine = (from: Line, to: Line, all: number): readonly Drop[] => {
  const pairs = pairUp(from.text, to.text);
  const [first, second] = [from, to].map((line) => tallOf(line) / CAPITAL) as [
    number,
    number,
  ];
  const isGoing = to.text === '';
  const wides: number[] = [];
  const drops = pairs.map(({ from: a, to: b }, j) => {
    const late = (j / pairs.length) * STAGGER;
    const u = ease(all, late, late + 1 - STAGGER);
    const whole = isGoing ? first : mix(first, second, u);
    const seen = a.trim() ? (b.trim() ? 1 : 1 - u) : u;
    wides.push(
      isGoing
        ? widthOf(a) * first
        : mix(widthOf(a) * first, widthOf(b) * second, u),
    );
    return {
      from: a.trim() || DISC,
      to: b.trim() || DISC,
      u,
      em: whole * seen * (1 - 0.14 * Math.sin(u * Math.PI)),
      y: isGoing
        ? from.y + tallOf(from) * 0.7 * u
        : mix(from.y, to.y, u) + 0.2 * Math.sin(u * Math.PI),
    };
  });
  const long = wides.reduce((sum, one) => sum + one, 0);
  let left =
    mix(from.x ?? 0, isGoing ? (from.x ?? 0) : (to.x ?? 0), ease(all, 0, 1)) -
    long / 2;
  return drops.flatMap((drop, j) => {
    const wide = wides[j] ?? 0;
    left += wide;
    return drop.em < 0.22 || (drop.from === DISC && drop.to === DISC)
      ? []
      : [{ ...drop, x: left - wide / 2 }];
  });
};

export const titles = (
  now: Now,
  dots: Dots,
  all: readonly Title[],
  glow: (t: number) => number,
) => {
  return custom({
    size: [14, 4, 0.7],
    build: (workshop) => {
      const { shape, flow } = liquid({ step: 0.056, columns: 272, rows: 148 });
      const mesh = workshop.solid(shape, {
        rough: 1,
        glow: (t) => 0.12 + glow(t),
      });
      mesh.frustumCulled = false;
      const { value: colour } = (mesh.material as THREE.ShaderMaterial).uniforms
        .uColour as { readonly value: THREE.Color };
      const inkOf = ({ colour: day, atNight }: Title) =>
        new THREE.Color(day).lerp(new THREE.Color(atNight), now.night);
      let shown = Number.NaN;
      return {
        object: mesh,
        frame: (t) => {
          const i = Math.min(all.length - 2, Math.max(0, Math.floor(t)));
          const [from, to] = [all[i], all[i + 1]];
          if (!from || !to) return;
          const part = span(t, i + MORPHS[0], i + MORPHS[1]);
          const u = ease(part, 0, 1);
          colour.copy(inkOf(from)).lerp(inkOf(to), ease(part, 0.43, 0.57));
          const isArriving = now.arrival < 1 && i + part === 0;
          const step = isArriving ? now.arrival - 1 : i + part;
          if (step === shown) return;
          shown = step;
          if (isArriving)
            return flow(
              arriving(from, dots, now.arrival),
              from.lines[0]?.deep ?? 0.7,
            );
          flow(
            from.lines.flatMap((line, k) =>
              flowLine(line, to.lines[k] ?? GONE, part),
            ),
            mix(from.lines[0]?.deep ?? 0.7, to.lines[0]?.deep ?? 0.7, u),
          );
          mesh.position.z = mix(
            from.lines[0]?.z ?? 0,
            to.lines[0]?.z ?? 0,
            ease(part, 0, 0.35),
          );
        },
      };
    },
  });
};

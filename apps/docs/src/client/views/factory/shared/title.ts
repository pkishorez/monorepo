import { custom, type Hex } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { CAPITAL, DISC, type Drop, liquid, widthOf } from './liquid.ts';
import type { Now } from './now.ts';
import { ease, mix, span } from './time.ts';

const MORPHS = [0.2, 0.8] as const;
const STAGGER = 0.18;
const BEAD = 0.74;
const BALL = 0.62;
const HOP = 1.5;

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

interface Letter {
  readonly letter: string;
  readonly em: number;
  readonly x: number;
  readonly y: number;
}

const lettersOf = ({ lines }: Title): readonly Letter[] =>
  lines
    .flatMap((line) => {
      const em = tallOf(line) / CAPITAL;
      const letters = [...line.text];
      const long = letters.reduce((sum, one) => sum + widthOf(one), 0) * em;
      let left = (line.x ?? 0) - long / 2;
      return letters.flatMap((letter) => {
        const wide = widthOf(letter) * em;
        left += wide;
        return letter === ' '
          ? []
          : [{ letter, em, x: left - wide / 2, y: line.y }];
      });
    })
    .toSorted((a, b) => a.x - b.x);

const beading = (
  from: readonly Letter[],
  to: readonly Letter[],
  part: number,
): readonly Drop[] => {
  const many = Math.max(from.length, to.length);
  return Array.from({ length: many }, (_, k) => {
    const [a, b] = [from, to].map(
      (all) => all[Math.floor((k * all.length) / many)],
    ) as [Letter, Letter];
    const late = (k / many) * STAGGER;
    const own = span(part, late, late + 1 - STAGGER);
    const [melt, go, bloom] = [
      ease(own, 0, 0.42),
      ease(own, 0.12, 0.78),
      ease(own, 0.58, 1),
    ];
    const whole = mix(a.em, b.em, go);
    const em = whole * mix(1, BALL, melt - bloom);
    const high = HOP * Math.sin(Math.PI * Math.sqrt(go));
    return {
      from: melt < 1 ? a.letter : DISC,
      to: melt < 1 ? DISC : b.letter,
      u: melt < 1 ? melt : bloom,
      em,
      x: mix(a.x, b.x, go),
      y: mix(a.y, b.y, go) + high + ((whole - em) * CAPITAL) / 2,
    };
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
      const letters = all.map(lettersOf);
      let shown = Number.NaN;
      return {
        object: mesh,
        frame: (t) => {
          const i = Math.min(all.length - 2, Math.max(0, Math.floor(t)));
          const [from, to] = [all[i], all[i + 1]];
          if (!from || !to) return;
          const part = span(t, i + MORPHS[0], i + MORPHS[1]);
          const [first, second] = [from.lines[0], to.lines[0]];
          colour.copy(inkOf(from)).lerp(inkOf(to), ease(part, 0.5, 0.7));
          mesh.position.z = mix(
            first?.z ?? 0,
            second?.z ?? 0,
            ease(part, 0, 0.35),
          );
          const isArriving = now.arrival < 1 && i + part === 0;
          const step = isArriving ? now.arrival - 1 : i + part;
          if (step === shown) return;
          shown = step;
          const deep = mix(
            first?.deep ?? 0.7,
            second?.deep ?? 0.7,
            ease(part, 0, 1),
          );
          const loose = isArriving
            ? 1 - ease(now.arrival, 0.4, 1)
            : ease(part, 0, 0.4) * (1 - ease(part, 0.6, 1));
          flow(
            isArriving
              ? arriving(from, dots, now.arrival)
              : beading(letters[i] ?? [], letters[i + 1] ?? [], part),
            deep,
            {
              soft: mix(0.1, 0.32, loose),
              sticky: isArriving
                ? 0.3 * Math.sin(now.arrival * Math.PI)
                : 0.3 * loose,
            },
          );
        },
      };
    },
  });
};

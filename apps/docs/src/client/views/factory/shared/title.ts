import { blend, custom, type Hex } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { CAPITAL, DISC, type Drop, liquid, widthOf } from './liquid.ts';
import type { Now } from './now.ts';
import { arc, ease, mix, span } from './time.ts';

const MORPHS = [0.14, 0.86] as const;
const STAGGER = 0.4;
const MELT = 0.55;
const THIN = 0.18;
const HOP = 1.1;
const BOUNCE = 1.7;
const BEAT = 0.95;
const SQUASH = 0.2;

export interface Line {
  readonly text: string;
  readonly wide: number;
  readonly most?: number;
  readonly deep?: number;
  readonly soft?: number;
  readonly x?: number;
  readonly y: number;
  readonly z?: number;
}

export interface Title {
  readonly lines: readonly Line[];
  readonly colour: Hex;
  readonly atNight: Hex;
  readonly rests?: (t: number) => number;
}

const tallOf = ({ text, wide, most = 9 }: Line) => {
  const total = [...text].reduce((sum, one) => sum + widthOf(one), 0);
  return Math.min((wide / total) * CAPITAL, most);
};

const APART = 0.597 / 2;

export interface Dots {
  readonly across: number;
  readonly y: number;
}

const fallOf = (part: number, from: number) =>
  (from + 0.7 * ease(part, 0, 0.57)) * (1 - span(part, 0.57, 1) ** 2);

const bounceOf = (seconds: number, t: number) => {
  const left = seconds === 0 ? 0 : 1 - ease(t, 0.01, MORPHS[0]);
  const beat = (seconds / BEAT) % 1;
  const near = Math.min(beat, 1 - beat);
  return {
    left,
    high: BOUNCE * arc(beat) * left,
    flat: SQUASH * Math.max(0, 1 - near / 0.1) * left,
  };
};

const arriving = (
  { em: big }: Letter,
  { across, y }: Dots,
  part: number,
): readonly Drop[] => {
  const join = ease(part, 0, 0.54);
  const em = mix(across / CAPITAL, big, join);
  return [-1, 1].map((side) => ({
    from: DISC,
    to: DISC,
    u: 0,
    em,
    x: side * across * APART * (1 - join),
    y: fallOf(part, y - across / 2),
  }));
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

const flowing = (
  from: readonly Letter[],
  to: readonly Letter[],
  part: number,
): readonly Drop[] => {
  const many = Math.max(from.length, to.length);
  const isOne = from.length === 1;
  const glide = ease(part, 0, 0.8);
  const lift = isOne ? glide : ease(part, 0, 0.42);
  return Array.from({ length: many }, (_, k) => {
    const [a, b] = [from, to].map(
      (all) => all[Math.floor((k * all.length) / many)],
    ) as [Letter, Letter];
    const along = k / (many - 1);
    const late = (isOne ? 1 - Math.abs(along * 2 - 1) : along) * STAGGER;
    const own = span(part, late, late + 1 - STAGGER);
    const u = own * own * (3 - 2 * own);
    const whole = mix(a.em, b.em, glide);
    const em = whole * (1 - THIN * arc(u));
    return {
      from: a.letter,
      to: b.letter,
      u,
      melt: MELT * arc(u),
      em,
      x: mix(a.x, b.x, glide),
      y:
        mix(a.y, b.y, lift) +
        HOP * (isOne ? 0.6 * arc(glide) : arc(u)) +
        ((whole - em) * CAPITAL) / 2,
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
        new THREE.Color(blend(day, atNight, ease(now.night, 0.2, 0.8)));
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
          colour.copy(inkOf(from)).lerp(inkOf(to), ease(part, 0.3, 0.8));
          mesh.position.z = mix(
            first?.z ?? 0,
            second?.z ?? 0,
            ease(part, 0, 0.35),
          );
          const isArriving = now.arrival < 1 && i + part === 0;
          const { rests } = from;
          const bounce = bounceOf(rests ? now.bounced : 0, t);
          const floor = rests && !isArriving ? rests(t) + bounce.high : 0;
          mesh.position.y = part === 0 ? floor : 0;
          const flat = isArriving
            ? SQUASH * span(now.arrival, 0.93, 1)
            : bounce.flat;
          mesh.scale.set(1 + flat / 2, 1 - flat, 1 + flat / 2);
          const step = isArriving
            ? now.arrival - 1
            : rests && part > 0
              ? t + (bounce.left && now.bounced)
              : i + part;
          if (step === shown) return;
          shown = step;
          const joined = isArriving ? ease(now.arrival, 0, 0.54) : 1;
          const deep = mix(
            mix(0.7, first?.deep ?? 0.7, joined),
            second?.deep ?? 0.7,
            ease(part, 0, 1),
          );
          const starts = rests
            ? (letters[i] ?? []).map((one) => ({
                ...one,
                y: part === 0 ? 0 : floor,
              }))
            : (letters[i] ?? []);
          const [ball] = starts;
          const loose = isArriving
            ? 0
            : ease(part, 0, 0.4) * (1 - ease(part, 0.6, 1));
          flow(
            isArriving && ball
              ? arriving(ball, dots, now.arrival)
              : flowing(starts, letters[i + 1] ?? [], part),
            deep,
            {
              soft: mix(
                mix(first?.soft ?? 0.1, second?.soft ?? 0.1, ease(part, 0, 1)),
                0.32,
                loose,
              ),
              sticky: isArriving ? 0.4 * (1 - joined) : 0.3 * loose,
            },
          );
        },
      };
    },
  });
};

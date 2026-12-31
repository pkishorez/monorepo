import { blend, custom, type Hex } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { CAPITAL, type Drop, learn, liquid, widthOf } from './liquid.ts';
import type { Now } from './now.ts';
import { arc, ease, mix, pop, span } from './time.ts';

const MORPHS = [0.14, 0.86] as const;
const STAGGER = 0.4;
const MELT = 0.55;
const THIN = 0.18;
const HOP = 1.1;
const RISES = { from: 0.42, to: 0.9, wave: 0.45, deep: 3.4 } as const;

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

const tallOf = ({ text, wide, most = 9 }: Line) => {
  const total = [...text].reduce((sum, one) => sum + widthOf(one), 0);
  return Math.min((wide / total) * CAPITAL, most);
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
  const glide = ease(part, 0, 0.8);
  const lift = ease(part, 0, 0.42);
  return Array.from({ length: many }, (_, k) => {
    const [a, b] = [from, to].map(
      (all) => all[Math.floor((k * all.length) / many)],
    ) as [Letter, Letter];
    const along = k / (many - 1);
    const late = along * STAGGER;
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
      y: mix(a.y, b.y, lift) + HOP * arc(u) + ((whole - em) * CAPITAL) / 2,
    };
  });
};

const rising = (letters: readonly Letter[], part: number): readonly Drop[] =>
  letters.map(({ letter, em, x, y }, k) => {
    const late = (k / (letters.length - 1)) * RISES.wave;
    const up = pop(part, late, late + 1 - RISES.wave, 1.2);
    return {
      from: letter,
      to: letter,
      u: 0,
      em,
      x,
      y: y - RISES.deep * (1 - up),
    };
  });

export const titles = (
  now: Now,
  all: readonly Title[],
  glow: (t: number) => number,
) =>
  custom({
    size: [14, 4, 0.7],
    build: (workshop) => {
      const { shape, flow } = liquid({ step: 0.07, columns: 218, rows: 119 });
      const mesh = workshop.solid(shape, {
        rough: 1,
        glow: (t) => 0.12 + glow(t),
      });
      mesh.frustumCulled = false;
      const { value: colour } = (mesh.material as THREE.ShaderMaterial).uniforms
        .uColour as { readonly value: THREE.Color };
      const inks = all.map(() => new THREE.Color());
      let inked = Number.NaN;
      const ink = () => {
        if (now.night === inked) return;
        inked = now.night;
        all.forEach(({ colour: day, atNight }, i) =>
          inks[i]?.set(blend(day, atNight, ease(inked, 0.2, 0.8))),
        );
      };
      const letters = all.map(lettersOf);
      learn(all.flatMap(({ lines }) => lines.map(({ text }) => text)));
      let shown = Number.NaN;
      return {
        object: mesh,
        frame: (t) => {
          mesh.visible = t > RISES.from;
          if (!mesh.visible) return;
          const i = Math.min(all.length - 2, Math.max(0, Math.floor(t) - 1));
          const [from, to] = [all[i], all[i + 1]];
          if (!from || !to) return;
          const part = span(t, i + 1 + MORPHS[0], i + 1 + MORPHS[1]);
          const [first, second] = [from.lines[0], to.lines[0]];
          ink();
          colour.copy(inks[i]!).lerp(inks[i + 1]!, ease(part, 0.3, 0.8));
          mesh.position.z = mix(
            first?.z ?? 0,
            second?.z ?? 0,
            ease(part, 0, 0.35),
          );
          const risen = span(t, RISES.from, RISES.to);
          const step = i + part + risen;
          if (step === shown) return;
          shown = step;
          const loose = ease(part, 0, 0.4) * (1 - ease(part, 0.6, 1));
          const [starts = [], ends = []] = [letters[i], letters[i + 1]];
          flow(
            risen < 1 ? rising(starts, risen) : flowing(starts, ends, part),
            mix(first?.deep ?? 0.7, second?.deep ?? 0.7, ease(part, 0, 1)),
            { soft: mix(0.1, 0.32, loose), sticky: 0.3 * loose },
          );
        },
      };
    },
  });

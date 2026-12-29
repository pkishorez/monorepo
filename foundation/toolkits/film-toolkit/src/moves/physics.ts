import { clamp, smooth } from '../time/index.ts';

export const GRAVITY = 50;
export const STRETCH = 0.05;
export const SETTLES = 0.45;

const FULL_SPEED = 21;
const SPRING = 17;
const DAMPING = 0.5;
const SWING = SPRING * Math.sqrt(1 - DAMPING ** 2);
const FIRST_PEAK = 0.546;
const SLOWEST = 1;
const TOUCH = 0.08;

export const force = (speed: number) => clamp(speed / FULL_SPEED);

const fade = (s: number) => smooth((SETTLES - s) / 0.25);

export const give = (s: number) =>
  s <= 0
    ? 0
    : ((Math.exp(-DAMPING * SPRING * s) * Math.sin(SWING * s) * SPRING) /
        SWING /
        FIRST_PEAK) *
      fade(s);

export const springBack = (s: number, by: number) =>
  by *
  Math.exp(-DAMPING * SPRING * s) *
  (Math.cos(SWING * s) + ((DAMPING * SPRING) / SWING) * Math.sin(SWING * s)) *
  fade(s);

export interface Feel {
  readonly soft: number;
  readonly bounce?: number;
}

export interface Contact {
  readonly at: number;
  readonly speed: number;
}

export const landing = (
  speed: number,
  stretch: number,
  { soft, bounce = 0 }: Feel,
) => {
  const contacts: Contact[] = [{ at: 0, speed }];
  for (let [at, now] = [0, speed * bounce]; now > SLOWEST; now *= bounce) {
    at += TOUCH + (2 * now) / GRAVITY;
    contacts.push({ at, speed: now });
  }
  return {
    contacts,
    lasts: (contacts.at(-1)?.at ?? 0) + SETTLES,
    above: (s: number) => {
      const last = contacts.findLastIndex(({ at }) => s >= at);
      const [from, next] = [contacts[last], contacts[last + 1]];
      if (!from || !next) return 0;
      const now = Math.max(0, s - from.at - TOUCH);
      return next.speed * now - (GRAVITY * now * now) / 2;
    },
    flat: (s: number) =>
      springBack(s, stretch) +
      contacts.reduce((sum, { at, speed: now }, i) => {
        const pressed =
          i === contacts.length - 1
            ? give(s - at)
            : Math.sin(Math.PI * clamp((s - at) / TOUCH));
        return sum + soft * force(now) * pressed;
      }, 0),
  };
};

import { crowd, type Put } from '../../shared/index.ts';
import { CLOSE, farOf, grown, LAND } from './plan.ts';

type Crowd = Parameters<typeof crowd>[0];

export const spread =
  (put: Put, y = LAND) =>
  (name: string, { things, ...more }: Omit<Crowd, 'grown'>) => {
    const sorted = things.toSorted((a, b) => farOf(a) - farOf(b));
    const split = sorted.findIndex((thing) => farOf(thing) > CLOSE);
    const near = split < 0 ? sorted : sorted.slice(0, split);
    const far = split < 0 ? [] : sorted.slice(split);
    if (near.length)
      put(name, crowd({ ...more, grown, things: near }), () => ({ y }));
    if (far.length)
      put(
        `${name} far away`,
        crowd({ ...more, grown, things: far, shades: false }),
        () => ({ y }),
      );
  };

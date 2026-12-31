import { crowd, type Put } from '../../shared/index.ts';
import { bloom, CLOSE, farOf, grown, GROWING, LAND, SPRINGS } from './plan.ts';

type Crowd = Parameters<typeof crowd>[0];

export const spread =
  (put: Put, y = LAND) =>
  (
    name: string,
    {
      things,
      opens = false,
      ...more
    }: Omit<Crowd, 'grown' | 'during'> & { readonly opens?: boolean },
  ) => {
    const grows = opens
      ? { grown: bloom.at, during: SPRINGS }
      : { grown, during: GROWING };
    const sorted = things.toSorted((a, b) => farOf(a) - farOf(b));
    const split = sorted.findIndex((thing) => farOf(thing) > CLOSE);
    const near = split < 0 ? sorted : sorted.slice(0, split);
    const far = split < 0 ? [] : sorted.slice(split);
    if (near.length)
      put(name, crowd({ ...more, ...grows, things: near }), () => ({ y }));
    if (far.length)
      put(
        `${name} far away`,
        crowd({ ...more, ...grows, things: far, shades: false }),
        () => ({ y }),
      );
  };

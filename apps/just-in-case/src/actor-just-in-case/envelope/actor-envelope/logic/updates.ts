import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { EnvelopeShape } from './shared/index.ts';

export const init: InitOf<typeof EnvelopeShape> = ({ link }) => ({
  model: { link },
  state: { _tag: 'Opening' },
});

export const openingUpdates: UpdatesOf<typeof EnvelopeShape, 'Opening'> = {
  Found: ({ envelope }) => {
    if (envelope._tag === 'Sealed') {
      const { _tag, ...sealed } = envelope;
      return { state: { _tag: 'Sealed', ...sealed } };
    }
    const { _tag, ...opened } = envelope;
    return { state: { _tag: 'Open', ...opened } };
  },
  Missed: () => ({ state: { _tag: 'Missing' } }),
  Refused: ({ reason }) => ({ state: { _tag: 'Unreachable', reason } }),
};

export const sealedUpdates: UpdatesOf<typeof EnvelopeShape, 'Sealed'> = {
  TimeCame: () => ({ state: { _tag: 'Opening' } }),
};

export const unreachableUpdates: UpdatesOf<
  typeof EnvelopeShape,
  'Unreachable'
> = {
  RetryChosen: () => ({ state: { _tag: 'Opening' } }),
};

import { Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import type { SettingsShape } from './shared/index.ts';

export const workers: WorkersOf<typeof SettingsShape> = {
  asked: {
    each: ({ props }) => (props.asked > 0 ? [String(props.asked)] : []),
    run: (self) =>
      Effect.asVoid(self.send({ _tag: 'PlaceChosen', place: 'computers' })),
  },
};

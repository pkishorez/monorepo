import type { WorkersOf } from '@kestack/kabuki/types';

import type { MonoverseShape, Place } from './shared/index.js';

export const workers: WorkersOf<typeof MonoverseShape> = {
  follow: {
    each: ({ props }) => (props === undefined ? [] : [JSON.stringify(props)]),
    run: (self, place) =>
      self.send({ _tag: 'Followed', place: JSON.parse(place) as Place }),
  },
};

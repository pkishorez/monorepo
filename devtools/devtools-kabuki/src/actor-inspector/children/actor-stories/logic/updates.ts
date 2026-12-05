import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { play } from './commands.ts';
import { pathTo } from './shared/index.ts';
import type { StoriesShape } from './shared/index.ts';

export const init: InitOf<typeof StoriesShape> = () => ({
  model: {
    stories: null,
    playing: null,
    report: null,
    refusal: null,
    passed: {},
    open: [],
    detailed: false,
  },
});

export const updates: UpdatesOf<typeof StoriesShape> = {
  Listed: ({ stories }) => ({ model: { stories } }),
  Chosen: ({ id }, { model }) =>
    model.playing === null
      ? {
          model: {
            playing: id,
            report: null,
            refusal: null,
            open: pathTo(model.stories, id),
          },
          command: play({ id }),
        }
      : {},
  Detailed: ({ on }) => ({ model: { detailed: on } }),
  Toggled: ({ id }, { model }) => ({
    model: {
      open: model.open.includes(id)
        ? model.open.filter((each) => each !== id)
        : [...model.open, id],
    },
  }),
  Reported: ({ report }, { model }) => ({
    model: {
      playing: null,
      report,
      passed: { ...model.passed, [report.id]: report.ok },
    },
  }),
  Refused: ({ id, reason }, { model }) => ({
    model: {
      playing: null,
      refusal: { id, reason },
      passed: { ...model.passed, [id]: false },
    },
  }),
};

import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { control, play, startOver } from './commands.ts';
import type { WorldShape } from './shared/index.ts';

export const init: InitOf<typeof WorldShape> = () => ({
  model: {
    fakes: [],
    stories: [],
    at: null,
    open: [],
    telling: false,
    turned: [],
    playing: null,
    played: null,
    problem: null,
  },
});

const turnedIn = (all: ReadonlyArray<string>, one: string) =>
  all.includes(one) ? all.filter((each) => each !== one) : [...all, one];

export const updates: UpdatesOf<typeof WorldShape> = {
  Heard: ({ fakes }, { model }) =>
    fakes.length === 0 && model.fakes.length > 0 ? {} : { model: { fakes } },
  Listed: ({ stories }) => ({ model: { stories } }),
  Unfolded: ({ fake }, { model }) => ({
    model: { open: turnedIn(model.open, fake) },
  }),
  StoriesOpened: () => ({ model: { telling: true } }),
  StoriesClosed: () => ({ model: { telling: false } }),
  Turned: ({ id }, { model }) => ({
    model: { turned: turnedIn(model.turned, id) },
  }),
  Ran: (asked) => ({
    model: { at: asked.fake, problem: null },
    command: control({
      fake: asked.fake,
      control: asked.control,
      payload: asked.payload,
    }),
  }),
  Jumped: ({ id }, { model }) =>
    model.playing === null
      ? {
          model: {
            playing: id,
            played: null,
            at: null,
            problem: null,
          },
          command: play({ id }),
        }
      : {},
  StartedOver: () => ({
    model: { played: null, at: null, problem: null },
    command: startOver({}),
  }),
  Reported: ({ report }) => ({
    model: {
      playing: null,
      played: report.id,
      problem:
        report.failure === null
          ? null
          : `It stopped on the way: ${report.failure.reason}`,
    },
  }),
  Refused: ({ problem }) => ({ model: { problem, playing: null } }),
};

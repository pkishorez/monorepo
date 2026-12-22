import { View } from '@kestack/kabuki/react';
import { control, hearFakes, listScenes, play } from './effects.ts';
import { FakesShape } from './shape.ts';
import { Body } from './view/index.ts';

export const Fakes = FakesShape.build({
  init: () => ({
    model: {
      scenes: null,
      failures: {},
      problem: null,
      fakes: null,
      open: [],
      ranOn: null,
      refused: null,
    },
    state: { _tag: 'Fresh' },
  }),
  on: {
    Listed: ({ scenes }) => ({ model: { scenes } }),
    Heard: ({ fakes }, { model }) =>
      fakes.length === 0 && (model.fakes ?? []).length > 0
        ? {}
        : { model: { fakes } },
    Unfolded: ({ fake }, { model }) => ({
      model: {
        open: model.open.includes(fake)
          ? model.open.filter((each) => each !== fake)
          : [...model.open, fake],
      },
    }),
    Ran: (asked) => ({
      model: { ranOn: asked.fake, refused: null },
      command: control({
        fake: asked.fake,
        control: asked.control,
        payload: asked.payload,
      }),
    }),
    NotRun: ({ problem }) => ({ model: { refused: problem } }),
  },
  workers: {
    scenes: { run: listScenes },
    fakes: { run: hearFakes },
  },
  states: {
    Fresh: {
      on: {
        Played: ({ id }) => ({
          state: { _tag: 'Playing', id },
          model: { problem: null },
          command: play({ id }),
        }),
      },
    },
    Playing: {
      on: {
        Reported: ({ report: { id, failure } }, { model }) => ({
          state: { _tag: 'At', id },
          model: {
            failures: {
              ...Object.fromEntries(
                Object.entries(model.failures).filter(([one]) => one !== id),
              ),
              ...(failure === null ? {} : { [id]: failure.reason }),
            },
          },
        }),
        NotPlayed: ({ problem }) => ({
          state: { _tag: 'Fresh' },
          model: { problem },
        }),
      },
    },
    At: {
      on: {
        Played: ({ id }) => ({
          state: { _tag: 'Playing', id },
          model: { problem: null },
          command: play({ id }),
        }),
      },
    },
  },
});

export const FakesView = View.make(Fakes, (self) => <Body {...self} />);

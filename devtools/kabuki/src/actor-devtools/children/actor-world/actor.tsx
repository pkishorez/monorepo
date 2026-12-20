import { View } from '@kestack/kabuki/react';
import { control, hearFakes, listScenes, play, startOver } from './effects.ts';
import { WorldShape } from './shape.ts';
import { Body } from './view/index.ts';

const turnedIn = (all: ReadonlyArray<string>, one: string) =>
  all.includes(one) ? all.filter((each) => each !== one) : [...all, one];

export const World = WorldShape.build({
  init: () => ({
    model: {
      fakes: [],
      scenes: [],
      at: null,
      open: [],
      telling: false,
      turned: [],
      playing: null,
      played: null,
      results: {},
      problem: null,
    },
  }),
  on: {
    Heard: ({ fakes }, { model }) =>
      fakes.length === 0 && model.fakes.length > 0 ? {} : { model: { fakes } },
    Listed: ({ scenes }) => ({ model: { scenes } }),
    Unfolded: ({ fake }, { model }) => ({
      model: { open: turnedIn(model.open, fake) },
    }),
    ScenesOpened: () => ({ model: { telling: true } }),
    ScenesClosed: () => ({ model: { telling: false } }),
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
    Reported: ({ report }, { model }) => ({
      model: {
        playing: null,
        played: report.id,
        results: {
          ...model.results,
          [report.id]: {
            ok: report.ok,
            reason: report.failure?.reason ?? null,
          },
        },
      },
    }),
    Refused: ({ problem }) => ({ model: { problem, playing: null } }),
  },
  workers: {
    fakes: { while: ({ props }) => props.awake, run: hearFakes },
    scenes: { while: ({ props }) => props.awake, run: listScenes },
  },
});

export const WorldView = View.make(World, (self) => <Body {...self} />);

import { Flow } from '@kestack/kabuki/fake';
import { View } from '@kestack/kabuki/react';
import type { InstanceOf } from '@kestack/kabuki/types';
import { check, keepSound, playStory, readSound, setSpeed } from './effects.ts';
import { FlowsShape } from './shape.ts';
import { canGoOnWith, isStep, markPlaying, flowStory } from './shared/index.ts';
import { Body } from './view/index.ts';

type Data = InstanceOf<typeof FlowsShape>;

const unmarked = { _tag: 'Marked', mark: { _tag: 'Nothing' } } as const;

const FRESH = { report: null, refused: null, isAdding: false, isSpread: false };

interface Going {
  readonly run: number;
  readonly isPaused: boolean;
}

const START: Going = { run: 0, isPaused: false };

const startPlaying = (self: Data, from: number, going: Going) => {
  const state = { _tag: 'Playing' as const, ...going, from, at: null };
  return {
    state,
    model: FRESH,
    emit: [
      ...(self.props.isCard ? [] : [{ _tag: 'Acted' as const }]),
      markPlaying({ ...self, state }),
    ],
  };
};

const goTo = (self: Data, to: number, going: Going) => {
  if (!isStep(self, to)) return {};
  const { speed, isSpread } = self.model;
  return {
    ...startPlaying(self, to, going),
    model: {
      ...FRESH,
      isSpread,
      speed: speed === 'instant' ? 1 : speed,
    },
  };
};

const paced = (
  { state }: Pick<InstanceOf<typeof FlowsShape, 'Playing'>, 'state'>,
  speed: number,
  isPaused: boolean,
) => ({
  state: {
    ...state,
    isPaused,
    ...(state.at === null && { run: 1 - state.run }),
  },
  ...(state.at !== null && {
    command: setSpeed({ speed: isPaused ? 0 : speed }),
  }),
});

export const Flows = FlowsShape.build({
  init: () => ({
    model: {
      story: [],
      speed: 1,
      hasSound: false,
      folds: {},
      results: {},
      ...FRESH,
    },
    state: { _tag: 'Idle' },
  }),
  on: {
    Folded: ({ id, isOpen }, { model }) => ({
      model: { folds: { ...model.folds, [id]: isOpen } },
    }),
    Spread: ({ isSpread }) => ({ model: { isSpread } }),
    Widened: () => ({ emit: { _tag: 'Widened' } }),
    SoundKnown: ({ isOn }) => ({ model: { hasSound: isOn } }),
    SoundTurned: ({ isOn }) => ({
      model: { hasSound: isOn },
      command: keepSound({ isOn }),
    }),
  },
  workers: {
    sound: { each: () => ['kept'], run: readSound },
  },
  states: {
    Idle: {
      on: {
        Added: ({ id }, self) =>
          canGoOnWith(self, id)
            ? {
                model: {
                  ...FRESH,
                  story: [...self.model.story, id],
                  isAdding: self.model.isAdding,
                },
              }
            : {},
        AddingTurned: ({ isAdding }) => ({ model: { isAdding } }),
        Left: () => ({ model: { story: [], ...FRESH } }),
        FlowOpened: ({ id }, self) => {
          const report = self.model.results[id];
          const story = flowStory(self, id);
          return {
            model:
              report?.ok === false
                ? { ...FRESH, story, report, isSpread: true }
                : { ...FRESH, story },
          };
        },
        SpeedPicked: ({ speed }) => ({ model: { speed } }),
        Played: (_, self) =>
          self.model.story.length === 0 ? {} : startPlaying(self, 0, START),
        Sought: ({ to }, self) => goTo(self, to, START),
        Stopped: () => ({ model: FRESH }),
        GroupPlayed: ({ id }, self) => {
          const [first, ...next] = Flow.under(self.props.listed, id);
          return first === undefined
            ? {}
            : {
                state: { _tag: 'Checking', id: first, next },
                model: { results: {}, refused: null },
                command: check({ id: first, story: flowStory(self, first) }),
              };
        },
      },
    },
    Playing: {
      on: {
        Reached: ({ at }, self) => {
          const state = { ...self.state, at };
          return { state, emit: markPlaying({ ...self, state }) };
        },
        Sought: ({ to }, self) =>
          goTo(self, to, {
            run: 1 - self.state.run,
            isPaused: self.state.isPaused,
          }),
        SpeedPicked: ({ speed }, self) =>
          speed === 'instant' || self.model.speed === 'instant'
            ? {}
            : {
                model: { speed },
                ...(!self.state.isPaused && paced(self, speed, false)),
              },
        Paused: (_, self) =>
          self.model.speed === 'instant'
            ? {}
            : paced(self, self.model.speed, true),
        Resumed: (_, self) =>
          self.model.speed === 'instant'
            ? {}
            : paced(self, self.model.speed, false),
        Stopped: () => ({
          state: { _tag: 'Idle' },
          model: FRESH,
          emit: unmarked,
        }),
        Ended: ({ report }) => ({
          state: { _tag: 'Idle' },
          model: { report },
          emit: report.ok ? unmarked : [unmarked, { _tag: 'Failed' }],
        }),
        Refused: ({ why }) => ({
          state: { _tag: 'Idle' },
          model: { ...FRESH, refused: why },
          emit: [unmarked, { _tag: 'Failed' }],
        }),
      },
      workers: {
        story: { each: ({ state }) => [`${state.run}`], run: playStory },
      },
    },
    Checking: {
      on: {
        Checked: ({ id, report }, self) => {
          const [first, ...next] = self.state.next;
          return {
            model: { results: { ...self.model.results, [id]: report } },
            ...(first === undefined
              ? { state: { _tag: 'Idle' as const } }
              : {
                  state: { ...self.state, id: first, next },
                  command: check({ id: first, story: flowStory(self, first) }),
                }),
          };
        },
        Stopped: (_, { state }) => ({ state: { ...state, next: [] } }),
      },
    },
  },
});

export const FlowsView = View.make(Flows, (self) => <Body {...self} />);

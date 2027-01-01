import { Flow } from '@kestack/kabuki/fake';
import { View } from '@kestack/kabuki/react';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  check,
  keepSeen,
  keepSound,
  listFlows,
  playStory,
  readNotes,
  readSound,
  setSpeed,
} from './effects.ts';
import { NO_NOTED_FLOWS } from '../../../server/rpc/session/contract/index.ts';
import { FlowsShape } from './shape.ts';
import { canGoOnWith, isStep, markPlaying, flowStory } from './shared/index.ts';
import { Body } from './view/index.ts';

type Data = InstanceOf<typeof FlowsShape>;

const unmarked = { _tag: 'Marked', mark: { _tag: 'Nothing' } } as const;

const NOTHING = { flows: [] };

const FRESH = { report: null, isAdding: false, isSpread: false };

const NO_STORY = { ...FRESH, story: [], isOwn: false };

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
    emit: markPlaying({ ...self, state }),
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
      listed: null,
      notes: NO_NOTED_FLOWS,
      seen: [],
      speed: 1,
      hasSound: false,
      folds: {},
      results: {},
      ...NO_STORY,
    },
    state: { _tag: 'Idle' },
  }),
  on: {
    Folded: ({ id, isOpen }, { model }) => ({
      model: { folds: { ...model.folds, [id]: isOpen } },
    }),
    Spread: ({ isSpread }) => ({ model: { isSpread } }),
    FlowsListed: ({ listed }) => ({ model: { listed } }),
    NotesRead: ({ notes, seen }) => ({ model: { notes, seen } }),
    Ticked: ({ id, isSeen }, { model }) => {
      const { flagged } = model.notes;
      if (flagged === null) return {};
      const others = model.seen.filter((one) => one !== id);
      const seen = isSeen ? [...others, id] : others;
      return {
        model: { seen },
        command: keepSeen({ flaggedAt: flagged.at, flows: seen }),
      };
    },
    SoundKnown: ({ isOn }) => ({ model: { hasSound: isOn } }),
    SoundTurned: ({ isOn }) => ({
      model: { hasSound: isOn },
      command: keepSound({ isOn }),
    }),
  },
  workers: {
    listed: { run: listFlows },
    notes: { run: readNotes },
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
                  isOwn: true,
                },
              }
            : {},
        AddingTurned: ({ isAdding }) => ({ model: { isAdding } }),
        Left: () => ({ model: NO_STORY }),
        FlowOpened: ({ id }, self) => {
          const story = flowStory(self, id);
          if (story.length === 0) return {};
          const model = { ...self.model, ...NO_STORY, story };
          const report = self.model.results[id];
          if (report?.ok === false)
            return { model: { ...model, report, isSpread: true } };
          const playing = startPlaying({ ...self, model }, 0, START);
          return { ...playing, model };
        },
        SpeedPicked: ({ speed }) => ({ model: { speed } }),
        Played: (_, self) =>
          self.model.story.length === 0 ? {} : startPlaying(self, 0, START),
        Sought: ({ to }, self) => goTo(self, to, START),
        Stopped: () => ({ model: FRESH }),
        GroupPlayed: ({ id }, self) => {
          const [first, ...next] = Flow.under(self.model.listed ?? NOTHING, id);
          return first === undefined
            ? {}
            : {
                state: { _tag: 'Checking', id: first, next },
                model: { results: {} },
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
        Left: () => ({
          state: { _tag: 'Idle' },
          model: NO_STORY,
          emit: unmarked,
        }),
        Ended: ({ report }) => ({
          state: { _tag: 'Idle' },
          model: { report },
          emit: unmarked,
        }),
        Refused: ({ why }, { model, state }) => ({
          state: { _tag: 'Idle' },
          model: {
            report: {
              ok: false,
              steps: [],
              failure: {
                step: state.at?.step ?? state.from,
                act: null,
                reason: why,
              },
            },
            isSpread: model.isSpread,
          },
          emit: unmarked,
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

import { View } from '@kestack/kabuki/react';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { FlowReport } from '../../../server/rpc/session/contract/index.ts';
import {
  keepSeen,
  keepSound,
  listFlows,
  playStory,
  readNotes,
  readSound,
  rest,
  setSpeed,
} from './effects.ts';
import { FlowsShape } from './shape.ts';
import {
  canGoOnWith,
  firstIn,
  hasPassed,
  flowOfRow,
  flowStory,
  isFlagged,
  isGroup,
  isStep,
  listOfRow,
  markPlaying,
  nextFlow,
} from './shared/index.ts';
import { Body } from './view/index.ts';

type Data = InstanceOf<typeof FlowsShape>;

const unmarked = { _tag: 'Marked', mark: { _tag: 'Nothing' } } as const;

const started = { _tag: 'Started' } as const;

const FRESH = { report: null, isAdding: false };

const NO_STORY = {
  ...FRESH,
  story: [],
  flow: null,
  within: null,
  isAutoplay: false,
};

interface Going {
  readonly run: number;
  readonly isPaused: boolean;
}

const START: Going = { run: 0, isPaused: false };

const startPlaying = (self: Data, from: number, going: Going) => {
  const state = { _tag: 'Playing' as const, ...going, from, at: null };
  return { state, model: FRESH, emit: markPlaying({ ...self, state }) };
};

const byPerson = <Playing extends ReturnType<typeof startPlaying>>(
  playing: Playing,
) => ({ ...playing, emit: [playing.emit, started] });

const goTo = (self: Data, to: number, going: Going) => {
  if (!isStep(self, to)) return {};
  const { speed } = self.model;
  return byPerson({
    ...startPlaying(self, to, going),
    model: { ...FRESH, speed: speed === 'instant' ? 1 : speed },
  });
};

const playFlow = (
  self: Data,
  opened: {
    readonly flow: string;
    readonly within: string | null;
    readonly isAutoplay: boolean;
  },
  run: number,
) => {
  const model = {
    ...self.model,
    ...FRESH,
    ...opened,
    story: flowStory(self, opened.flow),
  };
  return {
    ...startPlaying({ ...self, model }, 0, { run, isPaused: false }),
    model,
  };
};

const playNext = (self: Data, run: number) => {
  const next = nextFlow(self);
  const { within, isAutoplay } = self.model;
  return next === null
    ? null
    : playFlow(self, { flow: next.id, within, isAutoplay }, run);
};

const ticking = (self: Data, id: string, isSeen: boolean) => {
  const { notes, seen } = self.model;
  if (!notes?.flagged) return {};
  const others = seen.filter((one) => one !== id);
  const flows = isSeen ? [...others, id] : others;
  return {
    model: { seen: flows },
    command: keepSeen({ flaggedAt: notes.flagged.at, flows }),
  };
};

const ending = (self: Data, report: FlowReport) => {
  const { flow, speed, results } = self.model;
  const isWatched =
    flow !== null && report.ok && speed !== 'instant' && isFlagged(self, flow);
  const ticked = isWatched ? ticking(self, flow, true) : {};
  return {
    ...ticked,
    state: { _tag: 'Idle' as const },
    model: {
      ...ticked.model,
      report,
      ...(flow !== null && { results: { ...results, [flow]: report } }),
    },
    emit: {
      _tag: 'Marked' as const,
      mark: { _tag: 'Ended' as const, isOk: report.ok },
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
      notes: null,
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
    FlowsListed: ({ listed }) => ({ model: { listed } }),
    NotesRead: ({ notes, seen }) => ({ model: { notes, seen } }),
    Ticked: ({ id, isSeen }, self) => ticking(self, flowOfRow(id), isSeen),
    AutoplayTurned: ({ isOn }) => ({ model: { isAutoplay: isOn } }),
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
                  flow: null,
                  within: null,
                  isAutoplay: false,
                },
              }
            : {},
        AddingTurned: ({ isAdding }) => ({ model: { isAdding } }),
        Left: () => ({ model: NO_STORY }),
        FlowOpened: ({ id }, self) => {
          const flow = flowOfRow(id);
          const story = flowStory(self, flow);
          return story.length === 0
            ? {}
            : {
                model: {
                  ...NO_STORY,
                  flow,
                  story,
                  within: listOfRow(id),
                  report: self.model.results[flow] ?? null,
                },
              };
        },
        PickPlayed: ({ id }, self) => {
          const flow = firstIn(self, id);
          if (flow === undefined) return {};
          const isAutoplay = isGroup(self, id);
          const within = isAutoplay ? id : listOfRow(id);
          return byPerson(playFlow(self, { flow, within, isAutoplay }, 0));
        },
        NextPlayed: (_, self) => {
          const playing = playNext(self, 0);
          return playing === null ? {} : byPerson(playing);
        },
        Rested: (_, self) => playNext(self, 0) ?? {},
        SpeedPicked: ({ speed }) => ({ model: { speed } }),
        Played: (_, self) => goTo(self, 0, START),
        Sought: ({ to }, self) => goTo(self, to, START),
      },
      workers: {
        rest: {
          each: (self) =>
            self.model.isAutoplay && hasPassed(self) && nextFlow(self) !== null
              ? [`${self.model.flow}`]
              : [],
          run: rest,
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
            : { ...paced(self, self.model.speed, false), emit: started },
        NextPlayed: (_, self) => {
          const playing = playNext(self, 1 - self.state.run);
          return playing === null ? {} : byPerson(playing);
        },
        Left: () => ({
          state: { _tag: 'Idle' },
          model: NO_STORY,
          emit: unmarked,
        }),
        Ended: ({ report }, self) => ending(self, report),
        Refused: ({ why }, self) =>
          ending(self, {
            ok: false,
            steps: [],
            failure: {
              step: self.state.at?.step ?? self.state.from,
              act: null,
              reason: why,
            },
          }),
      },
      workers: {
        story: { each: ({ state }) => [`${state.run}`], run: playStory },
      },
    },
  },
});

export const FlowsView = View.make(Flows, (self) => <Body {...self} />);

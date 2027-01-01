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
  currentStep,
  firstIn,
  goingOn,
  hasNextState,
  flowOfRow,
  flowStory,
  isComponent,
  isFlagged,
  isGroup,
  isPreparing,
  isResting,
  isSeenThrough,
  statesStood,
  isStep,
  isStill,
  listOfRow,
  markPlaying,
  nextFlow,
  playedFrom,
  statesPace,
  tabOf,
} from './shared/index.ts';
import { Body, Strip } from './view/index.ts';

type Data = InstanceOf<typeof FlowsShape>;

const unmarked = { _tag: 'Marked', mark: { _tag: 'Nothing' } } as const;

const started = { _tag: 'Started' } as const;

const FRESH = { report: null, isAdding: false };

const NO_STORY = {
  ...FRESH,
  story: [],
  flow: null,
  within: null,
  stood: [],
  isAutoplay: false,
};

interface Going {
  readonly run: number;
  readonly isPaused: boolean;
}

const START: Going = { run: 0, isPaused: false };

const startPlaying = (self: Data, at: number, going: Going) => {
  const state = {
    _tag: 'Playing' as const,
    ...going,
    ...playedFrom(self, at),
    at: null,
  };
  return { state, model: FRESH, emit: markPlaying({ ...self, state }) };
};

const byPerson = <Playing extends ReturnType<typeof startPlaying>>(
  playing: Playing,
) => ({
  ...playing,
  emit:
    playing.state.stops.length > 0 ? [playing.emit] : [playing.emit, started],
});

const goTo = (self: Data, to: number, going: Going) => {
  if (!isStep(self, to)) return {};
  if (isComponent(self)) {
    const playing = startPlaying(self, to, going);
    return { ...playing, model: { ...FRESH, isAutoplay: false } };
  }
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
    stood: [],
    tab: tabOf(self, opened.flow),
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

const goOn = (self: InstanceOf<typeof FlowsShape, 'Playing'>) => {
  const run = 1 - self.state.run;
  if (!hasNextState(self)) return playNext(self, run);
  if (!isStill(self))
    return startPlaying(self, currentStep(self) + 1, { run, isPaused: false });
  const state = goingOn(self);
  return {
    state,
    emit: markPlaying({ ...self, state }),
    command: setSpeed({ speed: statesPace(self) }),
  };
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

const seenThrough = (self: Data, flow: string) => {
  const ticked = isFlagged(self, flow) ? ticking(self, flow, true) : {};
  const passed: FlowReport = { ok: true, steps: [], failure: null };
  return {
    ...ticked,
    model: {
      ...ticked.model,
      results: { ...self.model.results, [flow]: passed },
    },
  };
};

const paced = (
  self: InstanceOf<typeof FlowsShape, 'Playing'>,
  speed: number,
  isPaused: boolean,
) => ({
  state: {
    ...self.state,
    isPaused,
    ...(isPreparing(self) && { run: 1 - self.state.run }),
  },
  ...(!isPreparing(self) && {
    command: setSpeed({ speed: isPaused ? 0 : speed }),
  }),
});

const replayed = (self: InstanceOf<typeof FlowsShape, 'Playing'>) =>
  startPlaying(self, currentStep(self), {
    run: 1 - self.state.run,
    isPaused: false,
  });

const statesAtSpeed = (
  self: InstanceOf<typeof FlowsShape, 'Playing'>,
  speed: number,
) => {
  if (isPreparing(self)) {
    const again = replayed(self);
    return { ...again, model: { ...again.model, speed } };
  }
  return {
    model: { speed },
    ...(!isStill(self) && { command: setSpeed({ speed }) }),
  };
};

export const Flows = FlowsShape.build({
  init: () => ({
    model: {
      listed: null,
      notes: null,
      seen: [],
      speed: 1,
      hasSound: false,
      tab: 'flows',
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
    rest: {
      each: (self) =>
        isResting(self) ? [`${self.model.flow}/${currentStep(self)}`] : [],
      run: rest,
    },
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
        TabPicked: ({ tab }) => ({ model: { ...NO_STORY, tab } }),
        Left: () => ({ model: NO_STORY }),
        FlowOpened: ({ id }, self) => {
          const flow = flowOfRow(id);
          const story = flowStory(self, flow);
          return story.length === 0
            ? {}
            : {
                model: {
                  ...NO_STORY,
                  tab: tabOf(self, flow),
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
          const isAll = isGroup(self, id);
          const isAutoplay = isAll || tabOf(self, flow) === 'states';
          const within = isAll ? id : listOfRow(id);
          return byPerson(playFlow(self, { flow, within, isAutoplay }, 0));
        },
        NextPlayed: (_, self) => {
          const playing = playNext(self, 0);
          return playing === null ? {} : byPerson(playing);
        },
        Rested: (_, self) => playNext(self, 0) ?? {},
        SpeedPicked: ({ speed }) => ({ model: { speed } }),
        Played: (_, self) =>
          isComponent(self)
            ? {
                ...startPlaying(self, 0, START),
                model: { ...FRESH, isAutoplay: true },
              }
            : goTo(self, 0, START),
        Sought: ({ to }, self) => goTo(self, to, START),
      },
    },
    Playing: {
      on: {
        Reached: ({ at }, self) => {
          const state = { ...self.state, at };
          const now = { ...self, state };
          const { flow } = self.model;
          const through =
            flow !== null && isSeenThrough(now) ? seenThrough(now, flow) : null;
          return {
            ...through,
            model: { ...through?.model, stood: statesStood(now) },
            state,
            emit: markPlaying(now),
          };
        },
        Sought: ({ to }, self) =>
          goTo(self, to, {
            run: 1 - self.state.run,
            isPaused: self.state.isPaused,
          }),
        Played: (_, self) => (isComponent(self) ? replayed(self) : {}),
        SpeedPicked: ({ speed }, self) => {
          if (speed === 'instant') return {};
          if (isComponent(self)) return statesAtSpeed(self, speed);
          if (self.model.speed === 'instant') return {};
          return {
            model: { speed },
            ...(!self.state.isPaused && paced(self, speed, false)),
          };
        },
        Paused: (_, self) =>
          isComponent(self) || self.model.speed === 'instant'
            ? {}
            : paced(self, self.model.speed, true),
        Resumed: (_, self) =>
          isComponent(self) || self.model.speed === 'instant'
            ? {}
            : { ...paced(self, self.model.speed, false), emit: started },
        NextPlayed: (_, self) => {
          if (isComponent(self)) return goOn(self) ?? {};
          const playing = playNext(self, 1 - self.state.run);
          return playing === null ? {} : byPerson(playing);
        },
        Rested: (_, self) => (isComponent(self) ? (goOn(self) ?? {}) : {}),
        Stopped: () => ({
          state: { _tag: 'Idle' },
          model: { isAutoplay: false },
          emit: unmarked,
        }),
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

export const StripView = View.make(Flows, (self) => <Strip {...self} />);

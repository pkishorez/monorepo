import { View } from '@kestack/kabuki/react';
import type { InstanceOf } from '@kestack/kabuki/types';
import { hasReached } from '../../../server/rpc/session/contract/index.ts';
import type {
  FlowPlace,
  FlowReport,
  FlowSpeed,
} from '../../../server/rpc/session/contract/index.ts';
import {
  keepSeen,
  keepSound,
  listFlows,
  playStory,
  readNotes,
  readSound,
  rest,
  setSpeed,
  startOver,
} from './effects.ts';
import { FlowsShape } from './shape.ts';
import {
  canGoOnWith,
  currentStep,
  isPlace,
  firstIn,
  flowOfRow,
  flowStory,
  isComponent,
  isFlagged,
  isGroup,
  isPreparing,
  isResting,
  listOfRow,
  markPlaying,
  nextFlow,
  placeAfter,
  placeBefore,
  tabOf,
} from './shared/index.ts';
import { Body, Small } from './view/index.ts';

type Data = InstanceOf<typeof FlowsShape>;

type Playing = InstanceOf<typeof FlowsShape, 'Playing'>;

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

const upNext = ({ state }: Playing): Going => ({
  run: 1 - state.run,
  isPaused: false,
});

const BEGINNING: FlowPlace = { step: 0, act: 0 };

const startPlaying = (self: Data, { step, act }: FlowPlace, going: Going) => {
  const state = {
    _tag: 'Playing' as const,
    ...going,
    from: step,
    fromAct: act,
    until: null,
    at: null,
  };
  return { state, model: FRESH, emit: markPlaying({ ...self, state }) };
};

const byPerson = <Started extends ReturnType<typeof startPlaying>>(
  playing: Started,
) => ({ ...playing, emit: [playing.emit, started] });

const watched = (speed: FlowSpeed) => (speed === 'instant' ? 1 : speed);

const goTo = (self: Data, to: FlowPlace, going: Going) => {
  if (!isPlace(self, to)) return {};
  return byPerson({
    ...startPlaying(self, to, going),
    model: { ...FRESH, speed: watched(self.model.speed) },
  });
};

const goBack = (self: Data, run: number) => {
  const to = placeBefore(self);
  return to === null ? {} : goTo(self, to, { run, isPaused: true });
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
    tab: tabOf(self, opened.flow),
    story: flowStory(self, opened.flow),
  };
  return {
    ...startPlaying({ ...self, model }, BEGINNING, { run, isPaused: false }),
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

const nextByPerson = (self: Data, run: number) => {
  const playing = isComponent(self) ? null : playNext(self, run);
  return playing === null ? {} : byPerson(playing);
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

const remembered = (self: Data, report: FlowReport) => {
  const { flow, speed, results, seen } = self.model;
  if (flow === null) return { model: {} };
  const isWatched = report.ok && speed !== 'instant' && isFlagged(self, flow);
  const ticked =
    isWatched && !seen.includes(flow) ? ticking(self, flow, true) : {};
  return {
    ...ticked,
    model: { ...ticked.model, results: { ...results, [flow]: report } },
  };
};

const ending = (self: Data, report: FlowReport) => {
  const kept = remembered(self, report);
  return {
    ...kept,
    ...(isComponent(self) && { command: startOver() }),
    state: { _tag: 'Idle' as const },
    model: { ...kept.model, report },
    emit: {
      _tag: 'Marked' as const,
      mark: { _tag: 'Ended' as const, isOk: report.ok },
    },
  };
};

const stopping = <Model extends object>(self: Data, model: Model) => ({
  state: { _tag: 'Idle' as const },
  model,
  emit: unmarked,
  ...(isComponent(self) && { command: startOver() }),
});

const shownAgain = (self: Playing, report: FlowReport) => {
  const again = startPlaying(self, BEGINNING, upNext(self));
  const kept = self.state.from === 0 ? remembered(self, report) : { model: {} };
  return { ...again, ...kept, model: { ...again.model, ...kept.model } };
};

const paced = (
  self: Playing,
  speed: number,
  isPaused: boolean,
  until: FlowPlace | null = null,
) => ({
  state: {
    ...self.state,
    isPaused,
    until,
    ...(isPreparing(self) && { run: 1 - self.state.run }),
  },
  ...(!isPreparing(self) && {
    command: setSpeed({
      speed: isPaused ? 0 : speed,
      ...(until !== null && { until }),
    }),
  }),
});

const nextState = (self: Data, run: number) =>
  goTo(self, placeAfter(self) ?? BEGINNING, { run, isPaused: true });

const goForward = (self: Playing) => {
  const { speed } = self.model;
  if (isComponent(self)) return nextState(self, 1 - self.state.run);
  return speed === 'instant'
    ? {}
    : { ...paced(self, speed, false, placeAfter(self)), emit: started };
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
      isListed: false,
      isHappyOnly: false,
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
    HappyTurned: ({ isOn }) => ({ model: { isHappyOnly: isOn } }),
    ListTurned: ({ isOn }) => ({ model: { isListed: isOn } }),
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
          const isAutoplay = isGroup(self, id);
          const within = isAutoplay ? id : listOfRow(id);
          const playing = playFlow(self, { flow, within, isAutoplay }, 0);
          const { model } = playing;
          const speed =
            model.tab === 'states' ? watched(model.speed) : model.speed;
          return byPerson({ ...playing, model: { ...model, speed } });
        },
        NextPlayed: (_, self) => nextByPerson(self, 0),
        Rested: (_, self) => playNext(self, 0) ?? {},
        SpeedPicked: ({ speed }) => ({ model: { speed } }),
        Played: (_, self) => goTo(self, BEGINNING, START),
        Sought: ({ to, act = 0 }, self) =>
          goTo(
            self,
            { step: to, act },
            { run: 0, isPaused: isComponent(self) },
          ),
        WentBack: (_, self) => goBack(self, 0),
        WentForward: (_, self) => (isComponent(self) ? nextState(self, 0) : {}),
      },
    },
    Playing: {
      on: {
        Reached: ({ at }, self) => {
          const { until } = self.state;
          const isThere = until !== null && hasReached(at, until);
          const state = {
            ...self.state,
            at,
            ...(isThere && { isPaused: true, until: null }),
          };
          return { state, emit: markPlaying({ ...self, state }) };
        },
        Sought: ({ to, act = 0 }, self) =>
          goTo(
            self,
            { step: to, act },
            {
              run: 1 - self.state.run,
              isPaused: isComponent(self) || self.state.isPaused,
            },
          ),
        WentBack: (_, self) => goBack(self, 1 - self.state.run),
        WentForward: (_, self) => goForward(self),
        SpeedPicked: ({ speed }, self) =>
          speed === 'instant' || self.model.speed === 'instant'
            ? {}
            : {
                model: { speed },
                ...(!self.state.isPaused &&
                  paced(self, speed, false, self.state.until)),
              },
        Paused: (_, self) =>
          self.model.speed === 'instant'
            ? {}
            : paced(self, self.model.speed, true),
        Resumed: (_, self) => {
          const { speed } = self.model;
          if (speed === 'instant') return {};
          return isComponent(self)
            ? goTo(self, placeAfter(self) ?? BEGINNING, upNext(self))
            : { ...paced(self, speed, false), emit: started };
        },
        NextPlayed: (_, self) => nextByPerson(self, 1 - self.state.run),
        Left: (_, self) => stopping(self, NO_STORY),
        Stopped: (_, self) => stopping(self, FRESH),
        Ended: ({ report }, self) =>
          isComponent(self) && report.ok
            ? shownAgain(self, report)
            : ending(self, report),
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

export const SmallView = View.make(Flows, (self) => <Small {...self} />);

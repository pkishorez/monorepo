import { compatibilityMessage } from '@kestack/connect-contracts/compatibility';
import { Effect } from 'effect';
import { Actor } from '@kestack/kabuki';
import type { InstanceOf } from '@kestack/kabuki/types';
import { Agents } from './children/actor-agents/index.ts';
import { Apps } from './children/actor-apps/index.ts';
import { Assistant } from './children/actor-assistant/index.ts';
import {
  checkIn,
  checkWithCloud,
  meetCloud,
  meetLauncher,
  openTunnel,
} from './effects.ts';
import { ServerShape } from './shape.ts';
import type { CheckIn, Pace } from './shape.ts';
import {
  isCheckingIn,
  metParts,
  namedComputers,
  statusSaid,
  waitAfter,
} from './shared/index.ts';

const afterMeeting = (model: InstanceOf<typeof ServerShape>['model']) => {
  if (model.cloud === null || model.launcher === null)
    return { model } as const;
  const tooOld = metParts(model).find(
    ({ compatibility }) => compatibility !== 'compatible',
  );
  return {
    model,
    state:
      tooOld === undefined
        ? ({ _tag: 'Connecting', tries: 0, why: null } as const)
        : ({
            _tag: 'Outdated',
            why: compatibilityMessage('Connect', tooOld),
          } as const),
  };
};

const MINUTE = 60 * 1000;
const SOMETIMES = 5 * MINUTE;

const nextCheckIn = ({ number }: CheckIn, after: number): CheckIn => ({
  number: number + 1,
  after,
  tries: 0,
});

const triedAgain = ({ number, tries }: CheckIn, pace: Pace): CheckIn => {
  const now = waitAfter(pace, tries) === pace.longest ? tries : tries + 1;
  return { number: number + 1, after: waitAfter(pace, now), tries: now };
};

export const Server = ServerShape.build({
  init: (input) => ({
    model: {
      ...input,
      cloud: null,
      launcher: null,
      tunnel: 0,
      wanted: null,
      computers: [],
      told: null,
      checkIn: { number: 0, after: 0, tries: 0 },
      asked: 0,
      tries: { cloud: 0, launcher: 0, check: 0 },
    },
    state: { _tag: 'Starting' },
  }),
  on: {
    NotCheckedIn: (_, { model }) => ({
      model: { checkIn: triedAgain(model.checkIn, model.pace) },
    }),
    CheckAsked: (_, { model }) => ({
      model: {
        checkIn: nextCheckIn(model.checkIn, 0),
        asked: model.asked + 1,
      },
    }),
    CheckInAsked: (_, { model }) =>
      isCheckingIn(model)
        ? {}
        : { model: { checkIn: nextCheckIn(model.checkIn, 0) } },
    CheckedWithCloud: (_, { model: { tries } }) => ({
      model: { tries: { ...tries, check: 0 } },
    }),
    CheckFailed: (_, { model: { tries } }) => ({
      model: { tries: { ...tries, check: tries.check + 1 } },
    }),
  },
  operations: {
    checkWithCloud: (self) => Effect.asVoid(self.send({ _tag: 'CheckAsked' })),
    checkIn: (self) =>
      Effect.gen(function* () {
        yield* self.send({ _tag: 'CheckInAsked' });
        yield* self.until(({ model }) => !isCheckingIn(model));
      }),
  },
  children: {
    agents: Actor.child(Agents),
    assistant: Actor.child(Assistant, {
      input: ({ model }) => ({ connect: model.connect }),
      props: ({ model }) => ({ computers: namedComputers(model) }),
    }),
    apps: Actor.child(Apps, {
      while: ({ state }) => state._tag !== 'Stopping',
      input: ({ model }) => ({ connect: model.connect, pace: model.pace }),
      props: ({ model }) => ({ wanted: model.wanted }),
    }),
  },
  workers: {
    tunnel: {
      each: ({ model, state }) =>
        state._tag === 'Connecting' || state._tag === 'Online'
          ? [`${model.tunnel}`]
          : [],
      run: openTunnel,
    },
    checkIn: {
      each: ({ model, state }) =>
        state._tag === 'Starting'
          ? []
          : [`${statusSaid({ model, state })}#${model.checkIn.number}`],
      run: checkIn,
    },
    check: {
      each: ({ model, state }) =>
        state._tag === 'Outdated' || state._tag === 'Stopping'
          ? [`${state._tag}#${model.asked}#${model.tries.check}`]
          : state._tag !== 'Starting' && model.asked > 0
            ? [`Asked#${model.asked}#${model.tries.check}`]
            : [],
      run: checkWithCloud,
    },
  },
  states: {
    Starting: {
      on: {
        CloudReached: ({ part }, { model }) =>
          afterMeeting({ ...model, cloud: part }),
        CloudNotReached: (_, { model: { tries } }) => ({
          model: { tries: { ...tries, cloud: tries.cloud + 1 } },
        }),
        LauncherReached: ({ part }, { model }) =>
          afterMeeting({ ...model, launcher: part }),
        LauncherNotReached: (_, { model: { tries } }) => ({
          model: { tries: { ...tries, launcher: tries.launcher + 1 } },
        }),
      },
      workers: {
        cloud: {
          each: ({ model }) =>
            model.cloud === null ? [`${model.tries.cloud}`] : [],
          run: meetCloud,
        },
        launcher: {
          each: ({ model }) =>
            model.launcher === null ? [`${model.tries.launcher}`] : [],
          run: meetLauncher,
        },
      },
    },
    Outdated: {
      on: {
        CheckedIn: ({ told, wanted, computers }, { model }) => ({
          model: {
            told,
            wanted,
            computers,
            checkIn: nextCheckIn(model.checkIn, SOMETIMES),
          },
        }),
        UpdateAsked: ({ told }, { model }) => ({
          model: {
            told,
            checkIn: nextCheckIn(model.checkIn, SOMETIMES),
            asked: model.asked + 1,
          },
        }),
        StopAsked: ({ why }, { model }) => ({
          model: { checkIn: nextCheckIn(model.checkIn, MINUTE) },
          state: { _tag: 'Stopping', why },
        }),
      },
    },
    Connecting: {
      on: {
        CheckedIn: ({ told, wanted, computers }, { model }) => ({
          model: {
            told,
            wanted,
            computers,
            checkIn: nextCheckIn(model.checkIn, SOMETIMES),
          },
        }),
        UpdateAsked: ({ told }, { model }) => ({
          model: {
            told,
            checkIn: nextCheckIn(model.checkIn, SOMETIMES),
            asked: model.asked + 1,
          },
        }),
        StopAsked: ({ why }, { model }) => ({
          model: { checkIn: nextCheckIn(model.checkIn, MINUTE) },
          state: { _tag: 'Stopping', why },
        }),
        TunnelOpened: ({ address }) => ({ state: { _tag: 'Online', address } }),
        TunnelFailed: ({ why }, { model, state }) => ({
          model: { tunnel: model.tunnel + 1 },
          state: { _tag: 'Connecting', tries: state.tries + 1, why },
        }),
      },
    },
    Online: {
      on: {
        CheckedIn: ({ told, wanted, computers }, { model }) => ({
          model: {
            told,
            wanted,
            computers,
            checkIn: nextCheckIn(model.checkIn, SOMETIMES),
          },
        }),
        UpdateAsked: ({ told }, { model }) => ({
          model: {
            told,
            checkIn: nextCheckIn(model.checkIn, SOMETIMES),
            asked: model.asked + 1,
          },
        }),
        StopAsked: ({ why }, { model }) => ({
          model: { checkIn: nextCheckIn(model.checkIn, MINUTE) },
          state: { _tag: 'Stopping', why },
        }),
        TunnelClosed: ({ why }, { model }) => ({
          model: { tunnel: model.tunnel + 1 },
          state: { _tag: 'Connecting', tries: 1, why },
        }),
      },
    },
    Stopping: {
      on: {
        CheckedIn: ({ wanted, computers }, { model }) =>
          afterMeeting({
            ...model,
            wanted,
            computers,
            told: null,
            checkIn: nextCheckIn(model.checkIn, 0),
          }),
        UpdateAsked: (_, { model }) =>
          afterMeeting({
            ...model,
            told: null,
            checkIn: nextCheckIn(model.checkIn, 0),
          }),
        StopAsked: ({ why }, { model }) => ({
          model: { checkIn: nextCheckIn(model.checkIn, MINUTE) },
          state: { _tag: 'Stopping', why },
        }),
      },
    },
  },
});

import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { FlowPlace } from '../../../server/rpc/session/contract/index.ts';
import { AGAIN } from '../../../server/rpc/contract/index.ts';
import { FlowNotes } from '../../../services/flow-notes/contract/index.ts';
import { KabukiSession } from '../../../services/kabuki-session/contract/index.ts';
import type { FlowsShape } from './shape.ts';

type Self = SelfOf<typeof FlowsShape>;

const AWAY = 'The app did not answer.';

export const listFlows = (self: Self) =>
  Effect.flatMap(KabukiSession, (session) => session.flows()).pipe(
    Effect.flatMap((listed) => self.send({ _tag: 'FlowsListed', listed })),
    Effect.retry(AGAIN),
    Effect.ignore,
  );

export const readNotes = (self: Self) =>
  Effect.gen(function* () {
    const kept = yield* FlowNotes;
    const notes = yield* kept.read;
    const seen =
      notes.flagged === null ? [] : yield* kept.seen(notes.flagged.at);
    yield* self.send({ _tag: 'NotesRead', notes, seen });
  });

export const keepSeen = Command.make('keepSeen', {
  args: Schema.Struct({
    flaggedAt: Schema.Number,
    flows: Schema.Array(Schema.String),
  }),
  run: (asked) => Effect.flatMap(FlowNotes, (kept) => kept.keepSeen(asked)),
});

export const playStory = (self: Self) => {
  const refused = (why: string) => self.send({ _tag: 'Refused', why });
  return Effect.gen(function* () {
    const { model, state } = yield* self.get;
    if (state._tag !== 'Playing') return;
    const { story, speed } = model;
    const { from, fromAct, until, isPaused } = state;
    const session = yield* KabukiSession;
    yield* Stream.runForEach(
      session.playFlow({
        story,
        speed: isPaused ? 0 : speed,
        from,
        fromAct,
        ...(until !== null && { until }),
      }),
      (news) => {
        switch (news._tag) {
          case 'At':
            return self.send({ _tag: 'Reached', at: news.at });
          case 'Ended':
            return self.send({ _tag: 'Ended', report: news.report });
          case 'Heard':
            return Effect.void;
        }
      },
    );
  }).pipe(
    Effect.catchTags({
      FlowRefused: ({ reason }) => refused(reason),
      RpcClientError: () => refused(AWAY),
    }),
    Effect.catchDefect(() => refused(AWAY)),
  );
};

export const readSound = (self: Self) =>
  Effect.gen(function* () {
    const session = yield* KabukiSession;
    const isOn = yield* session.flowSound();
    yield* self.send({ _tag: 'SoundKnown', isOn });
  }).pipe(Effect.ignoreCause);

export const keepSound = Command.make('keepSound', {
  args: Schema.Struct({ isOn: Schema.Boolean }),
  run: (asked) =>
    Effect.flatMap(KabukiSession, (session) =>
      session.setFlowSound(asked),
    ).pipe(Effect.ignoreCause),
});

export const startOver = Command.make('startOver', {
  run: () =>
    Effect.flatMap(KabukiSession, (session) => session.startOver()).pipe(
      Effect.ignoreCause,
    ),
});

export const setSpeed = Command.make('setSpeed', {
  args: Schema.Struct({
    speed: Schema.Number,
    until: Schema.optionalKey(FlowPlace),
  }),
  run: (asked) =>
    Effect.flatMap(KabukiSession, (session) =>
      session.setFlowSpeed(asked),
    ).pipe(Effect.ignore),
});

const REST = '1500 millis';

export const rest = (self: Self) =>
  Effect.andThen(Effect.sleep(REST), self.send({ _tag: 'Rested' }));

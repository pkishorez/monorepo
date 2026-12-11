import {
  Clock,
  type Duration,
  Effect,
  Layer,
  type Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import { Plugin } from '@kestack/connect-plugin/server';
import { Memory } from '@kestack/std-toolkit/db/memory';
import type { ApprovalRow, BotRow, SessionRow } from '../actions.ts';
import { BotPlugin } from '../plugin.ts';
import { botServer } from '../server/serve.ts';
import { fakeHarness } from '../server/services/harness/fake/index.ts';
import type { Cloud } from '../server/services/upstream/fake/index.ts';
import {
  CLOUD,
  cloudStore,
  fakeUpstream,
} from '../server/services/upstream/fake/index.ts';
import { botTable, type SessionStored } from '../tables.ts';
import {
  entriesAfter,
  putEntry,
  putSession,
  sessionNow,
} from '../server/actor-bot/logic/shared/index.ts';
import { layer as ids } from '../server/services/ids/real/index.ts';

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(
    Effect.scoped(effect).pipe(Effect.provide(TestClock.layer())),
  );

const tick = Effect.promise(() => new Promise((ready) => setImmediate(ready)));

const passUntil = (done: () => boolean, step: Duration.Input = '10 millis') =>
  Effect.gen(function* () {
    for (let tries = 0; tries < 2_000 && !done(); tries++) {
      yield* TestClock.adjust(step);
      yield* tick;
    }
    expect(done()).toBe(true);
  });

const world = Effect.gen(function* () {
  const cloud = yield* SubscriptionRef.make<typeof Cloud.Type>(CLOUD);
  const table = Memory.bind(botTable);
  const held = yield* SubscriptionRef.make(false);
  return { cloud, table, held };
});

type World = Effect.Success<typeof world>;

const plugin = ({ cloud, table, held }: World) =>
  Effect.gen(function* () {
    const tested = yield* Plugin.test(
      BotPlugin,
      botServer(
        Layer.mergeAll(
          fakeHarness(undefined, SubscriptionRef.changes(held)),
          fakeUpstream(cloudStore(cloud)),
          table.layer,
          ids,
        ),
      ),
    );
    const bots: Array<ReadonlyArray<BotRow>> = [[]];
    const sessions: Array<ReadonlyArray<SessionRow>> = [[]];
    const approvals: Array<ReadonlyArray<ApprovalRow>> = [[]];
    const follow = <A>(into: Array<A>, stream: Stream.Stream<A, unknown>) =>
      Effect.forkScoped(
        Stream.runForEach(stream, (rows) =>
          Effect.sync(() => void into.push(rows)),
        ),
      );
    yield* follow(bots, tested.client.watch_bots());
    yield* follow(sessions, tested.client.watch_sessions());
    yield* follow(approvals, tested.client.watch_approvals());
    yield* tick;
    return {
      client: tested.client,
      bots: () => bots.at(-1)!,
      sessions: () => sessions.at(-1)!,
      approvals: () => approvals.at(-1)!,
    };
  });

const callsOf = (cloud: World['cloud'], tool: string) =>
  Effect.map(SubscriptionRef.get(cloud), ({ calls }) =>
    calls.filter(
      (call: (typeof Cloud.Type)['calls'][number]) => call.tool === tool,
    ),
  );

const REMOVE_CATS = 'video__remove_video({"id":"v-cats"})';

const ASKING = [{ plugin: 'video', computers: ['mini'], ask: true }];

const bot = (
  instructions: string,
  schedule: { days: number[]; time: string } | null = null,
) => ({
  id: null,
  name: 'Tidy videos',
  instructions,
  model: 'haiku',
  apps: ASKING,
  web: { search: false, fetch: false },
  schedule,
});

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

const at = (day: number, time: string) =>
  new Date(`2026-12-${day}T${time}:00`).getTime();

describe('the Bot Plugin server', () => {
  it('starts a scheduled bot on time, waits for approval across a restart, then makes the call once and finishes', () =>
    run(
      Effect.gen(function* () {
        yield* TestClock.setTime(at(14, '08:55'));
        const both = yield* world;
        const first = yield* Effect.scoped(
          Effect.gen(function* () {
            const live = yield* plugin(both);
            yield* live.client.save_bot(
              bot(REMOVE_CATS, { days: EVERY_DAY, time: '09:00' }),
            );
            yield* TestClock.adjust('4 minutes');
            yield* tick;
            expect(live.sessions()).toEqual([]);
            yield* passUntil(
              () => live.sessions()[0]?.state === 'waiting',
              '1 second',
            );
            expect(yield* Clock.currentTimeMillis).toBeGreaterThanOrEqual(
              at(14, '09:00'),
            );
            expect(yield* Clock.currentTimeMillis).toBeLessThan(
              at(14, '09:01'),
            );
            expect(live.sessions()[0]).toMatchObject({ startedBy: 'schedule' });
            expect(live.approvals()).toHaveLength(1);
            expect(live.approvals()[0]).toMatchObject({
              tool: 'video__remove_video',
              app: 'Video',
              computerName: 'Mac mini',
              state: 'waiting',
            });
            return live.approvals()[0]!;
          }),
        );
        expect(yield* callsOf(both.cloud, 'video__remove_video')).toEqual([]);
        const again = yield* plugin(both);
        yield* passUntil(() => again.approvals().length === 1);
        expect(again.sessions()[0]?.state).toBe('waiting');
        yield* again.client.answer({ approval: first.id, approve: true });
        yield* passUntil(() => again.sessions()[0]?.state === 'done');
        const calls = yield* callsOf(both.cloud, 'video__remove_video');
        expect(calls).toHaveLength(1);
        expect(calls[0]).toMatchObject({
          computer: 'mini',
          args: '{"id":"v-cats"}',
        });
        const { videos } = yield* SubscriptionRef.get(both.cloud);
        expect(
          videos.map((video: { readonly id: string }) => video.id),
        ).not.toContain('v-cats');
        yield* passUntil(() => again.approvals()[0]?.state === 'told');
        const messages = yield* Stream.runHead(
          again.client.messages({ session: again.sessions()[0]!.id }),
        );
        const notices =
          messages._tag === 'Some'
            ? messages.value.flatMap((message) => message.parts)
            : [];
        expect(notices).toContainEqual({
          type: 'notice',
          text: 'Started on its schedule.',
        });
        expect(notices).toContainEqual({
          type: 'notice',
          text: 'You approved: remove video in Video on Mac mini. Done.',
        });
        yield* TestClock.adjust('1 hour');
        yield* tick;
        expect(yield* callsOf(both.cloud, 'video__remove_video')).toHaveLength(
          1,
        );
      }),
    ));

  it('stops a session that waits for approval and keeps it stopped', () =>
    run(
      Effect.gen(function* () {
        yield* TestClock.setTime(at(14, '10:00'));
        const both = yield* world;
        const live = yield* plugin(both);
        const saved = yield* live.client.save_bot(bot('Look after my videos.'));
        const started = yield* live.client.run_bot({
          bot: saved.id,
          message: REMOVE_CATS,
        });
        yield* passUntil(() => live.sessions()[0]?.state === 'waiting');
        const stopped = yield* live.client.stop_session({
          session: started.id,
        });
        expect(stopped.state).toBe('stopped');
        yield* passUntil(() => live.sessions()[0]?.state === 'stopped');
        yield* TestClock.adjust('1 minute');
        yield* tick;
        expect(live.sessions()[0]?.state).toBe('stopped');
        expect(live.approvals()[0]).toMatchObject({ state: 'told' });
        expect(yield* callsOf(both.cloud, 'video__remove_video')).toEqual([]);
      }),
    ));

  it('carries on without the call when the person declines', () =>
    run(
      Effect.gen(function* () {
        yield* TestClock.setTime(at(14, '10:00'));
        const both = yield* world;
        const live = yield* plugin(both);
        const saved = yield* live.client.save_bot(bot('Look after my videos.'));
        yield* live.client.run_bot({ bot: saved.id, message: REMOVE_CATS });
        yield* passUntil(() => live.sessions()[0]?.state === 'waiting');
        yield* live.client.answer({
          approval: live.approvals()[0]!.id,
          approve: false,
        });
        yield* passUntil(() => live.sessions()[0]?.state === 'done');
        expect(yield* callsOf(both.cloud, 'video__remove_video')).toEqual([]);
        expect(live.approvals()[0]).toMatchObject({ state: 'told' });
        const answered = yield* Effect.flip(
          live.client.answer({
            approval: live.approvals()[0]!.id,
            approve: true,
          }),
        );
        expect(answered).toMatchObject({ _tag: 'AlreadyAnswered' });
      }),
    ));

  it('runs a missed schedule once after waking', () =>
    run(
      Effect.gen(function* () {
        yield* TestClock.setTime(at(14, '08:00'));
        const both = yield* world;
        yield* Effect.scoped(
          Effect.gen(function* () {
            const live = yield* plugin(both);
            yield* live.client.save_bot(
              bot('Say hello.', { days: EVERY_DAY, time: '09:00' }),
            );
          }),
        );
        yield* TestClock.adjust('50 hours');
        const live = yield* plugin(both);
        yield* passUntil(
          () =>
            live.sessions().length > 0 &&
            live.sessions().every((one) => one.state === 'done'),
        );
        yield* TestClock.adjust('30 seconds');
        yield* tick;
        expect(live.sessions()).toHaveLength(1);
        expect(live.sessions()[0]).toMatchObject({ startedBy: 'schedule' });
        expect(live.bots()[0]?.nextRun).toBe(at(17, '09:00'));
      }),
    ));

  it('carries on once the turn ends when the person approved while it still ran', () =>
    run(
      Effect.gen(function* () {
        yield* TestClock.setTime(at(14, '10:00'));
        const both = yield* world;
        const live = yield* plugin(both);
        const saved = yield* live.client.save_bot(bot('Look after my videos.'));
        yield* SubscriptionRef.set(both.held, true);
        yield* live.client.run_bot({ bot: saved.id, message: REMOVE_CATS });
        yield* passUntil(() => live.approvals().length === 1);
        expect(live.sessions()[0]?.state).toBe('running');
        yield* live.client.answer({
          approval: live.approvals()[0]!.id,
          approve: true,
        });
        yield* tick;
        expect(yield* callsOf(both.cloud, 'video__remove_video')).toEqual([]);
        yield* SubscriptionRef.set(both.held, false);
        yield* passUntil(() => live.approvals()[0]?.state === 'told');
        yield* passUntil(() => live.sessions()[0]?.state === 'done');
        expect(yield* callsOf(both.cloud, 'video__remove_video')).toHaveLength(
          1,
        );
      }),
    ));

  it('asks again for the same call in a later turn, and never repeats the approved one', () =>
    run(
      Effect.gen(function* () {
        yield* TestClock.setTime(at(14, '10:00'));
        const both = yield* world;
        const live = yield* plugin(both);
        const saved = yield* live.client.save_bot(bot('Look after my videos.'));
        const { id: session } = yield* live.client.run_bot({
          bot: saved.id,
          message: REMOVE_CATS,
        });
        yield* passUntil(() => live.sessions()[0]?.state === 'waiting');
        yield* live.client.answer({
          approval: live.approvals()[0]!.id,
          approve: true,
        });
        yield* passUntil(() => live.sessions()[0]?.state === 'done');
        yield* live.client.send_message({ session, text: 'Thanks.' });
        yield* passUntil(() => live.sessions()[0]?.state === 'running');
        yield* passUntil(() => live.sessions()[0]?.state === 'done');
        yield* live.client.send_message({ session, text: REMOVE_CATS });
        yield* passUntil(() => live.sessions()[0]?.state === 'waiting');
        expect(yield* callsOf(both.cloud, 'video__remove_video')).toHaveLength(
          1,
        );
        expect(live.approvals()).toHaveLength(2);
      }),
    ));

  it('stops while it runs, though a call waits for approval, and drops that call', () =>
    run(
      Effect.gen(function* () {
        yield* TestClock.setTime(at(14, '10:00'));
        const both = yield* world;
        const live = yield* plugin(both);
        const saved = yield* live.client.save_bot(bot('Look after my videos.'));
        yield* SubscriptionRef.set(both.held, true);
        const { id: session } = yield* live.client.run_bot({
          bot: saved.id,
          message: REMOVE_CATS,
        });
        yield* passUntil(() => live.approvals().length === 1);
        const stopped = yield* live.client.stop_session({ session });
        expect(stopped.state).toBe('stopped');
        yield* passUntil(() => live.approvals()[0]?.state === 'told');
        yield* TestClock.adjust('1 minute');
        yield* tick;
        expect(live.sessions()[0]?.state).toBe('stopped');
        expect(yield* callsOf(both.cloud, 'video__remove_video')).toEqual([]);
      }),
    ));

  it('goes on after a stop that kept an entry but not its count, and takes another message', () =>
    run(
      Effect.gen(function* () {
        yield* TestClock.setTime(at(14, '10:00'));
        const both = yield* world;
        const session: SessionStored = {
          id: 's-cut',
          bot: 'b-cut',
          title: 'Cut off',
          state: 'running',
          startedBy: 'message',
          turn: 1,
          native: null,
          next: null,
          error: null,
          last: 'Working…',
          entries: 1,
          createdAt: 1,
          updatedAt: 1,
        };
        const entry = (id: string) => ({
          id,
          session: session.id,
          kind: 'bot' as const,
          at: 1,
          data: JSON.stringify({ type: 'note', text: id }),
        });
        yield* Effect.gen(function* () {
          yield* botTable.entities.bots.insert({
            ...bot('Say hello.'),
            id: session.bot,
            harness: 'claude',
            ranFor: 0,
            createdAt: 0,
          });
          yield* putSession(session);
          yield* putEntry(entry('000000000'));
          yield* putEntry(entry('000000001'));
        }).pipe(Effect.provide(both.table.layer));
        const live = yield* plugin(both);
        yield* passUntil(() => live.sessions()[0]?.state === 'stopped');
        yield* live.client.send_message({
          session: session.id,
          text: 'Carry on.',
        });
        yield* passUntil(() => live.sessions()[0]?.state === 'done');
        const { stored, count } = yield* Effect.gen(function* () {
          const rows = yield* entriesAfter(session.id, -1);
          const now = yield* sessionNow(session.id);
          return { stored: rows, count: now?.entries };
        }).pipe(Effect.provide(both.table.layer));
        expect(stored.length).toBe(count);
        expect(new Set(stored.map(({ id }) => id)).size).toBe(count);
      }),
    ));

  it('says what it wants to change by its name, not its id', () =>
    run(
      Effect.gen(function* () {
        yield* TestClock.setTime(at(14, '10:00'));
        const both = yield* world;
        const live = yield* plugin(both);
        const saved = yield* live.client.save_bot(bot('Look after my videos.'));
        yield* live.client.run_bot({
          bot: saved.id,
          message: `video__list_videos({}) ${REMOVE_CATS}`,
        });
        yield* passUntil(() => live.sessions()[0]?.state === 'waiting');
        expect(live.approvals()[0]).toMatchObject({ about: 'Cats being cats' });
        expect(live.sessions()[0]?.last).toBe(
          'Remove video “Cats being cats” in Video?',
        );
      }),
    ));
});

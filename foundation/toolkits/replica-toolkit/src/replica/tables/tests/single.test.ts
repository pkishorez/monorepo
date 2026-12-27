import { Actor, Runtime } from '@kestack/kabuki';
import {
  Context,
  Effect,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import { ReplicaStorage } from '../../../contract/index.js';
import { ReplicaMemory } from '../../../storage/memory.js';
import { Replica } from '../../../index.js';
import type { ReplicaResult } from '../../../index.js';
import { Sync } from '../index.js';
import {
  AccountGroup,
  Task,
  eventually,
  live,
  run,
  timed,
} from './fixtures.js';
import { mount } from './fixtures.js';

const Profile = Schema.Struct({ name: Schema.String, plan: Schema.String });

describe('a Single', () => {
  it('keeps its staleTime across a fresh runtime, from the saved checkedAt', () =>
    timed(
      Effect.gen(function* () {
        let fetches = 0;
        const CurrentProfile = Replica.single('profile', {
          group: AccountGroup,
          schema: Profile,
          fetch: ({ account }) =>
            Effect.sync(() => {
              fetches += 1;
              return { name: `${account} #${fetches}`, plan: 'free' };
            }),
          staleTime: '5 minutes',
        });
        const shared = ReplicaMemory.shared();
        const tab = () =>
          CurrentProfile.layer.pipe(Layer.provideMerge(shared.layer()));
        const first = yield* Effect.scoped(
          Effect.flatMap(Layer.build(tab()), (context) =>
            CurrentProfile.effect
              .snapshot({ account: 'a1' })
              .pipe(Effect.provideContext(context)),
          ),
        );
        expect(first).toMatchObject({
          _tag: 'Success',
          value: { name: 'a1 #1' },
          stale: false,
        });
        yield* TestClock.adjust('1 minute');
        const again = yield* Effect.scoped(
          Effect.flatMap(Layer.build(tab()), (context) =>
            CurrentProfile.effect
              .snapshot({ account: 'a1' })
              .pipe(Effect.provideContext(context)),
          ),
        );
        expect(again).toMatchObject({
          _tag: 'Success',
          value: { name: 'a1 #1' },
          stale: false,
        });
        expect(fetches).toBe(1);
        yield* TestClock.adjust('5 minutes');
        const later = yield* Effect.scoped(
          Effect.flatMap(Layer.build(tab()), (context) =>
            CurrentProfile.effect
              .snapshot({ account: 'a1' })
              .pipe(Effect.provideContext(context)),
          ),
        );
        expect(later).toMatchObject({
          _tag: 'Success',
          value: { name: 'a1 #2' },
        });
        expect(fetches).toBe(2);
      }),
    ));

  it('keys one row per args, and fails with the last value kept', () =>
    run(
      Effect.gen(function* () {
        let failing = false;
        const Billing = Replica.single('billing', {
          group: AccountGroup,
          args: Schema.Struct({ month: Schema.String }),
          schema: Profile,
          persist: false,
          fetch: ({ account, month }) =>
            failing
              ? Effect.fail(new Error('down'))
              : Effect.succeed({ name: `${account}/${month}`, plan: 'pro' }),
        });
        const context = yield* Layer.build(
          Billing.layer.pipe(Layer.provideMerge(ReplicaMemory.layer())),
        );
        yield* Effect.gen(function* () {
          const jan = yield* Billing.effect.snapshot({
            account: 'a',
            month: 'jan',
          });
          const feb = yield* Billing.effect.snapshot({
            account: 'a',
            month: 'feb',
          });
          expect(jan).toMatchObject({ value: { name: 'a/jan' } });
          expect(feb).toMatchObject({ value: { name: 'a/feb' } });
          const billing = yield* Billing;
          const all = yield* live<any>(billing.group({ account: 'a' }));
          yield* eventually(() => expect(all.toArray).toHaveLength(2));
          failing = true;
          const failure = yield* Effect.scoped(
            Effect.gen(function* () {
              const mounted = yield* mount(
                billing.at({ account: 'a', month: 'jan' }),
              );
              yield* mounted.refresh;
              return yield* Billing.effect
                .stream({ account: 'a', month: 'jan' })
                .pipe(
                  Stream.filter((result) => result._tag === 'Failure'),
                  Stream.runHead,
                );
            }),
          );
          expect(failure).toMatchObject({
            _tag: 'Some',
            value: {
              _tag: 'Failure',
              error: { _tag: 'ReplicaSyncError', message: 'down' },
              value: { name: 'a/jan' },
            },
          });
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('is read by a Kabuki Actor through .data and .read', () =>
    run(
      Effect.gen(function* () {
        const CurrentProfile = Replica.single('profile', {
          group: AccountGroup,
          schema: Profile,
          fetch: ({ account }) =>
            Effect.succeed({ name: account, plan: 'team' }),
        });
        const Panel = Actor.define('Panel', {
          requires: Replica.requires(CurrentProfile),
          model: { account: Schema.String },
          data: { profile: CurrentProfile.data },
        });
        const PanelLive = Panel.build({
          init: () => ({ model: { account: 'acct-9' } }),
          data: {
            profile: CurrentProfile.read(({ model }) => ({
              account: model.account,
            })),
          },
        });
        const app = yield* Runtime.scoped(PanelLive, {
          layer: CurrentProfile.layer.pipe(
            Layer.provideMerge(ReplicaMemory.layer()),
          ),
        });
        yield* eventually(() =>
          expect(app.root.data.profile).toMatchObject({
            status: 'ready',
            value: { _tag: 'Success', value: { name: 'acct-9', plan: 'team' } },
          }),
        );
      }),
    ));
});

describe('several tabs', () => {
  it('elect one syncer per partition, and every tab sees the writes', () =>
    run(
      Effect.gen(function* () {
        let fetches = 0;
        const Tasks = Replica.collection('tasks', {
          schema: Task,
          id: 'id',
          sync: () =>
            Sync.snapshot({
              fetch: () =>
                Effect.sync(() => {
                  fetches += 1;
                  return [
                    {
                      id: 'a',
                      projectId: 'p',
                      assigneeId: 'u',
                      title: 'A',
                      updatedAt: 1,
                    },
                  ];
                }),
            }),
        });
        const shared = ReplicaMemory.shared();
        const first = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(shared.layer())),
        );
        const second = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(shared.layer())),
        );
        const open = (context: typeof first) =>
          Effect.flatMap(Tasks, (tasks) =>
            Effect.map(mount(tasks.at()), (mounted) => ({
              tasks,
              mounted,
            })),
          ).pipe(Effect.provideContext(context));
        const one = yield* open(first);
        yield* eventually(() =>
          expect(one.mounted.current().synced).toBe(true),
        );
        yield* Effect.sleep('3 millis');
        const two = yield* open(second);
        yield* eventually(() => expect(two.tasks.at().size).toBe(1));
        expect(two.mounted.parts[0]!.status.get().following).toBe(true);
        yield* eventually(() =>
          expect(two.mounted.current().fetching).toBe(false),
        );
        expect(fetches).toBe(2);
        yield* Tasks.effect
          .upsert([
            {
              id: 'b',
              projectId: 'p',
              assigneeId: 'u',
              title: 'B',
              updatedAt: 2,
            },
          ])
          .pipe(Effect.provideContext(first));
        yield* eventually(() => expect(two.tasks.at().size).toBe(2));
        yield* two.mounted.refresh;
        yield* eventually(() => expect(fetches).toBe(3));
      }),
    ));

  it('fetches before a snapshot or prefetch takes a stale value from disk', () =>
    run(
      Effect.gen(function* () {
        const shared = ReplicaMemory.shared();
        const slow = () =>
          Layer.effect(
            ReplicaStorage,
            Effect.map(ReplicaStorage, (storage) => ({
              ...storage,
              open: (spec: Parameters<typeof storage.open>[0]) =>
                Effect.map(storage.open(spec), (table) => ({
                  ...table,
                  meta: (key: string) =>
                    Effect.delay(table.meta(key), '5 millis'),
                })),
            })),
          ).pipe(Layer.provide(shared.layer()));
        let fetches = 0;
        const Name = Replica.single('name', {
          schema: Schema.Struct({ name: Schema.String }),
          fetch: () => Effect.sync(() => ({ name: `n${++fetches}` })),
        });
        const tab = () =>
          Layer.build(Name.layer.pipe(Layer.provideMerge(slow())));
        const first = yield* tab();
        expect(
          yield* Name.effect.snapshot({}).pipe(Effect.provideContext(first)),
        ).toMatchObject({ value: { name: 'n1' }, stale: false });
        yield* Effect.sleep('5 millis');
        const second = yield* tab();
        expect(
          yield* Name.effect.snapshot({}).pipe(Effect.provideContext(second)),
        ).toMatchObject({ value: { name: 'n2' }, stale: false });
        yield* Effect.sleep('5 millis');
        const third = yield* tab();
        yield* Name.effect.prefetch({}).pipe(Effect.provideContext(third));
        expect(fetches).toBe(3);
      }),
    ));

  it('gives the answer to a new fetch as the latest value, while a reader holds the old one', () =>
    run(
      Effect.gen(function* () {
        let name = 'old';
        const Name = Replica.single('name', {
          schema: Schema.Struct({ name: Schema.String }),
          fetch: () =>
            Effect.delay(
              Effect.sync(() => ({ name })),
              '20 millis',
            ),
        });
        const context = yield* Layer.build(
          Name.layer.pipe(Layer.provideMerge(ReplicaMemory.layer())),
        );
        yield* Effect.gen(function* () {
          yield* Effect.forkScoped(Stream.runDrain(Name.effect.stream({})));
          expect(yield* Name.effect.snapshot({})).toMatchObject({
            value: { name: 'old' },
          });
          name = 'new';
          expect(yield* Name.effect.latest({})).toMatchObject({
            value: { name: 'new' },
          });
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('clears a Single kept only in memory in every tab when a group is cleared', () =>
    run(
      Effect.gen(function* () {
        const Memo = Replica.single('memo', {
          group: AccountGroup,
          schema: Profile,
          persist: false,
          staleTime: '1 hour',
          fetch: ({ account }) =>
            Effect.succeed({ name: account, plan: 'free' }),
        });
        const shared = ReplicaMemory.shared();
        const tab = () =>
          Layer.build(Memo.layer.pipe(Layer.provideMerge(shared.layer())));
        const first = yield* tab();
        const second = yield* tab();
        const view = yield* Effect.gen(function* () {
          yield* Memo.effect.prefetch({ account: 'a' });
          const memo = yield* Memo;
          return yield* live<any>(memo.at({ account: 'a' }).cachedOnly());
        }).pipe(Effect.provideContext(second));
        expect(view.toArray).toHaveLength(1);
        yield* AccountGroup.effect
          .clear({ account: 'a' })
          .pipe(Effect.provideContext(first));
        yield* eventually(() => expect(view.toArray).toHaveLength(0));
      }),
    ));

  it('removes its value when fetch returns one marked deleted', () =>
    run(
      Effect.gen(function* () {
        let gone = false;
        const Flag = Replica.single('flag', {
          schema: Schema.Struct({ name: Schema.String, gone: Schema.Boolean }),
          deleted: (value) => value.gone,
          fetch: () => Effect.sync(() => ({ name: 'f', gone })),
        });
        const context = yield* Layer.build(
          Flag.layer.pipe(Layer.provideMerge(ReplicaMemory.layer())),
        );
        yield* Effect.gen(function* () {
          const flag = yield* Flag;
          const view = yield* live<any>(flag.at({}));
          yield* eventually(() => expect(view.toArray).toHaveLength(1));
          gone = true;
          yield* Flag.effect.refresh({});
          yield* eventually(() => expect(view.toArray).toHaveLength(0));
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('lets another tab sync while its own gate is closed, and shows what that tab saved', () =>
    run(
      Effect.gen(function* () {
        class Verified extends Context.Service<
          Verified,
          SubscriptionRef.SubscriptionRef<boolean>
        >()('test/Verified') {}
        let opens = 0;
        const Listing = Replica.single('listing', {
          group: AccountGroup,
          schema: Profile,
          gate: () =>
            Stream.unwrap(Effect.map(Verified, SubscriptionRef.changes)),
          sync: ({ account }) =>
            Sync.snapshot<typeof Profile.Type>({
              subscribe: () => {
                opens += 1;
                return Stream.concat(
                  Stream.make([{ name: `${account} #${opens}`, plan: 'free' }]),
                  Stream.never,
                );
              },
            }),
        });
        const shared = ReplicaMemory.shared();
        const tab = (verified: boolean) =>
          Effect.gen(function* () {
            const gate = yield* SubscriptionRef.make(verified);
            const context = yield* Layer.build(
              Listing.layer.pipe(
                Layer.provideMerge(shared.layer()),
                Layer.provide(Layer.succeed(Verified, gate)),
              ),
            );
            const seen: Array<ReplicaResult<typeof Profile.Type>> = [];
            yield* Listing.effect.stream({ account: 'a' }).pipe(
              Stream.runForEach((result) =>
                Effect.sync(() => void seen.push(result)),
              ),
              Effect.provideContext(context),
              Effect.forkScoped,
            );
            return { gate, last: () => seen.at(-1) };
          });
        const closed = yield* tab(false);
        yield* eventually(() => expect(closed.last()?._tag).toBe('Pending'));
        const open = yield* tab(true);
        yield* eventually(() => {
          expect(open.last()).toMatchObject({ value: { name: 'a #1' } });
          expect(closed.last()).toMatchObject({
            value: { name: 'a #1' },
            paused: true,
            fetching: false,
          });
        });
        yield* SubscriptionRef.set(open.gate, false);
        yield* SubscriptionRef.set(closed.gate, true);
        yield* eventually(() => {
          expect(open.last()).toMatchObject({
            value: { name: 'a #2' },
            paused: true,
          });
          expect(closed.last()).toMatchObject({ value: { name: 'a #2' } });
        });
        expect(opens).toBe(2);
      }),
    ));
});

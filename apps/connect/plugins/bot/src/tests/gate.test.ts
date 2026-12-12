import { Effect, Layer, type Scope, SubscriptionRef } from 'effect';
import { describe, expect, it } from 'vitest';
import { Memory } from '@kestack/std-toolkit/db/memory';
import {
  canonical,
  makeGate,
} from '../server/actor-bot/children/actor-session/logic/workers/gate.ts';
import {
  addBot,
  approvalNow,
  editBot,
  putApproval,
} from '../server/actor-bot/logic/shared/index.ts';
import { Door } from '../server/services/door/contract/index.ts';
import { layer as door } from '../server/services/door/real/index.ts';
import type { Cloud } from '../server/services/upstream/fake/index.ts';
import {
  CLOUD,
  cloudStore,
  fakeUpstream,
} from '../server/services/upstream/fake/index.ts';
import { type ApprovalStored, type BotStored, botTable } from '../tables.ts';

const BOT: BotStored = {
  id: 'b1',
  name: 'Tidy videos',
  instructions: 'Keep my videos tidy.',
  harness: 'claude',
  model: 'haiku',
  apps: [{ plugin: 'video', computers: ['mini'], ask: true }],
  web: { search: false, fetch: false },
  schedule: null,
  ranFor: 0,
  createdAt: 0,
};

const APPROVED: ApprovalStored = {
  id: 'a1',
  session: 's1',
  bot: 'b1',
  tool: 'video__remove_video',
  app: 'Video',
  computer: 'mini',
  computerName: 'Mac mini',
  input: canonical({ id: 'v-cats', computer: 'mini' }),
  about: null,
  state: 'approved',
  result: null,
  failed: false,
  askedAt: 0,
  answeredAt: 1,
};

const opened = Effect.gen(function* () {
  const cloud = yield* SubscriptionRef.make<typeof Cloud.Type>(CLOUD);
  const services = Layer.mergeAll(
    fakeUpstream(cloudStore(cloud)),
    Memory.bind(botTable).layer,
    door,
  );
  const context = yield* Layer.build(services);
  yield* addBot(BOT).pipe(Effect.provideContext(context));
  const { gate, settle } = yield* makeGate({
    bot: BOT.id,
    asked: () => Effect.void,
  }).pipe(Effect.provideContext(context));
  const { url, headers } = yield* Door.pipe(
    Effect.flatMap((each) => each.open(gate)),
    Effect.provideContext(context),
  );
  let id = 0;
  const post = (body: object, extra: Record<string, string> = headers) =>
    Effect.promise(() =>
      fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...extra },
        body: JSON.stringify({ jsonrpc: '2.0', id: ++id, ...body }),
      }),
    );
  const call = (name: string, args: object) =>
    Effect.flatMap(
      post({ method: 'tools/call', params: { name, arguments: args } }),
      (response) =>
        Effect.promise(
          () =>
            response.json() as Promise<{
              result: { isError?: boolean; content: Array<{ text: string }> };
            }>,
        ),
    ).pipe(Effect.map(({ result }) => result));
  const approve = (approval: ApprovalStored) =>
    Effect.gen(function* () {
      yield* putApproval(approval);
      yield* settle(approval);
      return yield* approvalNow(approval.session, approval.id);
    }).pipe(Effect.provideContext(context));
  const edit = (change: Partial<BotStored>) =>
    editBot(BOT.id, change).pipe(Effect.provideContext(context));
  return { cloud, url, headers, post, call, approve, edit };
});

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const removed = (cloud: SubscriptionRef.SubscriptionRef<typeof Cloud.Type>) =>
  Effect.map(SubscriptionRef.get(cloud), ({ calls }) =>
    calls.filter(
      (call: { readonly tool: string }) => call.tool === 'video__remove_video',
    ),
  );

describe('the local door and its gate', () => {
  it('lists only ticked apps, on ticked Computers', () =>
    run(
      Effect.gen(function* () {
        const { post } = yield* opened;
        const response = yield* post({ method: 'tools/list' });
        const { result } = (yield* Effect.promise(() => response.json())) as {
          result: {
            tools: Array<{
              name: string;
              inputSchema: { properties: Record<string, { enum?: string[] }> };
            }>;
          };
        };
        const names = result.tools.map(({ name }) => name);
        expect(names).toEqual([
          'video__list_videos',
          'video__save_video',
          'video__remove_video',
          'computers',
        ]);
        expect(
          result.tools[0]!.inputSchema.properties['computer']?.enum,
        ).toEqual(['mini']);
      }),
    ));

  it('refuses an app the person did not tick', () =>
    run(
      Effect.gen(function* () {
        const { call, cloud } = yield* opened;
        const result = yield* call('todos__add_todo', {
          computer: 'mini',
          title: 'milk',
        });
        expect(result.isError).toBe(true);
        expect(result.content[0]!.text).toContain('did not tick it');
        const { calls } = yield* SubscriptionRef.get(cloud);
        expect(calls).toEqual([]);
      }),
    ));

  it('refuses a Computer the person did not tick', () =>
    run(
      Effect.gen(function* () {
        const { call, cloud } = yield* opened;
        const result = yield* call('video__list_videos', { computer: 'air' });
        expect(result.isError).toBe(true);
        expect(result.content[0]!.text).toContain('did not tick that Computer');
        const { calls } = yield* SubscriptionRef.get(cloud);
        expect(calls).toEqual([]);
      }),
    ));

  it('never makes a call that needs approval from Claude’s side, only the approved one, once', () =>
    run(
      Effect.gen(function* () {
        const { call, cloud, approve } = yield* opened;
        const refused = yield* call('video__remove_video', { id: 'v-cats' });
        expect(refused.isError).toBe(true);
        expect(refused.content[0]!.text).toContain(
          'needs the person’s approval',
        );
        expect(yield* removed(cloud)).toEqual([]);
        expect(yield* approve(APPROVED)).toMatchObject({
          state: 'called',
          failed: false,
        });
        const again = yield* call('video__remove_video', { id: 'v-cats' });
        expect(again.isError).toBe(true);
        expect(yield* removed(cloud)).toHaveLength(1);
      }),
    ));

  it('follows a bot edited since the turn began: an app no longer ticked is refused, even once approved', () =>
    run(
      Effect.gen(function* () {
        const { call, cloud, approve, edit } = yield* opened;
        yield* edit({ apps: [] });
        const listed = yield* call('video__list_videos', {});
        expect(listed.isError).toBe(true);
        const settled = yield* approve(APPROVED);
        expect(settled).toMatchObject({ state: 'called', failed: true });
        expect(settled?.result).toContain('did not tick it');
        expect(yield* removed(cloud)).toEqual([]);
      }),
    ));

  it('lets in only its own secret, never a browser', () =>
    run(
      Effect.gen(function* () {
        const { post, headers } = yield* opened;
        const wrong = yield* post(
          { method: 'tools/list' },
          { authorization: 'Bearer nope' },
        );
        expect(wrong.status).toBe(401);
        const browser = yield* post(
          { method: 'tools/list' },
          { ...headers, origin: 'https://evil.example' },
        );
        expect(browser.status).toBe(403);
      }),
    ));
});

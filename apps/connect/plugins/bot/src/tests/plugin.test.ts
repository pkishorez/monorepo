import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { BotApi, Chat, WEB_ON } from '../plugin.ts';

const before = {
  id: 'one',
  title: 'Plans',
  mcps: [{ computer: 'ada', plugin: 'todos', instance: 'default' }],
  state: 'idle' as const,
  problem: null,
  createdAt: 1,
  lastActivity: 2,
};

const createPayload = () => {
  const create = BotApi.requests.get('Create');
  if (create === undefined) throw new Error('BotApi has no Create');
  const decode = Schema.decodeUnknownEffect(create.payloadSchema);
  return (input: unknown) =>
    decode(input) as Effect.Effect<unknown, Schema.SchemaError>;
};

describe('the Plugin Contract', () => {
  it('reads a Chat stored before it had web tools with both on', async () => {
    const read = await Effect.runPromise(
      Schema.decodeUnknownEffect(Chat.schema)({ _v: 'v1', ...before }),
    );
    expect(read).toEqual({ ...before, web: WEB_ON });
    const entity = await Effect.runPromise(
      Schema.decodeUnknownEffect(Chat.entity)({
        value: before,
        meta: { _e: 'Chat', _v: 'v1', _u: '01J', _d: false },
      }),
    );
    expect(entity.value.web).toEqual(WEB_ON);
  });

  it('writes the web tools of a Chat as they are', async () => {
    const web = { search: false, fetch: true };
    const written = await Effect.runPromise(
      Schema.encodeEffect(Chat.schema)({ ...before, web }),
    );
    expect(written).toMatchObject({ _v: Chat.latestVersion, web });
  });

  it('upgrades every Chat any version could have stored', async () => {
    await expectUpgradable(Chat);
  });

  it('starts a Chat with both web tools on when a Create names none', async () => {
    const read = await Effect.runPromise(
      createPayload()({ id: 'one', mcps: [] }),
    );
    expect(read).toEqual({ id: 'one', mcps: [], web: WEB_ON });
    const off = { search: false, fetch: false };
    expect(
      await Effect.runPromise(
        createPayload()({ id: 'one', mcps: [], web: off }),
      ),
    ).toEqual({ id: 'one', mcps: [], web: off });
  });
});

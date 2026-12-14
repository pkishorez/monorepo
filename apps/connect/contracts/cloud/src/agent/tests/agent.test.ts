import { Redacted, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  ChatEvent,
  ChatInfo,
  chatLink,
  isHeld,
  KeyInfo,
  KeyName,
  keyEnv,
  ModelChoice,
  ProviderState,
  readChatLink,
  riskOfHints,
} from '@kestack/connect-plugin-contract/shared';
import { AgentsApi, ChatsApi } from '../index.js';

const decode = <S extends Schema.Top & { readonly DecodingServices: never }>(
  schema: S,
) => Schema.decodeUnknownSync(schema);

describe('what a Computer keeps of its agents', () => {
  it('reads a model with or without an effort, and refuses an unknown provider', () => {
    expect(
      decode(ModelChoice)({
        provider: 'claude',
        model: 'opus',
        effort: 'high',
      }),
    ).toEqual({ provider: 'claude', model: 'opus', effort: 'high' });
    expect(
      decode(ModelChoice)({ provider: 'opencode', model: 'openrouter/x' }),
    ).toEqual({ provider: 'opencode', model: 'openrouter/x' });
    expect(() =>
      decode(ModelChoice)({ provider: 'gpt', model: 'x' }),
    ).toThrow();
  });

  it('reads a provider that is missing, and one installed and signed in with its models', () => {
    for (const state of [
      { provider: 'codex', on: false, found: { _tag: 'Missing' } },
      {
        provider: 'claude',
        on: true,
        found: {
          _tag: 'Installed',
          version: '2.1.0',
          signedIn: 'unknown',
          account: null,
          models: [
            { id: 'opus', name: 'Opus', efforts: ['high'], default: true },
          ],
        },
      },
    ])
      expect(decode(ProviderState)(state)).toEqual(state);
  });

  it('names a Key in lower case and gives it to a Plugin as CONNECT_KEY_<NAME>', () => {
    expect(keyEnv('openrouter')).toBe('CONNECT_KEY_OPENROUTER');
    expect(keyEnv('google_ai')).toBe('CONNECT_KEY_GOOGLE_AI');
    for (const bad of ['OpenRouter', '', '1key', 'a-b', 'a'.repeat(33)])
      expect(Schema.is(KeyName)(bad)).toBe(false);
  });

  it('lists a Key by its name and last 4 only', () => {
    expect(() =>
      decode(KeyInfo)({
        name: 'gemini',
        last4: 'sk-12345',
        checked: 'good',
        setAt: 1,
      }),
    ).toThrow();
  });

  it('takes a Key value only as Redacted, and never answers one', () => {
    const setKey = AgentsApi.requests.get('SetKey')!;
    const payload = decode(Schema.toCodecJson(setKey.payloadSchema))({
      name: 'openrouter',
      value: 'sk-or-1234',
    }) as { readonly value: Redacted.Redacted<string> };
    expect(Redacted.isRedacted(payload.value)).toBe(true);
    expect(String(payload.value)).not.toContain('1234');
    expect(Redacted.value(payload.value)).toBe('sk-or-1234');
  });
});

describe('a Chat', () => {
  const model = { provider: 'claude', model: 'opus' } as const;

  it('streams every event a chat screen draws', () => {
    const events = [
      {
        _tag: 'Started',
        chat: 'ch1',
        computer: 'c1',
        target: 'c2',
        model,
        at: 1,
      },
      { _tag: 'Prompted', text: 'Make an explainer', at: 2 },
      {
        _tag: 'Text',
        block: 'b1',
        channel: 'text',
        offset: 0,
        text: 'Sure',
        at: 3,
      },
      {
        _tag: 'ToolUse',
        call: 't1',
        title: 'Listing explainers',
        action: 'list_explainers',
        state: 'running',
        at: 4,
      },
      { _tag: 'Noted', text: 'Renamed one explainer', at: 5 },
      {
        _tag: 'ApprovalHeld',
        approval: 'a1',
        call: 't2',
        action: 'create_explainer',
        input: { topic: 'Rust', parts: 3, deep: { ok: true } },
        risk: 'warning',
        at: 6,
      },
      { _tag: 'Ended', outcome: 'waiting', at: 7 },
      { _tag: 'ApprovalAnswered', approval: 'a1', approved: true, at: 8 },
      {
        _tag: 'Ended',
        outcome: 'completed',
        tokens: { input: 10, output: 20 },
        at: 9,
      },
      { _tag: 'Failed', why: 'Claude is not signed in', at: 10 },
    ];
    for (const event of events) expect(decode(ChatEvent)(event)).toEqual(event);
  });

  it('holds only a warning or a danger call', () => {
    expect(() =>
      decode(ChatEvent)({
        _tag: 'ApprovalHeld',
        approval: 'a1',
        call: 't',
        action: 'rename',
        input: {},
        risk: 'safe',
        at: 1,
      }),
    ).toThrow();
    expect(isHeld('safe')).toBe(false);
    expect(isHeld('warning')).toBe(true);
    expect(isHeld('danger')).toBe(true);
  });

  it('reads a Chat with its Computer, its Target and its status', () => {
    const chat = {
      id: 'ch1',
      plugin: 'todos',
      computer: 'c1',
      target: 'c2',
      model,
      title: null,
      status: 'waiting',
      startedAt: 1,
      updatedAt: 2,
      tokens: { input: 0, output: 0 },
    };
    expect(decode(ChatInfo)(chat)).toEqual(chat);
  });

  it('links to a Chat as <computer>:<chat>', () => {
    expect(chatLink('c:1', 'ch1')).toBe('c:1:ch1');
    expect(readChatLink('c:1:ch1')).toEqual({ computer: 'c:1', chat: 'ch1' });
    for (const bad of ['ch1', ':ch1', 'c1:', 'c1:a b'])
      expect(readChatLink(bad)).toBeNull();
  });

  it('turns MCP hints into a Risk, asking for an old Plugin rather than not', () => {
    expect(riskOfHints({ readOnlyHint: true })).toBe('safe');
    expect(riskOfHints({ readOnlyHint: false })).toBe('warning');
    expect(riskOfHints({ readOnlyHint: false, destructiveHint: true })).toBe(
      'danger',
    );
    expect(riskOfHints(undefined)).toBe('warning');
  });

  it('is reached over the CLI with these calls', () => {
    expect([...ChatsApi.requests.keys()]).toEqual([
      'Chats',
      'Start',
      'Send',
      'Open',
      'Respond',
      'Cancel',
      'Notes',
      'Attention',
    ]);
    expect([...AgentsApi.requests.keys()]).toEqual([
      'Providers',
      'SetAgent',
      'Models',
      'SetModels',
      'Keys',
      'SetKey',
      'RemoveKey',
    ]);
  });
});

import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  Caller,
  ChatEvent,
  ChatInfo,
  FilePath,
  HUB_BUNDLE_PATH,
  HUB_ORIGINS_ON_PHONE,
  isHubOnPhone,
  isFilePath,
  isPluginName,
  LinkAsked,
  LinkGiven,
  Permissions,
  PluginStatus,
  ReportedPlugin,
} from '../index.js';

const roundTrip = <S extends Schema.Codec<unknown, unknown>>(
  schema: S,
  value: S['Type'],
) => {
  const json = Schema.toCodecJson(schema);
  const sent = JSON.parse(
    JSON.stringify(Schema.encodeUnknownSync(json)(value)),
  ) as unknown;
  expect(Schema.decodeUnknownSync(json)(sent)).toEqual(value);
};

describe('the names every part of Connect shares', () => {
  it('knows the Hub inside Connect’s apps by its origins, and where its Bundle is', () => {
    for (const origin of HUB_ORIGINS_ON_PHONE)
      expect(isHubOnPhone(origin)).toBe(true);
    for (const origin of [
      'https://connect.kishore.app',
      'capacitor://localhost',
    ])
      expect(isHubOnPhone(origin)).toBe(false);
    expect(HUB_BUNDLE_PATH).toBe('/connect/hub-bundle.json');
  });

  it('keeps every caller of a Plugin through JSON', () => {
    for (const caller of [
      { _tag: 'You' },
      { _tag: 'Plugin', name: 'todos' },
      { _tag: 'Bot' },
      { _tag: 'Chat', plugin: 'todos', computer: 'c1' },
    ] as const)
      roundTrip(Caller, caller);
    expect(() =>
      Schema.decodeUnknownSync(Caller)({ _tag: 'Plugin', name: 'To Dos' }),
    ).toThrow();
  });

  it('knows a Plugin’s name, and that connect is Connect’s own', () => {
    for (const name of ['todos', 'local-ai-explainer', 'a1'])
      expect(isPluginName(name)).toBe(true);
    for (const name of ['connect', 'to--dos', '-todos', 'Todos', ''])
      expect(isPluginName(name)).toBe(false);
  });

  it('keeps a file path under the Plugin’s Files', () => {
    for (const path of ['a.txt', 'videos/talk one.mp4'])
      expect(isFilePath(path)).toBe(true);
    for (const path of ['', '/a', 'a//b', '../a', 'a/./b', 'a?b', 'a\\b'])
      expect(isFilePath(path)).toBe(false);
    roundTrip(FilePath, 'videos/talk.mp4');
    roundTrip(LinkAsked, { computer: 'c1', path: 'a.txt' });
    roundTrip(LinkGiven, { url: 'https://x/a', until: 1 });
  });

  it('keeps a status, a reported Plugin and its permissions through JSON', () => {
    roundTrip(PluginStatus, {
      _tag: 'Ready',
      line: 'All good',
      kind: 'success',
    });
    roundTrip(ReportedPlugin, {
      version: '1.0.0',
      title: 'To-dos',
      takesLinks: true,
      status: { _tag: 'Starting', line: null },
      update: null,
    });
    roundTrip(Permissions, { keys: ['openrouter'], files: true });
  });

  it('keeps a Chat and its events through JSON', () => {
    roundTrip(ChatInfo, {
      id: 'k1',
      plugin: 'todos',
      computer: 'c1',
      target: 'c1',
      model: { provider: 'claude', model: 'opus', effort: 'high' },
      title: null,
      status: 'waiting',
      startedAt: 1,
      updatedAt: 2,
      tokens: { input: 1, output: 2 },
    });
    roundTrip(ChatEvent, {
      _tag: 'ApprovalHeld',
      approval: 'a1',
      call: 'x',
      action: 'add',
      input: { text: 'milk', n: 1, nested: [true, null] },
      risk: 'danger',
      at: 3,
    });
  });
});

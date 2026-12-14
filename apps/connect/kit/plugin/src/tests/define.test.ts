import { Context, Schema } from 'effect';
import { Tool } from 'effect/ai';
import { RISK_META } from '@kestack/connect-plugin-contract/shared';
import { describe, expect, it } from 'vitest';
import { Action, Plugin } from '../index.ts';
import { NotesPlugin } from './fixture.ts';

describe('Plugin.define', () => {
  it('serves every rpc and both action, and every stream, over RPC', () => {
    expect([...NotesPlugin.rpc.requests.keys()].sort()).toEqual([
      'add_note',
      'count',
      'get_note',
      'keep_file',
      'stray',
      'ticks',
      'who',
    ]);
  });

  it('offers every mcp and both action as a tool, saying whether it changes anything and whether to ask first', () => {
    expect(Object.keys(NotesPlugin.toolkit.tools).sort()).toEqual([
      'add_note',
      'forget_all',
      'get_note',
    ]);
    const tools = NotesPlugin.toolkit.tools as Record<string, Tool.Any>;
    const said = (name: string, tag: typeof Tool.Readonly) =>
      tools[name]?.annotations.pipe((context) =>
        Context.getOrUndefined(context, tag),
      );
    expect(said('get_note', Tool.Readonly)).toBe(true);
    expect(said('add_note', Tool.Readonly)).toBe(false);
    expect(said('add_note', Tool.Destructive)).toBe(false);
    expect(said('forget_all', Tool.Readonly)).toBe(false);
    expect(said('forget_all', Tool.Destructive)).toBe(true);
    const risk = (name: string) =>
      tools[name]?.annotations.pipe(
        (context) => Context.getOrUndefined(context, Tool.Meta)?.[RISK_META],
      );
    expect(risk('get_note')).toBe('safe');
    expect(risk('add_note')).toBe('safe');
    expect(risk('forget_all')).toBe('danger');
    expect(NotesPlugin.tools).toEqual([
      {
        name: 'add_note',
        about: 'Adds a note.',
        changes: true,
        confirm: false,
        risk: 'safe',
      },
      {
        name: 'get_note',
        about: 'Reads one note.',
        changes: false,
        confirm: false,
        risk: 'safe',
      },
      {
        name: 'forget_all',
        about: 'Forgets every note.',
        changes: true,
        confirm: true,
        risk: 'danger',
      },
    ]);
  });

  it('marks a query safe and a mutation by its risk, writing changes and confirm for older CLIs', () => {
    const asked = Action.mutation('make_video', {
      about: 'Makes a video.',
      output: Schema.String,
      risk: 'warning',
    });
    expect([asked.kind, asked.risk, asked.changes, asked.confirm]).toEqual([
      'mutation',
      'warning',
      true,
      false,
    ]);
    const read = Action.query('list', {
      about: 'Lists.',
      output: Schema.String,
    });
    expect([read.kind, read.risk, read.changes, read.confirm]).toEqual([
      'query',
      'safe',
      false,
      false,
    ]);
    // @ts-expect-error a mutation says how risky it is
    Action.mutation('rename', { about: 'Renames.', output: Schema.String });
  });

  it('declares what a Plugin asks to use, once each', () => {
    const asking = Plugin.define({
      name: 'asking',
      title: 'Asking',
      about: 'Asks.',
      minCli: '0.0.0',
      actions: [],
      keys: ['openrouter', 'openrouter'],
      agents: true,
      network: true,
      files: false,
    });
    expect(asking.permissions).toEqual({
      keys: ['openrouter'],
      agents: true,
      network: true,
    });
    expect(NotesPlugin.permissions).toEqual({});
  });

  it('refuses two actions of one name', () => {
    expect(() =>
      Plugin.define({
        name: 'twice',
        title: 'Twice',
        about: 'Twice.',
        minCli: '0.0.0',
        actions: [
          Action.query('same', { about: 'One.', output: Schema.String }),
          Action.query('same', { for: 'rpc', output: Schema.String }),
        ],
      }),
    ).toThrow('Two actions are named same');
  });

  it('asks for about on every action an agent can call', () => {
    // @ts-expect-error an action that reaches MCP says what it does
    Action.query('mute', { output: Schema.String });
    const mcp = { for: 'mcp', output: Schema.String, risk: 'safe' } as const;
    // @ts-expect-error an mcp action says what it does
    Action.mutation('mute', mcp);
    expect(
      Action.query('quiet', { for: 'rpc', output: Schema.String }).about,
    ).toBe(undefined);
  });
});

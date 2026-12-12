import { Context, Schema } from 'effect';
import { Tool } from 'effect/ai';
import { describe, expect, it } from 'vitest';
import { Action, Plugin } from '../define/index.ts';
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
    expect(NotesPlugin.tools).toEqual([
      { name: 'add_note', about: 'Adds a note.', changes: true },
      { name: 'get_note', about: 'Reads one note.', changes: false },
      { name: 'forget_all', about: 'Forgets every note.', changes: true },
    ]);
  });

  it('refuses two actions of one name', () => {
    expect(() =>
      Plugin.define({
        name: 'twice',
        title: 'Twice',
        about: 'Twice.',
        minCli: '0.0.0',
        actions: [
          Action.make('same', { about: 'One.', output: Schema.String }),
          Action.make('same', { for: 'rpc', output: Schema.String }),
        ],
      }),
    ).toThrow('Two actions are named same');
  });

  it('asks for about on every action an agent can call', () => {
    // @ts-expect-error an action that reaches MCP says what it does
    Action.make('mute', { output: Schema.String });
    // @ts-expect-error an mcp action says what it does
    Action.make('mute', { for: 'mcp', output: Schema.String });
    expect(
      Action.make('quiet', { for: 'rpc', output: Schema.String }).about,
    ).toBe(undefined);
  });
});

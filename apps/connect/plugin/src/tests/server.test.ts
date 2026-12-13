import { Effect, type Scope, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Plugin } from '../server/index.ts';
import { NotesPlugin, notesServer } from './fixture.ts';

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const tested = Plugin.test(NotesPlugin, notesServer, { computer: 'mac' });

describe('Plugin.test', () => {
  it('answers each action, typed, with its error', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* tested;
        const note = yield* client.add_note({ text: 'hi' });
        expect(yield* client.get_note({ id: note.id })).toEqual(note);
        expect(yield* client.count()).toBe(1);
        const missing = yield* Effect.flip(client.get_note({ id: 'gone' }));
        expect(missing).toMatchObject({ _tag: 'Missing', id: 'gone' });
      }),
    ));

  it('streams', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* tested;
        expect(
          Array.from(yield* Stream.runCollect(client.ticks({ from: 4 }))),
        ).toEqual([4, 5, 6]);
      }),
    ));

  it('calls a tool as an agent would, an mcp one too', () =>
    live(
      Effect.gen(function* () {
        const { client, tool } = yield* tested;
        const note = yield* client.add_note({ text: 'hi' });
        expect(yield* tool('get_note', { id: note.id })).toEqual(note);
        expect(yield* tool('forget_all', {})).toEqual({ forgotten: 0 });
        expect('forget_all' in client).toBe(false);
      }),
    ));

  it('keeps the status lines and files the Plugin wrote', () =>
    live(
      Effect.gen(function* () {
        const { client, lines, files } = yield* tested;
        expect(lines()).toEqual(['Opening its notes']);
        expect(yield* client.keep_file({ path: 'a b/c.txt', text: 'hi' })).toBe(
          '/c/mac/files/a%20b/c.txt',
        );
        expect(files()).toEqual(['a b/c.txt']);
        const refused = yield* Effect.exit(
          client.keep_file({ path: '../out', text: 'x' }),
        );
        expect(refused._tag).toBe('Failure');
      }),
    ));

  it('refuses a table Plugin.define does not declare', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* tested;
        expect(yield* client.stray()).toContain('stray');
      }),
    ));

  it('tells a handler who called', () =>
    live(
      Effect.gen(function* () {
        const { client } = yield* tested;
        expect(yield* client.who()).toBe('You');
      }),
    ));

  it('answers MCP over streamable HTTP at /mcp, as on a Computer: a session from initialize, then its tools', () =>
    live(
      Effect.gen(function* () {
        const { mcp } = yield* tested;
        const post = (body: object, headers: Record<string, string> = {}) =>
          Effect.promise(() =>
            mcp(
              new Request('http://plugin/mcp', {
                method: 'POST',
                headers: {
                  'content-type': 'application/json',
                  accept: 'application/json, text/event-stream',
                  ...headers,
                },
                body: JSON.stringify({ jsonrpc: '2.0', ...body }),
              }),
            ),
          );
        const started = yield* post({
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: '2025-06-18',
            capabilities: {},
            clientInfo: { name: 'test', version: '1' },
          },
        });
        const session = {
          'mcp-session-id': started.headers.get('mcp-session-id') ?? '',
          'mcp-protocol-version': '2025-06-18',
        };
        expect(session['mcp-session-id']).not.toBe('');
        const listed = yield* post({ id: 2, method: 'tools/list' }, session);
        const { result } = (yield* Effect.promise(() => listed.json())) as {
          result: {
            tools: ReadonlyArray<{
              name: string;
              annotations?: {
                readOnlyHint?: boolean;
                destructiveHint?: boolean;
              };
              _meta?: Record<string, unknown>;
            }>;
          };
        };
        expect(result.tools.map(({ name }) => name)).toEqual([
          'add_note',
          'get_note',
          'forget_all',
        ]);
        expect(
          result.tools.map((tool) => [
            tool.annotations?.readOnlyHint,
            tool.annotations?.destructiveHint,
            tool._meta?.['connect/risk'],
          ]),
        ).toEqual([
          [false, false, 'safe'],
          [true, false, 'safe'],
          [false, true, 'danger'],
        ]);
        const called = yield* post(
          {
            id: 3,
            method: 'tools/call',
            params: { name: 'forget_all', arguments: {} },
          },
          session,
        );
        expect(yield* Effect.promise(() => called.json())).toMatchObject({
          id: 3,
          result: { structuredContent: { forgotten: 0 }, isError: false },
        });
      }),
    ));

  it('answers each MCP POST on its own, with no initialize and no session first, as the Worker forwards a call', () =>
    live(
      Effect.gen(function* () {
        const { mcp } = yield* tested;
        const post = (
          body: { readonly method: string } & Record<string, unknown>,
          name?: string,
        ) =>
          Effect.promise(() =>
            mcp(
              new Request('http://plugin/mcp', {
                method: 'POST',
                headers: {
                  'content-type': 'application/json',
                  accept: 'application/json, text/event-stream',
                  'mcp-protocol-version': '2026-07-28',
                  'mcp-method': body.method,
                  ...(name === undefined ? {} : { 'mcp-name': name }),
                },
                body: JSON.stringify({ jsonrpc: '2.0', ...body }),
              }),
            ),
          );
        const meta = {
          'io.modelcontextprotocol/protocolVersion': '2026-07-28',
          'io.modelcontextprotocol/clientCapabilities': {},
        };
        const called = yield* post(
          {
            id: 1,
            method: 'tools/call',
            params: { name: 'forget_all', arguments: {}, _meta: meta },
          },
          'forget_all',
        );
        expect(called.status).toBe(200);
        expect(called.headers.get('mcp-session-id')).toBeNull();
        expect(yield* Effect.promise(() => called.json())).toMatchObject({
          id: 1,
          result: { structuredContent: { forgotten: 0 }, isError: false },
        });
        const listed = yield* post({
          id: 2,
          method: 'tools/list',
          params: { _meta: meta },
        });
        const { result } = (yield* Effect.promise(() => listed.json())) as {
          result: { tools: ReadonlyArray<{ name: string }> };
        };
        expect(result.tools.map(({ name }) => name)).toEqual([
          'add_note',
          'get_note',
          'forget_all',
        ]);
      }),
    ));
});

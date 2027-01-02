import { Effect } from 'effect';
import type { Layer } from 'effect';
import { McpSchema } from 'effect/ai';
import { describe, expect, it, vi } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { ASKED, TOLD } from '@kestack/connect-contracts/cards';
import { CardFrames } from '../contract/index.ts';
import type { CardChat } from '../contract/index.ts';
import { cardFrames } from '../fake/index.ts';
import { sandboxedCardFramesLayer } from '../real/index.ts';

const milk = { todoId: 'milk', title: 'Buy milk', done: false };

const card = {
  name: 'From Todos',
  html: '<p>Buy milk</p>',
  tool: 'todos_show_todos',
  shown: {
    app: 'todos',
    collection: 'Todos',
    cards: [{ id: 'milk', title: 'Buy milk', line: null, picture: null }],
    rows: [milk],
  },
  height: null,
};

const showing = (
  layer: Layer.Layer<CardFrames>,
  test: (into: HTMLElement, called: ReadonlyArray<unknown>) => Promise<void>,
  call?: CardChat['call'],
) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const into = document.body.appendChild(document.createElement('div'));
      const called: Array<unknown> = [];
      yield* Effect.scoped(
        Effect.gen(function* () {
          yield* (yield* CardFrames).show(card, into, {
            call:
              call ??
              ((tool, args) =>
                Effect.sync(() => {
                  called.push([tool, args]);
                  return new McpSchema.CallToolResult({
                    content: [],
                    structuredContent: card.shown,
                  });
                })),
            sized: (height) => Effect.sync(() => void called.push(height)),
          });
          yield* Effect.promise(() => test(into, called));
        }),
      );
      yield* Effect.promise(() =>
        vi.waitFor(() => expect(into.innerHTML).toBe('')),
      );
    }).pipe(Effect.provide(layer)),
  );

const fake = () => FakeWorld.make([cardFrames]).layer;

const cardIn = (into: HTMLElement) => {
  const frame = into.querySelector('iframe')!;
  const page = frame.contentWindow!;
  const heard = vi.spyOn(page, 'postMessage').mockImplementation(() => {});
  return {
    frame,
    heard: () => heard.mock.calls.map(([message]) => message),
    says: (message: object, source: Window = page) =>
      dispatchEvent(
        new MessageEvent('message', {
          source,
          data: { jsonrpc: '2.0', ...message },
        }),
      ),
  };
};

describe.each([
  ['fake', fake],
  ['real', () => sandboxedCardFramesLayer],
])('%s', (_, layer) => {
  it('shows the card for as long as it is open, then leaves nothing', () =>
    showing(layer(), async (into) => expect(into.innerHTML).toContain('milk')));
});

describe('fake', () => {
  it('changes a row as the real page does, by asking the App', () =>
    showing(fake(), async (into, called) => {
      into.querySelector<HTMLElement>('[role=checkbox]')!.click();
      await vi.waitFor(() =>
        expect(called).toContainEqual([
          'todos_update_todo',
          { todoId: 'milk', done: true },
        ]),
      );
    }));
});

describe('real', () => {
  it('may run scripts and nothing more', () =>
    showing(sandboxedCardFramesLayer, async (into) => {
      const { frame } = cardIn(into);
      expect(frame.getAttribute('sandbox')).toBe('allow-scripts');
    }));

  it('hands the page what was shown once it is ready, and shows it at its size', () =>
    showing(sandboxedCardFramesLayer, async (into, called) => {
      const { frame, heard, says } = cardIn(into);
      says({ id: 1, method: ASKED.begin, params: {} });
      await vi.waitFor(() =>
        expect(heard()).toMatchObject([
          { id: 1, result: { hostContext: { theme: 'dark' } } },
        ]),
      );
      says({ method: TOLD.ready, params: {} });
      expect(heard().at(-1)).toMatchObject({
        method: TOLD.result,
        params: { structuredContent: card.shown },
      });
      expect(frame.classList).toContain('invisible');
      says({ method: TOLD.size, params: { height: 88 } });
      expect(frame.classList).not.toContain('invisible');
      expect(frame.style.height).toBe('88px');
      expect(called).toEqual([88]);
    }));

  it('passes on what the page asks of the App, and says why when that fails', () =>
    showing(
      sandboxedCardFramesLayer,
      async (into) => {
        const { heard, says } = cardIn(into);
        says({
          id: 7,
          method: ASKED.tool,
          params: { name: 'todos_update_todo', arguments: {} },
        });
        await vi.waitFor(() =>
          expect(heard()).toMatchObject([
            { id: 7, error: { message: 'Ada-Mini is away' } },
          ]),
        );
      },
      () => Effect.fail({ message: 'Ada-Mini is away' }),
    ));

  it('listens to no other page', () =>
    showing(sandboxedCardFramesLayer, async (into, called) => {
      const { says } = cardIn(into);
      says({ method: TOLD.size, params: { height: 88 } }, window);
      expect(called).toEqual([]);
    }));
});

import { Claude, type Out } from '@kestack/ai-toolkit/harness/claude';
import * as ClaudeFake from '@kestack/ai-toolkit/harness/claude/fake';
import { claude, join, type Message } from '@kestack/ai-toolkit/projection';
import { Effect, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { type MessagePage, PAGE } from '../../../contract/index.ts';
import { withTable } from '../../tests/world.ts';
import { projected, records, type Target } from '../index.ts';

const TURNS = 40;

const target: Target = { session: 's1', harness: 'claude', native: 'native' };

const oneRun = Effect.gen(function* () {
  const outs = yield* (yield* Claude)
    .create({ cwd: '/tmp/code-fake', prompt: 'create' })
    .pipe(Stream.runCollect);
  return [...outs];
}).pipe(Effect.provide(ClaudeFake.layer({ linger: '1 millis' })));

const fill = (outs: ReadonlyArray<Out>) =>
  Effect.forEach(
    Array.from({ length: TURNS }, (_, turn) => turn),
    (turn) =>
      Effect.gen(function* () {
        yield* records.append('s1', 'code', {
          type: 'prompt',
          text: `turn ${turn}`,
          images: [],
        });
        for (const out of outs) yield* records.append('s1', 'claude', out);
      }),
    { discard: true },
  );

const everyPage = Effect.gen(function* () {
  const pages: Array<ReadonlyArray<Message>> = [];
  let before: string | null = null;
  do {
    const page: MessagePage = yield* records.page(
      [{ target, upTo: null }],
      before,
    );
    pages.push(page.messages);
    before = page.older;
  } while (before !== null);
  return pages;
});

const textsOf = (messages: ReadonlyArray<Message>) =>
  messages.flatMap(({ parts }) =>
    parts.flatMap((part) =>
      part.type === 'prompt' || part.type === 'text' ? [part.text] : [],
    ),
  );

describe('the Raw Record store', () => {
  it('keeps each record as it came and pages a Session from its end upward', () =>
    withTable(
      Effect.gen(function* () {
        const outs = yield* oneRun;
        yield* fill(outs);
        const pages = yield* everyPage;
        expect(pages.length).toBeGreaterThan(1);
        for (const page of pages.slice(0, -1))
          expect(page.length).toBeGreaterThanOrEqual(PAGE);
        const newest = pages[0]!;
        expect(textsOf(newest).slice(-2)).toEqual([
          `turn ${TURNS - 1}`,
          'apple',
        ]);
        const whole = join(pages.toReversed().flat());
        expect(textsOf(whole)).toEqual(
          Array.from({ length: TURNS }, (_, turn) => [
            `turn ${turn}`,
            'apple',
          ]).flat(),
        );
        const once = claude.project(
          outs.map((record, at) => ({ id: `r${at}`, at, record })),
          { session: 'native' },
        );
        expect(whole.filter(({ role }) => role !== 'user').length).toBe(
          once.length * TURNS,
        );
      }),
    ));

  it('answers an empty page for a Session with no records', () =>
    withTable(
      Effect.gen(function* () {
        expect(yield* records.page([{ target, upTo: null }], null)).toEqual({
          messages: [],
          older: null,
          newest: null,
        });
      }),
    ));

  it('reads the records written after a point, of that Session only', () =>
    withTable(
      Effect.gen(function* () {
        const first = yield* records.append('s1', 'code', {
          type: 'prompt',
          text: 'one',
          images: [],
        });
        const two = yield* records.append('s1', 'code', {
          type: 'notice',
          text: 'two',
        });
        yield* records.append('other', 'code', { type: 'notice', text: 'no' });
        const found = yield* records.newer('s1', first.id);
        expect(found.map(({ id }) => id)).toEqual([two.id]);
        expect(projected(target, found).map(({ parts }) => parts)).toEqual([
          [{ type: 'notice', text: 'two' }],
        ]);
      }),
    ));

  it('says the newest record of a first page, and reads one Message whole', () =>
    withTable(
      Effect.gen(function* () {
        const long = 'x'.repeat(5000);
        const result = yield* records.append('s1', 'claude', {
          _tag: 'Record',
          record: {
            type: 'user',
            parent_tool_use_id: null,
            message: {
              role: 'user',
              content: [
                { type: 'tool_result', tool_use_id: 'call', content: long },
              ],
            },
          },
        });
        const page = yield* records.page([{ target, upTo: null }], null);
        expect(page.newest).toBe(result.id);
        const cut = page.messages[0]!.parts[0]!;
        expect(cut.type === 'result' && cut.truncated).toBe(true);
        const whole = yield* records.whole([{ target, upTo: null }], result.id);
        const part = whole?.parts[0];
        expect(part?.type === 'result' ? part.output.length : 0).toBe(5000);
      }),
    ));
});

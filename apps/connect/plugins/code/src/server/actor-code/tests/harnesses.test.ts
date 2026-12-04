import { Effect, Layer, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Runtime } from '@kestack/kabuki';
import { StdTableService } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import type { Harness } from '../../../contract/index.ts';
import { codeTable, settings } from '../../db/index.ts';
import { fakeServices } from '../../fake.ts';
import { Code } from '../index.ts';
import {
  checked,
  codeOn,
  foundOf,
  inCode,
  type Opened,
  onTable,
} from './code.ts';

const unreadable = Layer.effect(
  StdTableService(codeTable.logicalName),
  Effect.map(StdTableService(codeTable.logicalName), (table) => {
    const gone = () => Effect.die(new Error('The disk is gone'));
    return {
      ...table,
      contract: {
        ...table.contract,
        getItem: gone,
        queryItems: gone,
        scanItems: gone,
      },
    };
  }),
).pipe(Layer.provide(Memory.bind(codeTable).layer));

const stateOf = (opened: Opened, harness: Harness) =>
  Effect.map(
    opened.root.until(
      (code) =>
        code._tag === 'Open' &&
        code.children.harnesses.every(({ _tag }) => _tag !== 'Checking'),
    ),
    (code) =>
      code._tag === 'Open'
        ? code.children.harnesses.find(({ model }) => model.harness === harness)
            ?._tag
        : undefined,
  );

const checkedAgain = (opened: Opened) =>
  Effect.gen(function* () {
    yield* opened.code.checkHarnesses();
    return foundOf(yield* checked(opened.code.harnesses()));
  });

describe('harness setup on a Computer', () => {
  it('finds each harness: signed in, signed out with how to sign in, or not installed', () =>
    inCode(
      ({ code }) =>
        Effect.gen(function* () {
          const cards = yield* checked(code.harnesses());
          expect(
            Object.fromEntries(
              cards.map(({ harness, found }) => [harness, found]),
            ),
          ).toEqual({
            claude: { _tag: 'Ready', version: expect.any(String) },
            codex: { _tag: 'SignedOut', signIn: 'codex login' },
            antigravity: {
              _tag: 'Missing',
              install: expect.stringContaining('agy'),
            },
          });
          expect(cards.every(({ enabled }) => !enabled)).toBe(true);
          expect(cards[0]!.models.map(({ id }) => id)).toEqual([
            'default',
            'opus',
            'sonnet',
            'haiku',
          ]);
        }),
      { installed: ['claude', 'codex'], signedOut: ['codex'] },
    ));

  it('enables only a harness that is ready, and keeps that across a restart', () =>
    onTable((table) =>
      Effect.gen(function* () {
        yield* Effect.scoped(
          Effect.gen(function* () {
            const { code } = yield* codeOn(table);
            yield* checked(code.harnesses());
            const refused = yield* Effect.flip(
              code.enableHarness({ harness: 'codex' }),
            );
            expect(refused).toMatchObject({
              _tag: 'HarnessNotReady',
              why: 'It is not signed in: run codex login',
            });
            const card = yield* code.enableHarness({ harness: 'claude' });
            expect(card.enabled).toBe(true);
            expect(yield* settings.enabled).toEqual(['claude']);
          }),
        );
        const { code } = yield* codeOn(table);
        expect((yield* checked(code.harnesses()))[0]!.enabled).toBe(true);
        yield* code.disableHarness({ harness: 'claude' });
        expect(yield* settings.enabled).toEqual([]);
      }),
    ));

  it('tests an enabled harness with a one-line prompt and shows its reply', () =>
    inCode(
      ({ code }) =>
        Effect.gen(function* () {
          yield* checked(code.harnesses());
          const refused = yield* Effect.flip(
            code.testHarness({ harness: 'claude' }),
          );
          expect(refused._tag).toBe('HarnessNotEnabled');
          for (const harness of ['claude', 'codex', 'antigravity'] as const)
            yield* code.enableHarness({ harness });
          expect(yield* code.testHarness({ harness: 'claude' })).toBe('apple');
          expect(yield* code.testHarness({ harness: 'codex' })).toBe('one');
          expect(yield* code.testHarness({ harness: 'antigravity' })).toBe(
            '{"word":"hi"}',
          );
        }),
      { installed: ['claude', 'codex', 'antigravity'], signedOut: [] },
    ));

  it('checks every harness again on request', () =>
    inCode(({ code }) =>
      Effect.gen(function* () {
        yield* code.checkHarnesses();
        const cards = yield* checked(code.harnesses());
        expect(cards.map(({ found }) => found._tag)).toEqual([
          'Ready',
          'SignedOut',
          'Missing',
        ]);
      }),
    ));
});

describe('each harness as a Child, Checking, then Ready or Unready', () => {
  it('is Checking until its first answer, then Ready or Unready as it is found', () =>
    inCode((opened) =>
      Effect.gen(function* () {
        expect(yield* stateOf(opened, 'claude')).toBe('Ready');
        expect(yield* stateOf(opened, 'codex')).toBe('Unready');
        expect(yield* stateOf(opened, 'antigravity')).toBe('Unready');
      }),
    ));

  it('turns Ready once signed in, and Unready once signed out, on the next check', () =>
    inCode((opened) =>
      Effect.gen(function* () {
        yield* opened.knob('harnesses', 'SignIn', { harness: 'codex' });
        yield* opened.knob('harnesses', 'SignOut', { harness: 'claude' });
        expect(yield* checkedAgain(opened)).toEqual({
          claude: 'SignedOut',
          codex: 'Ready',
          antigravity: 'Missing',
        });
        expect(yield* stateOf(opened, 'codex')).toBe('Ready');
        expect(yield* stateOf(opened, 'claude')).toBe('Unready');
        const refused = yield* Effect.flip(
          opened.code.enableHarness({ harness: 'claude' }),
        );
        expect(refused._tag).toBe('HarnessNotReady');
        expect(
          (yield* opened.code.enableHarness({ harness: 'codex' })).enabled,
        ).toBe(true);
      }),
    ));

  it('turns Ready once installed, and Missing once uninstalled, on the next check', () =>
    inCode((opened) =>
      Effect.gen(function* () {
        yield* opened.knob('harnesses', 'Install', { harness: 'antigravity' });
        yield* opened.knob('harnesses', 'Uninstall', { harness: 'claude' });
        expect(yield* checkedAgain(opened)).toEqual({
          claude: 'Missing',
          codex: 'SignedOut',
          antigravity: 'Ready',
        });
        expect(yield* stateOf(opened, 'antigravity')).toBe('Ready');
        expect(yield* stateOf(opened, 'claude')).toBe('Unready');
      }),
    ));

  it('tells each change to whoever follows the harnesses', () =>
    inCode((opened) =>
      Effect.gen(function* () {
        const seen = yield* checked(opened.code.harnesses());
        expect(foundOf(seen).codex).toBe('SignedOut');
        yield* opened.knob('harnesses', 'SignIn', { harness: 'codex' });
        yield* opened.code.checkHarnesses();
        const next = yield* Stream.runHead(
          opened.code
            .harnesses()
            .pipe(Stream.filter((cards) => foundOf(cards).codex === 'Ready')),
        );
        expect(next._tag).toBe('Some');
      }),
    ));
});

describe('Code opening on its table', () => {
  it('is Failed when its table cannot be read, and says why to whoever asks', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const runtime = yield* Runtime.scoped(Code, {
            layer: Layer.merge(
              unreadable,
              fakeServices({ linger: '1 millis' }),
            ),
          });
          const asked = yield* Effect.exit(
            runtime.root.operations.checkHarnesses(),
          );
          expect(runtime.root._tag).toBe('Failed');
          expect(String(asked)).toContain('The Sessions could not be read');
        }),
      ),
    ));
});

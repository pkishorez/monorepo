import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Fiber } from 'effect';
import { TestClock } from 'effect/testing';
import { afterAll, describe, expect, it } from 'vitest';
import type { AgentHome } from '../../contract/index.ts';
import { shownIn, signInAt } from '../sign-in.ts';

const root = mkdtempSync(join(tmpdir(), 'sign-in-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const program = (name: string, script: string) => {
  writeFileSync(join(root, name), `#!/bin/sh\n${script}\n`);
  chmodSync(join(root, name), 0o755);
};

const signIn = (kind: AgentHome['kind']) =>
  signInAt(
    { kind, home: join(root, kind) },
    { path: `${root}:/bin:/usr/bin`, usualHome: '/usual' },
  );

describe('what a program says', () => {
  it('holds a link once, without its colours, and a code when one is shown', () => {
    const claude =
      "didn't open, visit:\n\u001B]8;;https://claude.ai/a?b=1\u0007https://claude.ai/a?b=1\u001B]8;;\u0007\nPaste code here if prompted > ";
    const codex =
      'Open\n   \u001B[94mhttps://auth.openai.com/codex/device\u001B[0m\n\n2. Enter\n   \u001B[94mABCD-12345\u001B[0m\n';
    expect(shownIn(claude, true)).toEqual({
      link: 'https://claude.ai/a?b=1',
      code: null,
    });
    expect(shownIn(codex, false)).toEqual({
      link: 'https://auth.openai.com/codex/device',
      code: 'ABCD-12345',
    });
    expect(shownIn('visit https://claude.ai/a?b', true)).toBeNull();
    expect(shownIn('https://auth.openai.com/x\n', false)).toBeNull();
  });
});

describe('signing in with a program', () => {
  it('gives it the code, and says when it was wrong', () => {
    program(
      'claude',
      'echo https://claude.ai/a\nread code\n[ "$code" = right ] && [ -n "$CLAUDE_CONFIG_DIR" ]',
    );
    const ends = (code: string) =>
      Effect.gen(function* () {
        const { giveCode, ended } = yield* signIn('Claude');
        yield* giveCode(code);
        yield* ended;
      }).pipe(Effect.scoped, Effect.flip, Effect.option, Effect.runPromise);
    return Promise.all([
      expect(ends('right')).resolves.toMatchObject({ _tag: 'None' }),
      expect(ends('wrong')).resolves.toMatchObject({
        value: { why: 'That code was not accepted. Try again.' },
      }),
    ]);
  });

  it('gives up on a program that shows no link', () => {
    program('claude', 'exec sleep 60');
    return expect(
      Effect.gen(function* () {
        const signing = yield* Effect.forkChild(
          Effect.flip(Effect.scoped(signIn('Claude'))),
          { startImmediately: true },
        );
        yield* TestClock.adjust('30 seconds');
        return yield* Fiber.join(signing);
      }).pipe(Effect.provide(TestClock.layer()), Effect.runPromise),
    ).resolves.toMatchObject({ why: 'Claude gave no link. Try again.' });
  });

  it('says so when the program is not there', () =>
    expect(
      Effect.runPromise(Effect.flip(Effect.scoped(signIn('Antigravity')))),
    ).resolves.toMatchObject({ why: 'Antigravity could not be started.' }));
});

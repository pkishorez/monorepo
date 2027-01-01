import { describe, expect, it } from '@effect/vitest';
import { Effect } from 'effect';
import type { RunInput } from '../../harness/opencode/contract/index.ts';
import { makeOpenCode } from '../../harness/opencode/fake/index.ts';
import {
  chatGptLimits,
  goLimits,
  grokLimits,
} from '../../harness/opencode/real/accounts/limits.ts';
import { codeIn } from '../../harness/opencode/real/accounts/ways.ts';
import { isOlder } from '../real/claude/program.ts';
import { linkIn } from '../real/claude/sign-in.ts';
import { openIn } from '../real/opencode.ts';
import { freeHome } from '../real/shared/index.ts';

describe('an account', () => {
  it('goes to the first home its provider does not have yet', () => {
    const home = freeHome('/a/opencode', 1);
    expect(home([])).toBe('/a/opencode-1');
    expect(home(['/a/opencode-1', '/a/opencode-3'])).toBe('/a/opencode-2');
  });

  it('shows the link and the code of a sign-in, whatever is around them', () => {
    expect(linkIn('\u001B[1mOpen https://claude.ai/o?a=1\u001B[0m')).toBe(
      undefined,
    );
    expect(linkIn('Open \u001B[1mhttps://claude.ai/o?a=1\u001B[0m\n')).toBe(
      'https://claude.ai/o?a=1',
    );
    expect(codeIn('Enter code: ABCD-12345')).toBe('ABCD-12345');
    expect(codeIn('Open the page')).toBe(null);
  });
});

describe('an Agent on an account of OpenCode', () => {
  it.effect('uses a model of its own account when none was chosen', () =>
    Effect.gen(function* () {
      const opencode = yield* makeOpenCode();
      const asked: Array<RunInput> = [];
      const agent = yield* openIn(
        {
          ...opencode,
          run: (input) => {
            asked.push(input);
            return opencode.run(input);
          },
          accounts: {
            ...opencode.accounts,
            models: (provider) =>
              Effect.succeed([
                { id: `${provider}/best`, name: 'Best', variants: [] },
              ]),
          },
        },
        'xai',
      );
      yield* agent.start({ cwd: '/tmp', prompt: 'create' });
      expect(asked[0]?.options?.model).toEqual({
        providerID: 'xai',
        id: 'best',
      });
    }).pipe(Effect.scoped),
  );
});

describe('the version of Claude Code', () => {
  it.each([
    ['2.1.331', true],
    ['2.1.332', false],
    ['2.1.1000', false],
    ['2.0.999', true],
    ['3.0.0', false],
  ])('%s is too old: %s', (version, isOld) => {
    expect(isOlder(version, '2.1.332')).toBe(isOld);
  });
});

describe('what is left of a plan', () => {
  it('reads ChatGPT, with one window or two', () => {
    const week = {
      used_percent: 12,
      limit_window_seconds: 604_800,
      reset_at: 1_800_000_000,
    };
    const weekly = {
      span: 'week',
      about: null,
      used: 12,
      resetsAt: 1_800_000_000_000,
    };
    expect(
      chatGptLimits({
        rate_limit: { primary_window: week, secondary_window: null },
      }).windows,
    ).toEqual([weekly]);
    expect(
      chatGptLimits({
        rate_limit: {
          primary_window: { used_percent: 3, limit_window_seconds: 18_000 },
          secondary_window: week,
        },
      }).windows,
    ).toEqual([{ span: 'now', about: null, used: 3, resetsAt: null }, weekly]);
  });

  it('reads Grok and OpenCode Go', () => {
    const end = '2027-01-07T00:00:00.000Z';
    expect(
      grokLimits({ config: { currentPeriod: { end }, creditUsagePercent: 40 } })
        .windows,
    ).toEqual([
      { span: 'week', about: null, used: 40, resetsAt: Date.parse(end) },
    ]);
    expect(
      goLimits({ go: { rolling: { percent: 5, resetsAt: end } } })?.windows,
    ).toEqual([
      { span: 'now', about: null, used: 5, resetsAt: Date.parse(end) },
    ]);
  });

  it('says nothing when an answer is not what it was', () => {
    for (const said of [null, 'no', {}, { rate_limit: 3 }]) {
      expect(chatGptLimits(said).windows).toEqual([]);
      expect(grokLimits(said).windows).toEqual([]);
      expect(goLimits(said)).toBe(null);
    }
  });
});

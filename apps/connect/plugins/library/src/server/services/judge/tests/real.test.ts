import { describe, expect, it } from 'vitest';
import { answerOf, argsFor, claudeArgs } from '../real/index.ts';

describe('asking Claude', () => {
  it('runs with no tools, no settings and no saved session', () => {
    expect(claudeArgs).toEqual(
      expect.arrayContaining([
        '-p',
        '--tools',
        '',
        '--strict-mcp-config',
        '--no-session-persistence',
      ]),
    );
  });

  it('runs the first Claude model of the Computer’s Models list, else its own default', () => {
    expect(
      argsFor([
        { provider: 'codex', model: 'gpt-5.5' },
        { provider: 'claude', model: 'claude-sonnet-5', effort: 'high' },
        { provider: 'claude', model: 'claude-opus-5-5' },
      ]),
    ).toEqual([...claudeArgs, '--model', 'claude-sonnet-5']);
    expect(argsFor([{ provider: 'codex', model: 'gpt-5.5' }])).toEqual(
      claudeArgs,
    );
    expect(argsFor([])).toEqual(claudeArgs);
  });

  it('reads its answer, and says plainly when it cannot', () => {
    expect(answerOf('{"result":"{}","is_error":false}')).toEqual({
      text: '{}',
    });
    expect(
      answerOf(
        '{"result":"Not logged in · Please run /login","is_error":true}',
      ),
    ).toEqual({
      why: 'Claude Code is not signed in on this Computer.',
    });
    expect(answerOf('nope')).toEqual({
      why: 'Claude Code gave an answer that could not be read.',
    });
  });
});

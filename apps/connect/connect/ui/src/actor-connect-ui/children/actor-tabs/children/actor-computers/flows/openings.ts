import { Flow, Locator } from '@kestack/kabuki/fake';
import { accounts, macbook } from '../../../../../../fakes/index.ts';
import { computers, facts, onMacbook } from './places.ts';

const { text } = Locator;

export const oneComputer = Flow.opens('Opens Connect, with one Computer', {
  starts: 'Ada signed in, one Computer',
  at: computers,
  see: [text(macbook.name), text('Give it something to do')],
});

const opensWith = (
  what: string,
  control: Parameters<typeof onMacbook>[0],
  gives: string,
) =>
  Flow.opens(`Opens Connect, with ${what}`, {
    starts: `Ada signed in, ${what}`,
    at: computers,
    do: [onMacbook(control)],
    see: [text(macbook.name)],
    gives: [gives],
  });

export const claudeSignedOut = opensWith(
  'Claude signed out',
  accounts.do.SignOut({ account: 'claude' }),
  facts.signedOut,
);

export const noClaudeCode = opensWith(
  'no Claude Code on the Computer',
  accounts.do.TakeClaudeCodeAway(),
  facts.missing,
);

export const oldClaudeCode = opensWith(
  'a Claude Code that is too old',
  accounts.do.MakeClaudeCodeOld(),
  facts.old,
);

export const oldClaudeCodeElsewhere = opensWith(
  'an old Claude Code that Homebrew updates',
  accounts.do.MakeClaudeCodeOldElsewhere(),
  facts.oldElsewhere,
);

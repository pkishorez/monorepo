import { Flow, Locator } from '@kestack/kabuki/fake';
import { codingAgents, macbook } from '../../../../../../fakes/index.ts';
import { computers, facts, onMacbook } from './places.ts';

const { text } = Locator;

export const oneComputer = Flow.opens('Opens Connect, with one Computer', {
  starts: 'signed in as Ada, one Computer',
  at: computers,
  see: [text(macbook.name), text('Give it something to do')],
});

export const claudeSignedOut = Flow.opens(
  'Opens Connect, with Claude signed out',
  {
    starts: 'signed in as Ada, one Computer, Claude signed out',
    at: computers,
    do: [onMacbook(codingAgents.do.SignOut({ home: '/Users/ada/.claude' }))],
    see: [text(macbook.name)],
    gives: [facts.signedOut],
  },
);

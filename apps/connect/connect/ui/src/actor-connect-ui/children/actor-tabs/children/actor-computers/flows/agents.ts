import { Act, Locator } from '@kestack/kabuki/fake';
import { codingAgents } from '../../../../../../fakes/index.ts';
import {
  claudePage,
  AWAY,
  button,
  computers,
  facts,
  onMacbook,
  press,
} from './places.ts';

const { label, role, text } = Locator;

const claude = claudePage;

const WORK = 'ada@work.kestack.dev';

const picksWork = Act.click(role('option', { name: '.claude-work, Claude' }));

const givesCode = (code: string) => [
  press('Enter the code'),
  Act.type(label('Code'), code),
  press('Sign in'),
];

export const opensClaude = computers.step('Opens Claude', {
  do: [Act.click(text('Claude'))],
  to: claude,
  see: [button('Remove from Connect')],
  unless: [...AWAY, facts.several],
});

export const codeIsRefused = claude.step('Signs in with a wrong code', {
  do: [
    onMacbook(codingAgents.do.RefuseCodes()),
    press('Sign in'),
    ...givesCode('wrong'),
  ],
  see: [text('That code was not accepted. Try again.')],
  needs: [facts.signedOut],
});

export const signsIn = claude.step('Tries again, with the right code', {
  do: [
    onMacbook(codingAgents.do.AcceptCodes()),
    press('Try again'),
    ...givesCode('right'),
  ],
  see: [text('Usage')],
  ends: [facts.signedOut],
});

export const changesHome = claude.step('Gives it another home folder', {
  about: 'Its folder holds the account it is signed in to',
  do: [press('Home folder, ~/.claude'), picksWork],
  see: [button('Home folder, ~/.claude-work'), text(WORK)],
  unless: [facts.signedOut, facts.workHome],
  gives: [facts.workHome],
});

export const addsWork = computers.step('Adds a second Claude, from a folder', {
  do: [press('Add an agent'), Act.click(text('From a folder')), picksWork],
  see: [text('Claude work')],
  unless: [...AWAY, facts.several, facts.workHome],
  gives: [facts.workHome],
});

export const removesAndUndoes = claude.step('Removes it, and takes it back', {
  do: [
    press('Remove from Connect'),
    Act.waitFor(text('Claude is removed.')),
    Act.waitFor(text('Claude').absent()),
    press('Undo'),
  ],
  to: computers,
  see: [text('Claude')],
});

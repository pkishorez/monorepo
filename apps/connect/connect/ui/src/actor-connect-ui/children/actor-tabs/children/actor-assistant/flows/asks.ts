import type { codingAgents } from '../../../../../../fakes/index.ts';

type Answer = Parameters<(typeof codingAgents.do)['Answer']>[0]['parts'];

export interface Ask {
  readonly prompt: string;
  readonly about: string;
  readonly answer: Answer;
  readonly last: string;
  readonly within?: number;
}

export interface Question extends Ask {
  readonly asks: string;
}

const paragraphs = (...all: ReadonlyArray<string>) => all.join('\n\n');

const LONG = Array.from(
  { length: 60 },
  (_, at) =>
    `${at + 1}. On day ${at + 1} you walk a little further than the day before, and rest where the view is good.`,
).join('\n');

export const week = (seconds: number): Ask => ({
  prompt: 'Plan my week',
  about: `Claude writes for ${seconds} s`,
  answer: [
    {
      says: paragraphs(
        'Here is a week with **room to breathe**.',
        '- Monday: the two calls you put off\n- Tuesday: writing, with no meetings\n- Wednesday: the dentist, then a walk\n- Thursday: writing again\n- Friday: loose ends, until lunch',
        'The weekend is free.',
      ),
      seconds,
    },
  ],
  last: 'The weekend is free.',
  within: seconds + 30,
});

export const dinner: Ask = {
  prompt: 'What can I cook tonight?',
  about: 'Claude thinks for 2 s, and writes for 4 s',
  answer: [
    { thinks: 'Something quick, with what is there.', seconds: 2 },
    {
      says: paragraphs(
        'Pasta with lemon and peas. It takes 15 minutes, and uses one pan.',
        'You have all of it at home.',
      ),
      seconds: 4,
    },
  ],
  last: 'You have all of it at home.',
};

export const thanks: Ask = {
  prompt: 'Thanks, that is all',
  about: 'Claude answers at once',
  answer: [{ says: 'Any time.' }],
  last: 'Any time.',
};

export const walk: Ask = {
  prompt: 'Plan a walk of 60 days',
  about: 'Claude writes a long answer at once',
  answer: [{ says: paragraphs(LONG, 'That is all 60 of them.') }],
  last: 'That is all 60 of them.',
};

export const story: Ask = {
  prompt: 'Tell me a story',
  about: 'Claude writes for 5 s, says nothing for 8 s, and goes on',
  answer: [
    {
      says: 'There was a lighthouse where nobody had lived for years.\n\n',
      seconds: 5,
    },
    { runs: 'sleep 8', seconds: 8 },
    { says: 'One night, its light was on.', seconds: 3 },
  ],
  last: 'One night, its light was on.',
};

export const tests: Ask = {
  prompt: 'Are my tests green?',
  about: 'Claude runs three things, and one fails',
  answer: [
    { thinks: 'I look at what changed first.', seconds: 1 },
    { runs: 'git status', prints: '2 files changed', seconds: 1 },
    {
      runs: 'pnpm test',
      prints: '1 failed: the total is off by one',
      isError: true,
      seconds: 4,
    },
    { runs: 'git diff', prints: '- total\n+ total + 1', seconds: 1 },
    { says: 'One test fails: the total is off by one.', seconds: 2 },
  ],
  last: 'One test fails: the total is off by one.',
};

export const helper: Ask = {
  prompt: 'Ask another agent to say banana',
  about: 'Claude starts another agent, and tells what it said',
  answer: [{ plays: 'subagent' }],
  last: 'The Haiku subagent replied "banana".',
};

export const broken: Ask = {
  prompt: 'Sum up my inbox',
  about: 'Claude writes for 3 s, and breaks',
  answer: [
    { says: 'You have 12 new messages, and', seconds: 3 },
    { fails: 'Claude is overloaded. Try again in a minute.' },
  ],
  last: 'Claude is overloaded. Try again in a minute.',
};

export const usedUp: Ask = {
  prompt: 'Write my report',
  about: 'Claude has nothing left for today',
  answer: [
    { fails: 'You have used all you have for now. It is back at 18:00.' },
  ],
  last: 'You have used all you have for now. It is back at 18:00.',
};

export const train: Question = {
  prompt: 'Book me a train to Oslo',
  about: 'Claude looks for 2 s, and asks which one',
  asks: 'Which train suits you?',
  answer: [
    { runs: 'trains --to Oslo', prints: 'Morning, Evening', seconds: 2 },
    { asks: 'Which train suits you?', options: ['Morning', 'Evening'] },
    { says: 'The one at 08:12 is yours.', seconds: 2, when: 'Morning' },
    { says: 'The one at 19:40 is yours.', seconds: 2, when: 'Evening' },
    { says: 'Then I leave it for now.', seconds: 1, when: 'skipped' },
  ],
  last: 'The one at 08:12 is yours.',
};

export const cleanUp: Question = {
  prompt: 'Clean up my downloads',
  about: 'Claude looks for 2 s, and asks before it deletes',
  asks: 'May I delete 3 old installers?',
  answer: [
    { runs: 'ls ~/Downloads', prints: 'three installers', seconds: 2 },
    {
      asks: 'May I delete 3 old installers?',
      options: ['Delete them', 'Keep them'],
    },
    { runs: 'rm ~/Downloads/*.dmg', seconds: 1, when: 'Delete them' },
    {
      says: 'They are gone, and 2 GB is free.',
      seconds: 1,
      when: 'Delete them',
    },
    { says: 'I left them where they are.', seconds: 1, when: 'Keep them' },
    { says: 'I left them where they are.', seconds: 1, when: 'skipped' },
  ],
  last: 'They are gone, and 2 GB is free.',
};

export const showsTodos = (count: number): Ask => ({
  prompt: count === 2 ? 'What is on my list?' : 'Show me the whole list',
  about: `Claude shows ${count} of them, as a card`,
  answer: [
    {
      uses: 'todos_show_todos',
      args: { todoIds: Array.from({ length: count }, (_, at) => `${at + 1}`) },
    },
    { says: 'Here you go.', seconds: 1 },
  ],
  last: 'Here you go.',
});

export const refused: Ask = {
  prompt: 'And tomorrow?',
  about: 'Claude may not answer',
  answer: [],
  last: 'Claude is not signed in. Sign in with it in a terminal.',
};

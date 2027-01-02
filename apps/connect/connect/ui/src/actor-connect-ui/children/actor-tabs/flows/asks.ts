import type { accounts } from '../../../../fakes/index.ts';
import { facts } from './places.ts';
import type { Chat } from './places.ts';

type Answer = Parameters<(typeof accounts.do)['Answer']>[0]['parts'];

export interface Ask extends Chat {
  readonly about: string;
  readonly answer: Answer;
  readonly ends: string;
  readonly needs?: ReadonlyArray<string>;
  readonly unless?: ReadonlyArray<string>;
}

export interface Lasting extends Ask {
  readonly begins: string;
}

export interface Endless extends Lasting {
  readonly goesOn: string;
}

export interface Offer extends Ask {
  readonly replies: Readonly<Record<'done' | 'refused', string>>;
}

export interface Question<Choice extends string = never> extends Ask {
  readonly replies: Readonly<Record<Choice | 'skipped', string>>;
}

const question = (text: string, ...labels: ReadonlyArray<string>) => ({
  question: text,
  options: labels.map((label) => ({ label })),
});

const day = (at: number) =>
  `On day ${at} you walk a little further than the day before, and rest where the view is good.`;

const days = (count: number) =>
  Array.from({ length: count }, (_, at) => `${at + 1}. ${day(at + 1)}`).join(
    '\n',
  );

export const week: Lasting = {
  prompt: 'Plan my week',
  begins: 'Here is a walk for every day.',
  about: 'The answer is long, and comes a few words at a time',
  answer: [
    {
      says: `Here is a walk for every day.\n\nThere is **room to breathe** in between.\n\n${days(24)}\n\nThe weekend is free.`,
    },
  ],
  ends: 'The weekend is free.',
};

export const sunday: Chat = { prompt: 'Keep Sunday free' };

export const summer: Endless = {
  prompt: 'Plan my summer',
  about: 'The answer is very long, and still written at the end',
  begins: 'Here is a walk for every day of it.',
  goesOn: day(4),
  answer: [
    {
      says: `Here is a walk for every day of it.\n\n${days(60)}\n\nThen it is autumn.`,
    },
  ],
  ends: 'Then it is autumn.',
};

export const instantWalk: Ask = {
  prompt: 'Plan a walk of 60 days',
  about: 'The answer is long, and there at once',
  answer: [{ says: `${days(60)}\n\nThat is all 60 of them.`, atOnce: true }],
  ends: 'That is all 60 of them.',
};

export const firstHalf = 'What can I cook';

export const secondHalf = 'tonight?';

export const dinner: Ask = {
  prompt: `${firstHalf} ${secondHalf}`,
  about: 'It thinks first, then answers',
  answer: [
    { thinks: 'Something quick, with what is there.' },
    {
      says: 'Pasta with lemon and peas. It takes 15 minutes, and uses one pan.\n\nYou have all of it at home.',
    },
  ],
  ends: 'You have all of it at home.',
};

export const thanks: Ask = {
  prompt: 'Thanks, that is all',
  about: 'The answer is two words',
  answer: [{ says: 'Any time.' }],
  ends: 'Any time.',
};

export const pausingStory: Lasting = {
  prompt: 'Tell me a story',
  begins: 'This one is about a light.',
  about: 'It writes, falls silent, and goes on',
  answer: [
    {
      says: 'This one is about a light.\n\nThere was a lighthouse where nobody had lived for years. The boats had learned to find their way without it, and the path up to its door was lost under the grass. Children told each other that the last keeper had left a cup of tea on the table, and that it was still warm.\n\n',
    },
    { runs: 'sleep 1' },
    {
      says: 'Then came a winter with more fog than anyone could remember. Three boats were out, and nobody on the shore could do more than wait, and listen, and count the bells.\n\nThat night, its light was on.',
    },
  ],
  ends: 'That night, its light was on.',
};

export const garage: Lasting = {
  prompt: 'How do I clear my garage?',
  begins: 'Take a day for each corner.',
  about: 'It writes for a while, looks something up, and goes on',
  answer: [
    { says: `Take a day for each corner.\n\n${days(16)}\n\n` },
    { runs: 'sleep 1' },
    { says: 'The dump is open until six.\n\nThen the car fits again.' },
  ],
  ends: 'Then the car fits again.',
};

export const tests: Ask = {
  prompt: 'Are my tests green?',
  about: 'It runs three things, and one fails',
  answer: [
    { thinks: 'I look at what changed first.' },
    { runs: 'git status', prints: '2 files changed' },
    {
      runs: 'pnpm test',
      prints: '1 failed: the total is off by one',
      isError: true,
    },
    { runs: 'git diff', prints: '- total\n+ total + 1' },
    { says: 'One test fails: the total is off by one.' },
  ],
  ends: 'One test fails: the total is off by one.',
};

export const helper: Ask = {
  prompt: 'Ask another agent to say banana',
  about: 'Claude starts another agent, and tells what it said',
  answer: [{ plays: 'subagent' }],
  ends: 'The Haiku subagent replied "banana".',
  unless: [facts.signedOut, facts.chatGpt],
};

export const album: Ask & { readonly agents: readonly [string, string] } = {
  prompt: 'Make an album of my garden',
  about:
    'It looks at two pictures, then asks an agent, which asks another in turn',
  answer: [
    { plays: 'garden-album-begins' },
    { says: 'Two agents help me.' },
    { plays: 'garden-album-ends' },
    { says: 'Your album begins with the roses.' },
  ],
  agents: ['Sort the pictures', 'Check the light'],
  ends: 'Your album begins with the roses.',
  unless: [facts.signedOut, facts.chatGpt],
};

export const printing: Ask & { readonly agent: string } = {
  prompt: 'Print it for me',
  about: 'The agent it asks fails',
  answer: [
    { plays: 'garden-album-not-printed' },
    { says: 'There is no paper. I print it once there is.' },
  ],
  agent: 'Print the album',
  ends: 'There is no paper. I print it once there is.',
  unless: [facts.signedOut, facts.chatGpt],
};

export const seeds: Ask = {
  prompt: 'What can I sow this month?',
  about: 'Its answer has headings, lists, a table, a quote and code',
  answer: [
    {
      says: [
        '## Under glass',
        'Start these **now**, on a warm *windowsill*:',
        '1. Tomatoes\n2. Peppers\n3. Basil',
        '## In the open',
        '- Peas\n- Spinach\n- Broad beans, in `2` rows',
        '| Seed | Days | Depth |\n| --- | --- | --- |\n| Peas | 10 | 4 cm |\n| Spinach | 8 | 2 cm |\n| Broad beans | 14 | 5 cm |',
        '> Sow dry, and set out wet.',
        'To be reminded, add this:',
        '```sh\nremind --every 2d "Water the seeds"\n```',
        'All of it fits in one bed.',
      ].join('\n\n'),
    },
  ],
  ends: 'All of it fits in one bed.',
};

export const garden: Ask = {
  prompt: 'What do I have about the garden?',
  about: 'It shows a picture, a video, two files, and one that is gone',
  answer: [
    {
      says: [
        'This is what I found.',
        '![The garden in May](/Users/ada/Pictures/garden.png)',
        '![The waves](~/Movies/waves.mp4)',
        '- [The lease](~/Documents/lease.pdf)\n- [A drawing](~/Documents/drawing.pdf)',
        'The plan for Monday is in [your notes](~/Documents/notes.txt).',
      ].join('\n\n'),
    },
  ],
  ends: 'This is what I found.',
};

export const buildJob: Endless = {
  prompt: 'Build my site',
  begins: 'The build is done.',
  goesOn: day(4),
  about: 'It starts a job, and goes on by itself when that ends',
  answer: [
    { plays: 'job' },
    { plays: 'wakes' },
    {
      says: `The build is done.\n\n${days(60)}\n\nI looked at every page.`,
    },
  ],
  ends: 'I looked at every page.',
  unless: [facts.signedOut, facts.chatGpt],
};

export const siteJob: Ask = {
  prompt: 'Build my photo site',
  about: 'It starts a job, answers, and the job runs on',
  answer: [
    { plays: 'site-build-begins' },
    { says: 'It builds. I tell you once it is done.' },
  ],
  ends: 'It builds. I tell you once it is done.',
  unless: [facts.signedOut, facts.chatGpt],
};

export const siteIsBuilt: Ask = {
  prompt: 'Is it done?',
  about: 'The job ends, and Claude says so',
  answer: [{ plays: 'site-build-ends' }, { says: 'Yes, your site is there.' }],
  ends: 'Yes, your site is there.',
  unless: [facts.signedOut, facts.chatGpt],
};

export const overloadedInbox: Lasting = {
  prompt: 'Sum up my inbox',
  begins: 'I look through your new messages.',
  about: 'It breaks halfway through its answer',
  answer: [
    { says: 'I look through your new messages.' },
    { runs: 'mail --unread', prints: '12 new' },
    { runs: 'mail --read-all', prints: '12 read' },
    { says: 'You have 12 new messages, and' },
    { fails: 'Claude is overloaded. Try again in a minute.' },
  ],
  ends: 'Claude is overloaded. Try again in a minute.',
};

export const usedUpReport: Ask = {
  prompt: 'Write my report',
  about: 'There is nothing left to use today',
  answer: [
    { fails: 'You have used all you have for now. It is back at 18:00.' },
  ],
  ends: 'You have used all you have for now. It is back at 18:00.',
};

export const whileSignedOut: Ask = {
  prompt: 'And tomorrow?',
  about: 'Claude is signed out, and may not answer',
  answer: [],
  ends: 'This account is not signed in.',
  needs: [facts.signedOut],
  unless: [],
};

export const train: Lasting & Question<'Morning' | 'Evening'> = {
  prompt: 'Book me a train to Oslo',
  begins: 'I look for trains to Oslo.',
  about: 'It looks for trains, and asks which one',
  answer: [
    { says: 'I look for trains to Oslo.' },
    { runs: 'trains --to Oslo', prints: 'Morning, Evening' },
    { runs: 'seats --free', prints: 'Morning, Evening' },
    { asks: [question('Which train suits you?', 'Morning', 'Evening')] },
    { says: 'The one at 08:12 is yours.', when: 'Morning' },
    { says: 'The one at 19:40 is yours.', when: 'Evening' },
    { says: 'Then I leave it for now.', when: 'skipped' },
  ],
  ends: 'Which train suits you?',
  replies: {
    Morning: 'The one at 08:12 is yours.',
    Evening: 'The one at 19:40 is yours.',
    skipped: 'Then I leave it for now.',
  },
};

export const cleanUp: Question<'Delete them' | 'Keep them'> = {
  prompt: 'Clean up my downloads',
  about: 'It looks around, and asks before it deletes',
  answer: [
    { runs: 'ls ~/Downloads', prints: 'three installers' },
    {
      asks: [
        question('May I delete 3 old installers?', 'Delete them', 'Keep them'),
      ],
    },
    { runs: 'rm ~/Downloads/*.dmg', when: 'Delete them' },
    { says: 'They are gone, and 2 GB is free.', when: 'Delete them' },
    { says: 'I left them where they are.', when: 'Keep them' },
    { says: 'I left them where they are.', when: 'skipped' },
  ],
  ends: 'May I delete 3 old installers?',
  replies: {
    'Delete them': 'They are gone, and 2 GB is free.',
    'Keep them': 'I left them where they are.',
    skipped: 'I left them where they are.',
  },
};

export const seat: Question<'Window' | 'Aisle'> = {
  prompt: 'Find me a seat',
  about: 'It asks where you like to sit',
  answer: [
    { asks: [question('Where do you like to sit?', 'Window', 'Aisle')] },
    { says: 'By the window it is.', when: 'Window' },
    { says: 'On the aisle it is.', when: 'Aisle' },
    { says: 'I take any seat that is free.', when: 'skipped' },
  ],
  ends: 'Where do you like to sit?',
  replies: {
    Window: 'By the window it is.',
    Aisle: 'On the aisle it is.',
    skipped: 'I take any seat that is free.',
  },
};

export const lunch: Question<'Soup' | 'Bread' | 'Something cold, with lemon'> =
  {
    prompt: 'Order my lunch',
    about: 'It asks, and you answer in your own words',
    answer: [
      { asks: [question('What would you like?', 'Soup', 'Bread')] },
      { says: 'Soup is on its way.', when: 'Soup' },
      { says: 'Bread is on its way.', when: 'Bread' },
      {
        says: 'A cold lemon salad is on its way.',
        when: 'Something cold, with lemon',
      },
      { says: 'No lunch today, then.', when: 'skipped' },
    ],
    ends: 'What would you like?',
    replies: {
      Soup: 'Soup is on its way.',
      Bread: 'Bread is on its way.',
      'Something cold, with lemon': 'A cold lemon salad is on its way.',
      skipped: 'No lunch today, then.',
    },
  };

export const trip: Question<'all' | 'some'> = {
  prompt: 'Plan a weekend away',
  about: 'It asks three things at once',
  answer: [
    {
      asks: [
        {
          question: 'Where do you want to go?',
          options: [
            { label: 'By the sea', description: 'Two hours, and a beach' },
            { label: 'In the mountains', description: 'Four hours, and snow' },
          ],
        },
        {
          ...question('What do you like to do?', 'Walk', 'Swim', 'Eat well'),
          isMany: true,
        },
        question('How do you travel?', 'By train', 'By car'),
      ],
    },
    {
      says: 'The train at nine, long walks and a good table.',
      when: 'By the sea, Walk, Eat well, By train',
    },
    {
      says: 'The train at nine, and the rest is open.',
      when: 'By the sea, By train',
    },
    { says: 'Then I surprise you.', when: 'skipped' },
  ],
  ends: 'Where do you want to go?',
  replies: {
    all: 'The train at nine, long walks and a good table.',
    some: 'The train at nine, and the rest is open.',
    skipped: 'Then I surprise you.',
  },
};

const showsTodos = (prompt: string, count: number): Ask => ({
  prompt,
  about: `It shows ${count} todos, as a card`,
  answer: [
    {
      uses: 'todos_show_todos',
      args: { todoIds: Array.from({ length: count }, (_, at) => `${at + 1}`) },
    },
    { says: 'Here you go.' },
  ],
  ends: 'Here you go.',
  needs: [facts.todos],
});

export const twoTodos = showsTodos('What is on my list?', 2);

export const todosRefused: Ask = {
  ...twoTodos,
  prompt: 'What is left for today?',
  about: 'Claude reaches for it anyway, and is refused',
  answer: [
    { uses: 'todos_show_todos', args: { todoIds: ['1', '2'] } },
    { says: 'Todos is switched off in this chat.' },
  ],
  ends: 'Todos is switched off in this chat.',
};

export const todosAgain: Ask = { ...twoTodos, prompt: 'And now?' };

export const tenTodos = showsTodos('Show me the whole list', 10);

export const offers = (offer: Offer): Offer => ({
  ...offer,
  answer: [
    ...offer.answer,
    { says: offer.replies.done, when: 'done' },
    { says: offer.replies.refused, when: 'refused' },
  ],
});

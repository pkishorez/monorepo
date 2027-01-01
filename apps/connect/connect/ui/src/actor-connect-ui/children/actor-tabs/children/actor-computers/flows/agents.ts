import { Act, Locator } from '@kestack/kabuki/fake';
import {
  accounts,
  assistantData,
  macbook,
  net,
} from '../../../../../../fakes/index.ts';
import {
  accountPage,
  AWAY,
  button,
  computers,
  facts,
  goesBack,
  modelsPage,
  onMacbook,
  press,
} from './places.ts';

const { label, role, text } = Locator;

const WORK = 'Claude Work';

const DEEPSEEK = 'DeepSeek';

const NOT_READY = [facts.missing, facts.old, facts.oldElsewhere];

const givesCode = (code: string) => [
  press('Enter the code'),
  Act.type(label('Code'), code),
  press('Sign in'),
];

const givesKey = (key: string) => [
  press('Enter the key'),
  Act.type(label('API key'), key),
  press('Sign in'),
];

const opensClaudeWhen = (
  name: string,
  see: ReadonlyArray<Locator>,
  needs: ReadonlyArray<string>,
  unless: ReadonlyArray<string>,
) =>
  computers.step(name, {
    do: [Act.click(text('Claude'))],
    to: accountPage,
    see,
    needs,
    unless: [...AWAY, facts.several, facts.onClaude, ...unless],
    gives: [facts.onClaude],
  });

export const opensClaude = opensClaudeWhen(
  'Opens Claude',
  [button('Name, Claude')],
  [],
  NOT_READY,
);

export const signsInAtOnce = accountPage.step('Signs in with the right code', {
  do: [
    onMacbook(accounts.do.AcceptCodes()),
    press('Sign in'),
    ...givesCode('right'),
  ],
  see: [text('Usage'), button('Sign out')],
  needs: [facts.signedOut, facts.onClaude],
  ends: [facts.signedOut],
});

export const codeIsRefused = accountPage.step('Signs in with a wrong code', {
  do: [
    onMacbook(accounts.do.RefuseCodes()),
    press('Sign in'),
    ...givesCode('wrong'),
  ],
  see: [text('That code was not accepted. Try again.')],
  needs: [facts.signedOut, facts.onClaude],
});

export const signsIn = accountPage.step('Tries again, with the right code', {
  do: [
    onMacbook(accounts.do.AcceptCodes()),
    press('Try again'),
    ...givesCode('right'),
  ],
  see: [text('Usage'), button('Sign out')],
  needs: [facts.signedOut, facts.onClaude],
  ends: [facts.signedOut],
});

export const renames = accountPage.step(`Calls it ${WORK}`, {
  do: [
    press('Name, Claude'),
    Act.type(label('Name'), WORK),
    press('Save name'),
  ],
  see: [button(`Name, ${WORK}`)],
  needs: [facts.onClaude],
  unless: [facts.signedOut, ...NOT_READY],
});

const lines = [macbook.address, macbook.launcher].map((host) => ({ host }));

const NAMED = 'a new name for Claude';

const REFUSED = 'a name that was refused';

const callsIt = [
  press('Name, Claude'),
  Act.type(label('Name'), WORK),
  press('Save name'),
];

export const renamesWhileAway = accountPage.step(
  `The line drops, and you call it ${WORK}`,
  {
    about: 'The new name shows at once, and waits for the Computer',
    do: [
      ...lines.map((line) => net.do.Cut(line)),
      Act.waitFor(text(`${macbook.name} is away`)),
      ...callsIt,
      Act.waitFor(button(`Name, ${WORK}`)),
      goesBack,
    ],
    to: computers,
    see: [text(WORK), text('In queue')],
    needs: [facts.onClaude],
    unless: [facts.signedOut, ...NOT_READY],
    gives: [facts.noLine, NAMED],
  },
);

export const nameIsThere = computers.step('Its new name is saved', {
  do: [Act.waitFor(text('In queue').absent())],
  see: [text(WORK), button('Add an account')],
  needs: [NAMED],
  unless: [facts.noLine],
  ends: [NAMED],
});

export const renameIsRefused = accountPage.step(
  `Calls it ${WORK}, with no room on the disk`,
  {
    about: 'The old name comes back, and its ⓘ says why',
    do: [
      onMacbook(assistantData.do.StopKeeping()),
      ...callsIt,
      press('Why “Name” is not saved'),
    ],
    see: [
      text('“Name” is not saved'),
      text('The disk of this Computer is full'),
      text(`Call it “${WORK}”`),
    ],
    needs: [facts.onClaude],
    unless: [facts.signedOut, ...NOT_READY],
    gives: [REFUSED],
  },
);

export const renamesAgain = accountPage.step('Makes room, and tries again', {
  do: [onMacbook(assistantData.do.KeepAgain()), press('Try again')],
  see: [button(`Name, ${WORK}`), button('Why “Name” is not saved').absent()],
  needs: [REFUSED],
  ends: [REFUSED],
});

export const signsOut = accountPage.step('Signs out of it', {
  do: [
    press('Sign out'),
    Act.waitFor(text('Sign out of Claude?')),
    press('Sign out'),
  ],
  to: computers,
  see: [text('Claude').absent(), button('Add an account')],
  needs: [facts.onClaude],
  unless: [facts.signedOut, ...NOT_READY],
});

export const goesBackRenamed = accountPage.step('Goes back, to its new name', {
  do: [goesBack],
  to: computers,
  see: [text(WORK)],
  needs: [facts.onClaude],
  unless: [facts.signedOut, ...NOT_READY],
});

export const goesBackToChatGpt = accountPage.step(
  'Goes back, and ChatGPT is there',
  {
    do: [goesBack],
    to: computers,
    see: [text('ChatGPT'), text('Plus · 85% left this week')],
    needs: [facts.chatGpt],
  },
);

export const goesBackToOpus = modelsPage.step('Goes back to the Computer', {
  do: [goesBack],
  to: computers,
  see: [text('New chats use Opus')],
  needs: [facts.favourites],
});

export const startsChatGpt = computers.step('Adds ChatGPT, and signs in', {
  about: 'Its page wants the code that Connect shows',
  do: [press('Add an account'), press('ChatGPT'), press('Sign in')],
  to: accountPage,
  see: [
    text('ABCD-12345'),
    role('link', { name: 'Copy code and open ChatGPT' }),
    text('Waiting for you to approve…'),
  ],
  unless: [...AWAY, facts.several, facts.chatGpt, facts.signingIn],
  gives: [facts.signingIn],
});

export const cancels = accountPage.step('Cancels, and starts again', {
  do: [
    press('Cancel'),
    Act.waitFor(text('ABCD-12345').absent()),
    press('Sign in'),
  ],
  see: [text('ABCD-12345')],
  needs: [facts.signingIn],
});

export const approves = accountPage.step('Says yes on ChatGPT’s page', {
  do: [
    onMacbook(
      accounts.do.SignIn({
        account: 'openai',
        email: 'ada@kestack.dev',
        plan: 'Plus',
      }),
    ),
  ],
  see: [
    text('ChatGPT is connected'),
    text('ada@kestack.dev'),
    text('Usage'),
    button('Sign out'),
  ],
  needs: [facts.signingIn],
  ends: [facts.signingIn],
  gives: [facts.chatGpt],
});

const findsDeepSeek = [
  press('Add an account'),
  Act.click(text('Another provider')),
  Act.type(label('Search providers'), 'deep'),
  press(DEEPSEEK),
];

const keyIsTaken = [
  text(`${DEEPSEEK} is connected`),
  text('Signed in'),
  button('See its models, 1'),
];

export const addsWithRightKey = computers.step(
  `Finds ${DEEPSEEK}, and gives its key`,
  {
    do: [
      onMacbook(accounts.do.AcceptCodes()),
      ...findsDeepSeek,
      ...givesKey('right'),
    ],
    to: accountPage,
    see: keyIsTaken,
    unless: [...AWAY, facts.several, facts.withKey],
    gives: [facts.withKey],
  },
);

export const goesBackToAll = accountPage.step('Goes back to all three', {
  do: [goesBack],
  to: computers,
  see: [text(WORK), text('ChatGPT'), text(DEEPSEEK)],
  needs: [facts.chatGpt, facts.withKey],
});

export const addsWithKey = computers.step(
  `Finds ${DEEPSEEK}, and gives a wrong key`,
  {
    do: [
      onMacbook(accounts.do.RefuseCodes()),
      ...findsDeepSeek,
      ...givesKey('wrong'),
    ],
    to: accountPage,
    see: [
      text(
        'That didn’t work: That key was not accepted. Check it and try again.',
      ),
      button('Enter the key'),
    ],
    unless: [...AWAY, facts.several, facts.withKey],
    gives: [facts.withKey],
  },
);

export const givesRightKey = accountPage.step('Gives the right key', {
  do: [onMacbook(accounts.do.AcceptCodes()), ...givesKey('right')],
  see: keyIsTaken,
  needs: [facts.withKey],
});

export const installs = accountPage.step('Installs Claude', {
  do: [press('Install'), Act.waitFor(text('Installing Claude…'))],
  see: [button('Sign out')],
  needs: [facts.missing, facts.onClaude],
  ends: [facts.missing],
});

export const opensMissing = opensClaudeWhen(
  'Opens Claude, which is not installed',
  [button('Install')],
  [facts.missing],
  [],
);

export const opensOld = opensClaudeWhen(
  'Opens Claude, which needs an update',
  [text('claude update'), button('Update')],
  [facts.old],
  [],
);

export const updateFails = accountPage.step('Updates it, which fails', {
  do: [onMacbook(accounts.do.StopDownloads()), press('Update')],
  see: [text('Claude Code could not be downloaded.'), button('Try again')],
  needs: [facts.old, facts.onClaude],
});

export const updates = accountPage.step('Tries again, and it is updated', {
  do: [onMacbook(accounts.do.LetDownloads()), press('Try again')],
  see: [button('Sign out')],
  needs: [facts.old, facts.onClaude],
  ends: [facts.old],
});

export const isToldToUpdate = opensClaudeWhen(
  'Opens Claude, and is asked to update it there',
  [
    text(
      `${macbook.name} has Claude Code 2.0.14, which is too old for Connect. Please update it on ${macbook.name}.`,
    ),
    button('Check again'),
  ],
  [facts.oldElsewhere],
  [],
);

export const starsTwo = computers.step('Stars Sonnet and Opus', {
  do: [
    Act.click(text('Favourite models')),
    press('Sonnet in Favourites'),
    press('Opus in Favourites'),
    Act.click(role('tab', { name: 'Favourites' })),
  ],
  to: modelsPage,
  see: [
    text('New chats start with Sonnet.'),
    button('Opus, Claude · Automatic'),
  ],
  unless: [...AWAY, facts.several, facts.signedOut, ...NOT_READY],
  gives: [facts.favourites],
});

export const makesOpusFirst = modelsPage.step('Lets Opus start new chats', {
  do: [press('Opus, Claude · Automatic'), press('Start new chats with it')],
  see: [text('New chats start with Opus.')],
  needs: [facts.favourites],
});

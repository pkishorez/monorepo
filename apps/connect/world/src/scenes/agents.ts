import { Locator } from '@kestack/kabuki/fake';
import {
  button,
  computers,
  device,
  press,
  pressText,
  scene,
  text,
} from './shared.ts';

const ADA = 'Ada-MacBook';

const CLAUDE = '/Users/ada/.claude';

const SIGN_IN = 'claude auth login';

const picks = (name: string) => scene.click(Locator.role('option', { name }));

const chooses = (name: string) => scene.click(Locator.role('radio', { name }));

const opensClaude = [press(ADA), pressText('Claude')];

const addsWork = [
  press(ADA),
  press('Add an agent'),
  picks('.claude-work, Claude'),
];

const onClaudesPage = [
  scene('chooses its model and how much it thinks', {
    steps: [
      press('Model, Automatic'),
      chooses('Opus'),
      press('Done'),
      press('Thinking, Automatic'),
      chooses('High'),
      press('Done'),
    ],
    see: [button('Model, Opus'), button('Thinking, High')],
    next: [
      scene('chooses a model that can’t think that much', {
        about: 'Thinking goes back to Automatic, and then has no choice.',
        steps: [press('Model, Opus'), chooses('Haiku'), press('Done')],
        see: [button('Model, Haiku')],
      }),
      scene('the Computer goes offline', {
        about: 'What it said last stays, and nothing can be changed.',
        steps: [computers.goOffline(ADA)],
        see: [text(`${ADA} is away`), text('Opus')],
      }),
    ],
  }),
  scene('renames it', {
    steps: [
      press('Name, Claude'),
      scene.type(Locator.label('Name'), 'My Claude'),
      press('Save name'),
    ],
    see: [button('Name, My Claude')],
  }),
  scene('removes it', {
    steps: [press('Remove from Connect')],
    see: [text('Claude is removed.'), button('Undo')],
    next: [
      scene('puts it back with Undo', {
        steps: [press('Undo')],
        see: [text('ada@kestack.dev · Max')],
      }),
    ],
  }),
];

const withTwoAccounts = [
  scene('uses the second one first', {
    steps: [pressText('Claude work'), pressText('Use this one first')],
    see: [text('Choose another agent to change this')],
    next: [
      scene('goes back with the phone’s own Back, one page at a time', {
        steps: [device.pressesBack],
        see: [text('Used first'), text('ada@kestack.dev · Max')],
      }),
    ],
  }),
  scene('tries to add its folder again', {
    steps: [press('Add an agent')],
    see: [text('Already added')],
  }),
  scene('wants another folder for the first one', {
    about: 'A folder of Codex can’t be the home of Claude.',
    steps: [pressText('Claude'), press('Home folder, ~/.claude')],
    see: [text('This is Codex, not Claude')],
  }),
];

const whatGoesWrong = [
  scene('Claude is signed out, and opens it', {
    steps: [
      computers.signOutOfAgent(ADA, CLAUDE),
      ...opensClaude,
      press('Check again'),
    ],
    see: [text(`Sign in on ${ADA}`), text(SIGN_IN)],
    next: [
      scene('signs in there, and checks again', {
        steps: [
          computers.signInToAgent(ADA, CLAUDE, 'grace@kestack.dev'),
          press('Check again'),
        ],
        see: [text('grace@kestack.dev')],
      }),
      scene('checks again, and the answer is slow', {
        steps: [computers.holdAgents(ADA), press('Check again')],
        see: [button('Checking…'), text(`Sign in on ${ADA}`)],
      }),
    ],
  }),
  scene('Claude fails to start, and opens it', {
    steps: [
      computers.breakAgent(ADA, CLAUDE),
      ...opensClaude,
      press('Check again'),
    ],
    see: [text('Claude doesn’t answer'), text('Claude Code did not start')],
  }),
  scene('its disk is full, and adds an account', {
    about: 'The new agent goes again, and the page says why.',
    steps: [computers.fillDisk(ADA), ...addsWork],
    see: [text('That didn’t work: The disk of this Computer is full')],
  }),
];

export const onAgents = [
  scene('opens a Computer, and sees its agents', {
    steps: [press(ADA)],
    see: [text('ada@kestack.dev · Max'), text('Not installed')],
    next: [
      scene('opens Claude', {
        steps: [pressText('Claude')],
        see: [button('Model, Automatic'), text('ada@kestack.dev')],
        next: onClaudesPage,
      }),
      scene('opens Codex, which isn’t installed', {
        steps: [pressText('Codex')],
        see: [
          text(`Install Codex on ${ADA}`),
          text('npm install -g @openai/codex'),
        ],
      }),
      scene('looks for the folder of another account', {
        steps: [press('Add an agent')],
        see: [text('Claude and Codex here'), text('.claude-work')],
      }),
    ],
  }),
  scene('adds a second Claude account', {
    steps: addsWork,
    see: [text('Claude work'), text('ada@work.kestack.dev · Team')],
    next: withTwoAccounts,
  }),
  scene('looks at its agents and goes back, and then something goes wrong', {
    steps: [press(ADA), device.pressesBack],
    see: [button(ADA)],
    next: whatGoesWrong,
  }),
];

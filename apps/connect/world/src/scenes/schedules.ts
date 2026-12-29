import { Locator } from '@kestack/kabuki/fake';
import {
  button,
  choose,
  computers,
  device,
  press,
  pressText,
  says,
  scene,
  starts,
  text,
} from './shared.ts';

const ADA = 'Ada-MacBook';

const WHAT = 'Clean up my todos';

const FULL = 'The disk of this Computer is full';

const REFUSED =
  'The User said no, so nothing was changed. Do not ask again unless they bring it up.';

const SHORT = 'Always keep answers short.';

const METRIC = 'Use kilometres.';

const MONDAYS = 'Every Monday at 09:00';

const plan = {
  what: WHAT,
  days: ['Monday'],
  time: '09:00',
};

const use = (tool: string, input: object) =>
  `Use ${tool} ${JSON.stringify(input)}`;

const toSwitch = Locator.role('switch', { name: WHAT });

const tab = (name: string) => scene.click(Locator.role('tab', { name }));

const picks = (field: string, option: string) => [
  scene.click(Locator.role('combobox', { name: field })),
  scene.click(Locator.role('option', { name: option })),
];

const isGone = text('Not scheduled any more');

const inTheTab = [
  scene('pauses it', {
    steps: [scene.click(toSwitch)],
    see: [text(`Paused · ${MONDAYS}`)],
    next: [
      scene('turns it on again', {
        steps: [scene.click(toSwitch)],
        see: [text(MONDAYS)],
      }),
      scene('sleeps past its time, and nothing is done', {
        steps: [computers.sleepFor(ADA, 8), pressText(WHAT)],
        see: [text(`You said: ${WHAT}`).absent(), button('Change')],
      }),
    ],
  }),
  scene('removes it in its chat, and goes back', {
    steps: [pressText(WHAT), press('Change'), press('Remove'), press('Close')],
    see: [text(`“${WHAT}” is not scheduled any more.`), text(MONDAYS).absent()],
    next: [
      scene('puts it back with Undo', {
        steps: [press('Undo')],
        see: [text(MONDAYS)],
      }),
    ],
  }),
  scene('the disk fills up, and it stays as it was', {
    steps: [computers.fillDisk(ADA), scene.click(toSwitch)],
    see: [text(`That didn’t work: ${FULL}`), text(MONDAYS)],
  }),
];

const onceScheduled = [
  scene('changes when, in the chat', {
    steps: [
      press('Change'),
      ...picks('Repeat', 'Weekdays'),
      ...picks('Time', '07:30'),
      press('Save'),
    ],
    see: [text('Weekdays at 07:30')],
    next: [
      scene('removes it there, and puts it back', {
        steps: [press('Change'), press('Remove'), press('Undo')],
        see: [text('Weekdays at 07:30'), isGone.absent()],
      }),
    ],
  }),
  scene('sleeps past its time, and it is done once, late', {
    about: 'It starts with nothing but its own words.',
    steps: [computers.sleepFor(ADA, 8)],
    see: [text(`You said: ${WHAT}`), text(MONDAYS)],
    next: [
      scene('goes on in the same chat', {
        steps: says('Thanks'),
        see: [text('You said: Thanks')],
      }),
    ],
  }),
  scene('removes the chat, and it stays scheduled', {
    steps: [press('More for this chat'), choose('Remove'), tab('Scheduled')],
    see: [
      text('The chat is removed. What it scheduled goes on.'),
      text(MONDAYS),
    ],
    next: [
      scene('sleeps past its time, and a new chat does it', {
        steps: [tab('Chats'), computers.sleepFor(ADA, 8)],
        see: [text('No chats now. Ask for anything below.').absent()],
        next: [
          scene('opens it from what is scheduled', {
            steps: [tab('Scheduled'), pressText(WHAT)],
            see: [text(`You said: ${WHAT}`), text(MONDAYS)],
          }),
        ],
      }),
      scene('changes when, without a chat to open', {
        steps: [pressText(WHAT), ...picks('Time', '07:30'), press('Save')],
        see: [text('Every Monday at 07:30')],
      }),
    ],
  }),
  scene('goes back, and looks at what is scheduled', {
    steps: [device.pressesBack, tab('Scheduled')],
    see: [text(MONDAYS), toSwitch],
    next: inTheTab,
  }),
];

const beforeItIsScheduled = [
  scene('says yes', {
    steps: [press('Schedule it')],
    see: [toSwitch, text(MONDAYS), button('Schedule it').absent()],
    next: onceScheduled,
  }),
  scene('chooses another time first', {
    steps: [
      press('Another time'),
      ...picks('Repeat', 'Every day'),
      ...picks('Time', '18:00'),
      press('Schedule it then'),
    ],
    see: [toSwitch, text('Every day at 18:00')],
  }),
  scene('says no', {
    steps: [press('No')],
    see: [text(REFUSED), text('Schedule this?').absent()],
  }),
];

const rememberedNow = [
  scene('starts another chat, which knows it', {
    steps: [device.pressesBack, ...starts('What do you remember?')],
    see: [text(`You said: ${SHORT}`)],
  }),
  scene('takes it back in the chat, and then not', {
    steps: [press('Forget'), press('Undo')],
    see: [text('Remembered for every chat')],
  }),
  scene('looks at what it remembers, and has it forgotten', {
    steps: [
      device.pressesBack,
      tab('Memory'),
      pressText(SHORT),
      press('Forget'),
    ],
    see: [text(`“${SHORT}” is forgotten.`), button('Undo')],
    next: [
      scene('puts it back with Undo', {
        steps: [press('Undo')],
        see: [text(SHORT)],
      }),
    ],
  }),
];

const inMemory = [
  scene('says something to remember there, and a new chat knows it', {
    steps: [
      scene.type(Locator.role('textbox', { name: 'What to remember' }), SHORT),
      press('Remember'),
      tab('Chats'),
      ...starts('What do you remember?'),
    ],
    see: [text(`You said: ${SHORT}`)],
  }),
  scene('says something to remember there, and edits it', {
    steps: [
      scene.type(Locator.role('textbox', { name: 'What to remember' }), SHORT),
      press('Remember'),
      pressText(SHORT),
      scene.type(
        Locator.role('textbox', { name: 'Every new chat knows' }),
        METRIC,
      ),
      press('Save'),
    ],
    see: [text(METRIC), text(SHORT).absent()],
  }),
  scene('the disk fills up, and it says that it could not remember', {
    steps: [
      computers.fillDisk(ADA),
      scene.type(Locator.role('textbox', { name: 'What to remember' }), SHORT),
      press('Remember'),
    ],
    see: [text(`That didn’t work: ${FULL}`), text(SHORT).absent()],
  }),
];

export const onSchedules = [
  scene('asks for something every Monday', {
    steps: [press('Assistant'), ...starts(use('schedule', plan))],
    see: [text('Schedule this?'), text(WHAT), text(MONDAYS)],
    next: beforeItIsScheduled,
  }),
  scene('asks it to remember something', {
    steps: [press('Assistant'), ...starts(use('remember', { text: SHORT }))],
    see: [text('Remembered for every chat'), text(SHORT)],
    next: rememberedNow,
  }),
  scene('has a chat, and nothing to remember yet', {
    steps: [
      press('Assistant'),
      ...starts('Hello'),
      device.pressesBack,
      tab('Memory'),
    ],
    see: [
      text(
        'It remembers nothing yet. Say what every chat should know, such as “Always keep answers short”.',
      ),
    ],
    next: inMemory,
  }),
  scene('has a chat, and nothing is scheduled yet', {
    steps: [
      press('Assistant'),
      ...starts('Hello'),
      device.pressesBack,
      tab('Scheduled'),
    ],
    see: [
      text(
        'Nothing is scheduled. Say when you want something, such as “Every Monday at 9, clean up my todos”.',
      ),
    ],
  }),
];

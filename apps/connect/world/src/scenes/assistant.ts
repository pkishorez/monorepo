import { Locator } from '@kestack/kabuki/fake';
import {
  button,
  choose,
  computers,
  device,
  press,
  pressText,
  scene,
  text,
} from './shared.ts';

const ADA = 'Ada-MacBook';

const MINI = 'Ada-Mini';

const CLAUDE = '/Users/ada/.claude';

const ASKED = 'What is on my list?';

const FULL = 'The disk of this Computer is full';

const opens = press('Assistant');

const asks = [
  scene.type(Locator.label('Ask the Assistant'), ASKED),
  press('Start a chat'),
];

const answered = text(`You said: ${ASKED}`);

const switchesTo = (computer: string, from: string) => [
  press(`Assistant, on ${from}`),
  pressText(computer),
];

const inAChat = [
  scene('says something more, in the same chat', {
    steps: [scene.type(Locator.label('Reply'), 'Thanks'), press('Send reply')],
    see: [answered, text('You said: Thanks')],
    next: [
      scene('says more, and leaves before it arrives', {
        steps: [
          computers.slowDown(ADA),
          scene.type(Locator.label('Reply'), 'One more'),
          press('Send reply'),
          device.pressesBack,
          press('Computers'),
          computers.speedUp(ADA),
          opens,
          pressText(ASKED),
        ],
        see: [text('You said: One more')],
      }),
      scene('the disk fills up, and nothing new is taken', {
        about: 'The chat says so itself, as it covers the list on a phone.',
        steps: [
          computers.fillDisk(ADA),
          press('More for this chat'),
          choose('Rename'),
          scene.type(Locator.label('Name'), 'My list'),
          press('Save name'),
        ],
        see: [text(FULL), answered],
      }),
    ],
  }),
  scene('removes it', {
    steps: [press('More for this chat'), choose('Remove')],
    see: [text(`“${ASKED}” is removed.`), text('What can I do for you?')],
    next: [
      scene('puts it back with Undo, and opens it', {
        steps: [press('Undo'), pressText(ASKED)],
        see: [answered],
      }),
      scene('cannot put it back while the disk is full, then can', {
        steps: [
          computers.fillDisk(ADA),
          press('Undo'),
          computers.freeDisk(ADA),
          press('Undo'),
          pressText(ASKED),
        ],
        see: [answered],
      }),
    ],
  }),
  scene('goes back to the chats, and finds it there', {
    steps: [press('Close')],
    see: [text(ASKED), Locator.label('Reply').absent()],
  }),
  scene('renames it, and goes back with the phone’s own Back', {
    steps: [
      press('More for this chat'),
      choose('Rename'),
      scene.type(Locator.label('Name'), 'My list'),
      press('Save name'),
      device.pressesBack,
    ],
    see: [text('My list'), Locator.label('Reply').absent()],
  }),
];

const whileItReplies = [
  scene('stops it', {
    steps: [press('Stop the Assistant')],
    see: [text('Stopped.'), button('Send reply')],
  }),
  scene('looks at something else, and it finishes', {
    steps: [press('Computers'), computers.letRepliesGo(ADA), opens],
    see: [answered, button('Send reply')],
  }),
  scene('the Computer goes offline', {
    about: 'What was said stays, and nothing can be sent.',
    steps: [computers.goOffline(ADA)],
    see: [text(`${ADA} is away`), text('You said:')],
    next: [
      scene('it finishes meanwhile, and the Computer comes back', {
        steps: [computers.letRepliesGo(ADA), computers.comeBack(ADA)],
        see: [answered, button('Send reply')],
      }),
    ],
  }),
];

const whenItAsks = [
  scene('picks one, and answers', {
    steps: [pressText('Red'), press('Answer')],
    see: [text(`You chose Red. You said: ${ASKED}`), button('Answer').absent()],
  }),
  scene('skips it', {
    steps: [press('Skip')],
    see: [text('Skipped'), text(`You chose nothing. You said: ${ASKED}`)],
  }),
  scene('goes back, and the list says it waits', {
    steps: [device.pressesBack],
    see: [text('Waiting for your answer')],
  }),
];

const whatGoesWrong = [
  scene('its disk is full', {
    about: 'Nothing is lost: what was asked is there to try again.',
    steps: [computers.fillDisk(ADA), ...asks],
    see: [text(`Not sent: “${ASKED}”`), text(FULL)],
    next: [
      scene('makes room, and tries again', {
        steps: [computers.freeDisk(ADA), press('Try again')],
        see: [answered],
      }),
      scene('tries again from another tab, and is not pulled back', {
        steps: [
          computers.slowDown(ADA),
          press('Try again'),
          press('Computers'),
          computers.speedUp(ADA),
        ],
        see: [button('Connect another Computer')],
        next: [
          scene('goes back, and it is still there to try', {
            steps: [opens],
            see: [text(`Not sent: “${ASKED}”`)],
          }),
        ],
      }),
      scene('gives it up', {
        steps: [press('Don’t send it')],
        see: [
          text(`Not sent: “${ASKED}”`).absent(),
          text('What can I do for you?'),
        ],
      }),
    ],
  }),
  scene('its agent is signed out there', {
    steps: [computers.signOutOfAgent(ADA, CLAUDE), ...asks],
    see: [text('Claude is not signed in. Sign in with it in a terminal.')],
  }),
  scene('the Computer is away', {
    steps: [computers.goOffline(ADA)],
    see: [text(`${ADA} is away`)],
    next: [
      scene('writes meanwhile, and sends it once it is back', {
        about: 'Only Send is off, and what was written stays.',
        steps: [
          scene.type(Locator.label('Ask the Assistant'), ASKED),
          computers.comeBack(ADA),
          press('Start a chat'),
        ],
        see: [answered],
      }),
    ],
  }),
];

const onTheMini = [
  scene('asks there, and goes back to the first Computer', {
    about: 'Each Computer keeps its own chats, and what is scheduled there.',
    steps: [...asks, device.pressesBack, ...switchesTo(ADA, MINI)],
    see: [text('What can I do for you?'), text(ASKED).absent()],
  }),
  scene('makes it the one the Assistant always opens on', {
    steps: [press(`Assistant, on ${MINI}`), press(`Always open on ${MINI}`)],
    see: [button(`Always opens on ${MINI}`).disabled()],
  }),
  scene('that one goes offline, and Ada goes on with the other', {
    steps: [computers.goOffline(MINI), ...switchesTo(ADA, MINI), ...asks],
    see: [answered],
  }),
];

export const onAssistant = [
  scene('opens it for the first time', {
    steps: [opens],
    see: [text('What can I do for you?'), text(ADA)],
    next: [
      scene('asks for something', {
        steps: asks,
        see: [answered, button('Send reply')],
        next: inAChat,
      }),
      scene('asks, and the agent is slow to start', {
        steps: [computers.holdStarts(ADA), computers.holdReplies(ADA), ...asks],
        see: [text('Starting…'), button('Stop the Assistant')],
        next: [
          scene('it starts, and half of its reply is there', {
            steps: [computers.letStartsGo(ADA)],
            see: [
              text('You said:'),
              text('Starting…').absent(),
              button('Stop the Assistant'),
            ],
            next: whileItReplies,
          }),
        ],
      }),
      scene('asks, and is asked something first', {
        steps: [computers.askFirst(ADA), ...asks],
        see: [text('Which color?'), button('Answer').disabled()],
        next: whenItAsks,
      }),
    ],
  }),
  scene('opens it, and then something goes wrong', {
    steps: [opens],
    see: [text('What can I do for you?')],
    next: whatGoesWrong,
  }),
  scene('opens it on another Computer', {
    steps: [
      computers.signIn(MINI),
      press('Connect another Computer'),
      press('I’ve signed in there'),
      opens,
      ...switchesTo(MINI, ADA),
    ],
    see: [text('What can I do for you?'), button(`Assistant, on ${MINI}`)],
    next: onTheMini,
  }),
];

import { Flow } from '@kestack/kabuki/fake';
import {
  cleanUp,
  dinner,
  helper,
  instantWalk,
  overloadedInbox,
  pausingStory,
  summer,
  tenTodos,
  tests,
  thanks,
  train,
  twoTodos,
  usedUpReport,
  week,
  whileSignedOut,
} from './asks.ts';
import { opensFolded, showsAll, ticksMilk } from './cards.ts';
import {
  asksFor,
  breaksPulse,
  fixesPulse,
  noPulse,
  pulse,
  saysNo,
  saysYes,
} from './local-apps.ts';
import { lisbon, manyChats, noChats } from './openings.ts';
import {
  addsAntigravity,
  addsCodex,
  addsTodos,
  leavesTodosOutAndAsks,
  letsTodosIn,
  opensOnItsOldModel,
  opusGoes,
  picksAnother,
  picksOpusAndAsks,
  setsClaudeToOpus,
} from './settings.ts';
import {
  asks,
  leaves,
  leavesItWriting,
  looksInside,
  opens,
  picks,
  readsOn,
  says,
  seesWaiting,
  skips,
  startsReading,
  stops,
} from './talking.ts';
import {
  claudeSignsIn,
  claudeSignsOut,
  computerTurnsOff,
  computerTurnsOn,
  lineDrops,
  lineIsBack,
} from './trouble.ts';

export const flows = Flow.group('Assistant', {
  talking: Flow.group('Talking', {
    'first-chat': Flow.make('Starts a chat, and sends a follow-up', [
      noChats,
      asks(dinner),
      says(thanks, { to: dinner }),
    ]),
    stopped: Flow.make('Stops Claude, and asks for something else', [
      noChats,
      startsReading(week),
      stops(week),
      says(dinner, { to: week }),
    ]),
    pauses: Flow.make('Claude falls silent, and goes on', [
      noChats,
      asks(pausingStory),
    ]),
    fast: Flow.make('A long answer is there at once', [
      noChats,
      asks(instantWalk),
    ]),
  }),

  several: Flow.group('Several chats', {
    'leaves-while-it-writes': Flow.make(
      'Asks something else while Claude writes',
      [
        noChats,
        startsReading(week),
        leavesItWriting(week),
        asks(dinner),
        leaves(dinner),
        opens(week),
        readsOn(week),
        leaves(week),
        opens(dinner, { sees: dinner.ends }),
      ],
    ),
    'one-breaks': Flow.make('Two work at once, and one breaks', [
      noChats,
      startsReading(overloadedInbox),
      leavesItWriting(overloadedInbox),
      asks(dinner),
      leaves(dinner),
      opens(overloadedInbox),
      readsOn(overloadedInbox),
    ]),
    'among-many': Flow.make(
      'Starts three chats, and answers the one that asks',
      [
        manyChats,
        startsReading(summer),
        leavesItWriting(summer),
        startsReading(pausingStory),
        leavesItWriting(pausingStory),
        startsReading(train),
        leavesItWriting(train),
        seesWaiting(train),
        opens(train),
        picks(train, 'Morning'),
      ],
    ),
    'old-and-long': Flow.make('Goes on with an old chat of 400 messages', [
      manyChats,
      opens(lisbon, { sees: lisbon.ends }),
      says(thanks, { to: lisbon }),
    ]),
  }),

  working: Flow.group('Working', {
    'one-step-fails': Flow.make('Claude runs three things, and one fails', [
      noChats,
      asks(tests),
      looksInside(tests, { steps: 3, sees: tests.fails }),
    ]),
    'another-agent': Flow.make('Claude asks another agent', [
      noChats,
      asks(helper),
    ]),
  }),

  'local-apps': Flow.group('Making an App', {
    made: Flow.make('Claude makes an App, breaks it, and fixes it', [
      noChats,
      asksFor(pulse),
      saysYes,
      breaksPulse,
      fixesPulse,
    ]),
    'not-now': Flow.make('Claude offers an App, and you say not now', [
      noChats,
      asksFor(noPulse),
      saysNo,
    ]),
  }),

  asking: Flow.group('Asking you', {
    answered: Flow.make('Claude asks which one, and you pick', [
      noChats,
      asks(train),
      picks(train, 'Morning'),
    ]),
    skipped: Flow.make('Claude asks which one, and you skip', [
      noChats,
      asks(train),
      skips(train),
    ]),
    'may-delete': Flow.make('Claude asks to delete, and you allow it', [
      noChats,
      asks(cleanUp),
      picks(cleanUp, 'Delete them'),
    ]),
    'may-not-delete': Flow.make(
      'Claude asks to delete, and you keep the files',
      [noChats, asks(cleanUp), picks(cleanUp, 'Keep them')],
    ),
    'found-later': Flow.make('You leave, and find a question waiting', [
      noChats,
      startsReading(train),
      leavesItWriting(train),
      seesWaiting(train),
      opens(train),
      picks(train, 'Evening'),
    ]),
  }),

  cards: Flow.group('Todos in a chat', {
    ticks: Flow.make('Claude shows two todos, and you tick one', [
      noChats,
      addsTodos,
      asks(twoTodos),
      ticksMilk(twoTodos),
    ]),
    folds: Flow.make('An old card folds away, and opens again', [
      noChats,
      addsTodos,
      asks(twoTodos),
      says(dinner, { to: twoTodos }),
      says(thanks, { to: twoTodos }),
      opensFolded(twoTodos),
    ]),
    'more-than-fit': Flow.make('Claude shows more todos than fit', [
      noChats,
      addsTodos,
      asks(tenTodos),
      showsAll(tenTodos),
    ]),
    'left-out': Flow.make('A chat starts without Todos, and gets it later', [
      noChats,
      addsTodos,
      leavesTodosOutAndAsks(dinner),
      letsTodosIn(dinner),
    ]),
  }),

  choosing: Flow.group('Agents and models', {
    'model-goes': Flow.make('A chat’s model is gone, and you pick another', [
      noChats,
      picksOpusAndAsks(dinner),
      leaves(dinner),
      opusGoes(dinner),
      opens(dinner, { sees: dinner.ends }),
      picksAnother(dinner),
      says(thanks, { to: dinner }),
    ]),
    'keeps-its-own': Flow.make(
      'Claude’s model changes, and a chat keeps its own',
      [
        noChats,
        asks(dinner),
        leaves(dinner),
        setsClaudeToOpus(dinner),
        opensOnItsOldModel(dinner),
      ],
    ),
    codex: Flow.make('Codex answers', [noChats, addsCodex, asks(tests)]),
    antigravity: Flow.make('Antigravity answers', [
      noChats,
      addsAntigravity,
      asks(dinner),
    ]),
  }),

  trouble: Flow.group('Trouble', {
    breaks: Flow.make('Claude breaks, and you ask for something else', [
      noChats,
      asks(overloadedInbox),
      says(dinner, { to: overloadedInbox }),
    ]),
    'used-up': Flow.make('Claude’s usage limit is reached', [
      noChats,
      asks(usedUpReport),
    ]),
    'signed-out': Flow.make('Claude is signed out, and in again', [
      noChats,
      asks(dinner),
      claudeSignsOut(dinner),
      says(whileSignedOut, { to: dinner }),
      claudeSignsIn(dinner),
      says(thanks, { to: dinner }),
    ]),
    'line-drops': Flow.make('The line drops while Claude writes', [
      noChats,
      startsReading(week),
      lineDrops(week),
      lineIsBack(week),
      readsOn(week),
    ]),
    'turned-off': Flow.make('The Computer is turned off while Claude writes', [
      noChats,
      startsReading(week),
      computerTurnsOff(week),
      computerTurnsOn(week),
      says(dinner, { to: week }),
    ]),
  }),
});

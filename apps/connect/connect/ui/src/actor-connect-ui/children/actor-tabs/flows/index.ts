import { Flow } from '@kestack/kabuki/fake';
import {
  buildJob,
  cleanUp,
  dinner,
  helper,
  instantWalk,
  overloadedInbox,
  pausingStory,
  summer,
  sunday,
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
import { asksToDelete, deletes, keeps, keptMilk, noMilk } from './deletes.ts';
import {
  asksForPulse,
  breaksPulse,
  fixesPulse,
  noPulse,
  pulse,
  saysNo,
  saysYes,
} from './local-apps.ts';
import {
  addsWorkAccount,
  changesComputer,
  connectsStudio,
  keepsOneOnStudio,
  keepsOpus,
  picksLostOne,
  picksWorkAccount,
  picksWorkInstead,
  seesItAway,
  sendsAndSwitches,
  sendsThere,
  startsWithFavourite,
  studioGoesAway,
  studioSwapsClaude,
} from './favourites.ts';
import { forgets, oatMilk, remembersAgain } from './memories.ts';
import {
  bringsBack,
  closesPill,
  findsKept,
  leavesForComputers,
  leavesTalking,
  opensTodos,
  removesWhileTalking,
  returnsByPill,
  talksIn,
  talksInNewOne,
  undoesAndReturns,
} from './moving.ts';
import { bar } from './states.ts';
import { lisbon, manyChats, noChats, noMicrophone } from './openings.ts';
import {
  asksToSchedule,
  doesNotSchedule,
  goesOn,
  laterNews,
  movesToTen,
  news,
  noNews,
  pauses,
  removes,
  schedules,
  schedulesLater,
  undoesRemoval,
} from './schedules.ts';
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
  saysMeanwhile,
  seesWaiting,
  skips,
  startsReading,
  stops,
  stopsUnread,
} from './talking.ts';
import {
  bothAreSent,
  claudeSignsIn,
  claudeSignsOut,
  computerTurnsOff,
  computerTurnsOn,
  lineDrops,
  lineIsBack,
  saysAndStartsAway,
} from './trouble.ts';
import {
  accepts,
  findsItAsked,
  fixesWords,
  isCalled,
  mayNotListen,
  recorderHangs,
  saysMore,
  sendsAndLeaves,
  sendsAndStartsReading,
  sendsAtOnce,
  sendsIt,
  sendsMeanwhile,
  sendsWhatIsKept,
  talks,
  talksMeanwhile,
  throwsAway,
  throwsUnwrittenAway,
  triesAgain,
  undoesIt,
  wordsFail,
} from './voice.ts';

const firstHalf = 'What can I cook';

const secondHalf = 'tonight?';

const both = `${firstHalf} ${secondHalf}`;

const forTwo = 'And for two people?';

export const flows = Flow.group('Assistant', {
  bar,
  voice: Flow.group('Voice', {
    talking: Flow.group('Talking out loud', {
      'straight-away': Flow.make('Talks, and sends it straight away', [
        noChats,
        talks(dinner.prompt),
        sendsIt(dinner),
      ]),
      'before-the-words': Flow.make('Sends before the words are there', [
        noChats,
        sendsAtOnce(dinner),
      ]),
      'leaves-before-the-words': Flow.make(
        'Sends before the words are there, and leaves',
        [
          noChats,
          asks(dinner),
          sendsAndLeaves(train, dinner),
          findsItAsked(train, dinner),
        ],
      ),
      'switches-before-the-words': Flow.make(
        'Sends before the words are there, and picks another Computer',
        [noChats, connectsStudio, sendsAndSwitches(dinner.prompt)],
      ),
      'says-more': Flow.make('Accepts it, says more, and sends both', [
        noChats,
        talks(firstHalf),
        accepts,
        saysMore(secondHalf, { whole: both }),
        sendsIt(dinner),
      ]),
      'fixes-a-word': Flow.make('Fixes a word, and sends', [
        noChats,
        talks('What can I book tonight?'),
        accepts,
        fixesWords(dinner.prompt),
        sendsWhatIsKept(dinner),
      ]),
      'throws-away': Flow.make(
        'Throws the second part away, and takes it back',
        [
          noChats,
          talks(firstHalf),
          accepts,
          saysMore(secondHalf, { whole: both }),
          throwsAway({ keeps: firstHalf }),
          undoesIt({ sees: both }),
          sendsWhatIsKept(dinner),
        ],
      ),
      meanwhile: Flow.make('Talks while Claude writes, and it listens', [
        noChats,
        talks(week.prompt),
        sendsAndStartsReading(week),
        talksMeanwhile(sunday.prompt, week),
        sendsMeanwhile(sunday, week),
      ]),
    }),
    moving: Flow.group('Moving around while you talk', {
      'comes-back': Flow.make(
        'Leaves while talking, and comes back by the pill',
        [
          noChats,
          talks(dinner.prompt),
          leavesForComputers,
          returnsByPill,
          sendsIt(dinner),
        ],
      ),
      'two-chats': Flow.make(
        'Talks in a second chat, and the first keeps its words',
        [
          noChats,
          talks(dinner.prompt),
          sendsIt(dinner),
          talksIn(dinner, forTwo),
          leavesTalking(dinner),
          talksInNewOne(thanks.prompt, { before: dinner }),
          sendsIt(thanks),
          leaves(thanks),
          findsKept(dinner, forTwo),
        ],
      ),
      'in-an-app': Flow.make('Opens an App while talking', [
        noChats,
        addsTodos,
        talks(dinner.prompt),
        opensTodos,
        returnsByPill,
        accepts,
        sendsWhatIsKept(dinner),
      ]),
      'closes-the-pill': Flow.make(
        'Throws it away from the pill, and takes it back',
        [
          noChats,
          talks(dinner.prompt),
          leavesForComputers,
          closesPill,
          undoesAndReturns({ sees: dinner.prompt }),
          sendsWhatIsKept(dinner),
        ],
      ),
      'chat-removed': Flow.make(
        'Removes the chat while talking in it, and brings both back',
        [
          noChats,
          talks(dinner.prompt),
          sendsIt(dinner),
          talksIn(dinner, forTwo),
          removesWhileTalking(dinner),
          bringsBack(dinner),
          findsKept(dinner, forTwo),
        ],
      ),
    }),
    trouble: Flow.group('When talking goes wrong', {
      refused: Flow.make('The microphone is refused, and you type', [
        noChats,
        mayNotListen,
        asks(dinner),
      ]),
      call: Flow.make('A phone call comes, and the words are kept', [
        noChats,
        talks(dinner.prompt),
        isCalled,
        sendsWhatIsKept(dinner),
      ]),
      'not-written': Flow.make(
        'The words can’t be written down, until you try again',
        [
          noChats,
          talks(dinner.prompt),
          wordsFail,
          throwsUnwrittenAway,
          triesAgain({ sees: dinner.prompt }),
          sendsWhatIsKept(dinner),
        ],
      ),
      'recorder-hangs': Flow.make(
        'The recorder does not answer, until you try again',
        [
          noChats,
          recorderHangs(dinner.prompt),
          triesAgain({ sees: dinner.prompt }),
          sendsWhatIsKept(dinner),
        ],
      ),
      'no-microphone': Flow.make('There is no microphone, only the keyboard', [
        noMicrophone,
        asks(dinner),
      ]),
    }),
  }),

  chats: Flow.group('Chats', {
    talking: Flow.group('Writing', {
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
      steers: Flow.make('Says more while Claude writes, and stops it all', [
        noChats,
        startsReading(summer),
        saysMeanwhile(sunday, summer),
        stopsUnread(summer),
        says(dinner, { to: summer }),
      ]),
      'by-itself': Flow.make(
        'Says more while Claude goes on by itself, and stops it',
        [
          noChats,
          startsReading(buildJob),
          saysMeanwhile(sunday, buildJob),
          stopsUnread(buildJob),
          says(dinner, { to: buildJob }),
        ],
      ),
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
    memories: Flow.group('Remembering', {
      forgotten: Flow.make('Claude remembers, and you have it forgotten', [
        noChats,
        asks(oatMilk),
        forgets,
        remembersAgain,
      ]),
    }),
    schedules: Flow.group('Doing it later', {
      planned: Flow.make('You plan the news, then change it on its card', [
        noChats,
        asksToSchedule(news),
        schedules,
        pauses,
        goesOn,
        movesToTen,
        removes,
        undoesRemoval,
      ]),
      'another-time': Flow.make('Claude offers a time, and you pick another', [
        noChats,
        asksToSchedule(laterNews),
        schedulesLater,
      ]),
      'not-planned': Flow.make('Claude offers to do it later, and you say no', [
        noChats,
        asksToSchedule(noNews),
        doesNotSchedule,
      ]),
    }),
  }),

  apps: Flow.group('Apps in a chat', {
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
    deletes: Flow.group('Deleting in an App', {
      allowed: Flow.make('Claude asks to delete a todo, and you let it', [
        noChats,
        addsTodos,
        asksToDelete(noMilk),
        deletes,
      ]),
      kept: Flow.make('Claude asks to delete a todo, and you keep it', [
        noChats,
        addsTodos,
        asksToDelete(keptMilk),
        keeps,
      ]),
    }),
    'local-apps': Flow.group('Making an App', {
      made: Flow.make('Claude makes an App, breaks it, and fixes it', [
        noChats,
        asksForPulse(pulse),
        saysYes,
        breaksPulse,
        fixesPulse,
      ]),
      'not-now': Flow.make('Claude offers an App, and you say not now', [
        noChats,
        asksForPulse(noPulse),
        saysNo,
      ]),
    }),
  }),

  models: Flow.group('Models and Favourites', {
    favourites: Flow.group('Favourites, accounts and Computers', {
      kept: Flow.make('Keeps a Favourite, and starts a chat with it', [
        noChats,
        keepsOpus,
        startsWithFavourite(dinner),
      ]),
      accounts: Flow.make('Picks between two Claude accounts', [
        noChats,
        addsWorkAccount,
        picksWorkAccount,
        asks(dinner),
      ]),
      'other-computer': Flow.make(
        'Picks another Computer, and keeps the words',
        [
          noChats,
          connectsStudio,
          changesComputer(dinner.prompt),
          sendsThere(dinner),
        ],
      ),
      away: Flow.make('Sees a Favourite whose Computer is away', [
        noChats,
        connectsStudio,
        keepsOneOnStudio,
        studioGoesAway,
        seesItAway,
      ]),
      'agent-gone': Flow.make('Picks a Favourite whose agent is gone', [
        noChats,
        connectsStudio,
        keepsOneOnStudio,
        studioSwapsClaude,
        picksLostOne(dinner.prompt),
        picksWorkInstead(dinner),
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
  }),

  trouble: Flow.group('When something goes wrong', {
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
    'says-while-away': Flow.make(
      'Says more while the Computer is away, and it is sent later',
      [
        noChats,
        asks(dinner),
        saysAndStartsAway(thanks, dinner, instantWalk),
        bothAreSent(thanks, dinner, instantWalk),
      ],
    ),
    'turned-off': Flow.make('The Computer is turned off while Claude writes', [
      noChats,
      startsReading(week),
      computerTurnsOff(week),
      computerTurnsOn(week),
      says(dinner, { to: week }),
    ]),
  }),
});

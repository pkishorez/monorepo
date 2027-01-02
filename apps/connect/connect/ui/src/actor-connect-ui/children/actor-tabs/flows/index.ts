import { Flow } from '@kestack/kabuki/fake';
import {
  buildJob,
  cleanUp,
  dinner,
  firstHalf,
  secondHalf,
  siteIsBuilt,
  siteJob,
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
  week,
  lunch,
  seat,
  trip,
} from './asks.ts';
import {
  cancels,
  diskFillsMeanwhile,
  diskIsFull,
  findsItSent,
  goesOnAndIsSent,
  isSentWithRoom,
  lineDropsMeanwhile,
  losesAPart,
  notes,
  report,
  saysBehind,
  sendsAtOnce as sendsFileAtOnce,
  sendsOnlyAPicture,
  sendsWhileAway,
  sendsWithFiles,
  sunset,
  triesAgainWithRoom,
} from './uploads.ts';
import { opensFolded, showsAll } from './cards.ts';
import { asksToDelete, keeps, keptMilk } from './deletes.ts';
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
  picksClaudeInstead,
  picksWorkAccount,
  sendsAndSwitches,
  sendsThere,
  signsWorkOut,
  picksAcross,
  starsOnStudio,
  keepsOpus,
} from './favourites.ts';
import {
  bringsBack,
  closesPill,
  findsKept,
  leavesForComputers,
  leavesTalking,
  opensTodos,
  archivesWhileTalking,
  returnsByPill,
  talksIn,
  talksInNewOne,
  undoesAndReturns,
} from './moving.ts';
import {
  archives,
  archivesAway,
  archivesFinished,
  bringsBackToGoOn,
  deletes,
  deletesAll,
  isArchivedLater,
  keepsItsJob,
  leavesAtRest,
  leavesItsJob,
  opensArchive,
  readsArchived,
  stopsAndArchives,
  undoesDelete,
} from './archive.ts';
import { bar } from './states.ts';
import { manyChats, noChats, noMicrophone } from './openings.ts';
import { closesPicture, opensPicture } from './files.ts';
import {
  addsChatGpt,
  addsTodos,
  opensOnItsOldModel,
  opusGoes,
  picksAnother,
  picksOpusAndAsks,
  startsNewOnesWithOpus,
} from './settings.ts';
import {
  answerIsLate,
  answerIsSent,
  answersAway,
  answersByTalking,
  passesOne,
  picks,
  seesWaiting,
  sendsAnyway,
  stopsInstead,
} from './questions.ts';
import {
  asks,
  leaves,
  leavesItWriting,
  opens,
  readsOn,
  says,
  saysMeanwhile,
  startsReading,
  stops,
  stopsUnread,
} from './talking.ts';
import {
  bothAreSent,
  computerTurnsOff,
  computerTurnsOn,
  saysAndStartsAway,
} from './trouble.ts';
import {
  accepts,
  findsItAsked,
  fixesWords,
  isCalled,
  isHeard,
  mayNotListen,
  neverStarts,
  recorderHangs,
  saysMore,
  sendsAndLeaves,
  sendsAndStartsReading,
  sendsAtOnce,
  sendsIt,
  sendsMeanwhile,
  sendsWhatIsKept,
  sendsWhileStarting,
  stopsWaiting,
  talks,
  talksAfterAll,
  talksMeanwhile,
  throwsAway,
  throwsUnwrittenAway,
  triesAgain,
  undoesIt,
  waitsForMicrophone,
  wordsFail,
} from './voice.ts';

export { assistantChat } from './assistant-chat.ts';

const forTwo = 'And for two people?';

export const flows = Flow.group('Assistant', {
  bar,
  voice: Flow.group('Voice', {
    talking: Flow.group('Talking out loud', {
      'slow-microphone': Flow.make(
        'Waits for a slow microphone, then talks and sends',
        [
          noChats,
          waitsForMicrophone(dinner.prompt),
          isHeard(dinner.prompt),
          sendsIt(dinner),
        ],
      ),
      'does-not-wait': Flow.make(
        'Does not wait for a slow microphone, and types',
        [
          noChats,
          waitsForMicrophone(dinner.prompt),
          stopsWaiting,
          sendsWhileStarting(dinner),
        ],
      ),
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
          saysMore(secondHalf, { whole: dinner.prompt }),
          throwsAway({ keeps: firstHalf }),
          undoesIt({ sees: dinner.prompt }),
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
      'chat-archived': Flow.make(
        'Archives the chat while talking in it, and brings both back',
        [
          noChats,
          talks(dinner.prompt),
          sendsIt(dinner),
          talksIn(dinner, forTwo),
          archivesWhileTalking(dinner),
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
      'never-starts': Flow.make(
        'The microphone never starts, until you try again',
        [noChats, neverStarts, talksAfterAll(dinner.prompt), sendsIt(dinner)],
      ),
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
      stopped: Flow.make('Stops Claude, and asks for something else', [
        noChats,
        startsReading(week),
        stops(week),
        says(dinner, { to: week }),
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
    }),
    asking: Flow.group('Asking you', {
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
      'sends-anyway': Flow.make('Answers two of three, and sends them anyway', [
        noChats,
        asks(trip),
        passesOne,
        sendsAnyway,
      ]),
      'by-talking': Flow.make('Says the answer out loud', [
        noChats,
        asks(lunch),
        answersByTalking(lunch, 'Something cold, with lemon'),
      ]),
      'stops-instead': Flow.make('Stops Claude, in place of an answer', [
        noChats,
        asks(seat),
        stopsInstead(seat),
        says(dinner, { to: seat }),
      ]),
      away: Flow.make('Answers while the Computer is away', [
        noChats,
        asks(seat),
        answersAway(seat, 'Window'),
        answerIsSent(seat, 'Window'),
      ]),
      'no-longer-needed': Flow.make(
        'Answers while the Computer is away, and it restarts',
        [
          noChats,
          asks(seat),
          answersAway(seat, 'Window'),
          answerIsLate(seat, 'Window'),
        ],
      ),
    }),
    archive: Flow.group('Putting chats away', {
      'brought-back': Flow.make(
        'Archives a chat, reads it again, and goes on with it',
        [
          noChats,
          asks(dinner),
          leaves(dinner),
          asks(thanks),
          leaves(thanks),
          archives(dinner),
          opensArchive(dinner),
          readsArchived(dinner),
          bringsBackToGoOn(dinner),
          says(instantWalk, { to: dinner }),
        ],
      ),
      'still-works': Flow.make(
        'Archives a chat whose job still runs, and is asked first',
        [
          noChats,
          asks(siteJob),
          leavesItsJob(siteJob),
          keepsItsJob(siteJob),
          stopsAndArchives(siteJob),
        ],
      ),
      'for-good': Flow.make(
        'Archives all that is finished, and deletes it for good',
        [
          noChats,
          asks(dinner),
          leaves(dinner),
          asks(thanks),
          leaves(thanks),
          startsReading(summer),
          leavesItWriting(summer),
          archivesFinished(dinner, thanks),
          opensArchive(dinner, thanks),
          deletes(dinner),
          undoesDelete(dinner),
          deletesAll(dinner, thanks),
        ],
      ),
      away: Flow.make('Archives a chat while the Computer is away', [
        noChats,
        asks(dinner),
        leaves(dinner),
        archivesAway(dinner),
        isArchivedLater(dinner),
      ]),
    }),
    working: Flow.group('Working', {
      'job-ends': Flow.make('A job runs on behind a chat, until it ends', [
        noChats,
        asks(siteJob),
        leavesItsJob(siteJob),
        asks(dinner),
        leaves(dinner),
        opens(siteJob),
        says(siteIsBuilt, { to: siteJob }),
        leavesAtRest(siteJob),
      ]),
      'another-agent': Flow.make('Claude asks another agent', [
        noChats,
        asks(helper),
      ]),
    }),
  }),

  files: Flow.group('Files in a message', {
    sending: Flow.group('Sending files', {
      'by-itself': Flow.make(
        'Sends before the file is there, leaves, and finds it sent',
        [
          noChats,
          sendsFileAtOnce(dinner, report),
          saysBehind(sunday, dinner),
          leaves(dinner),
          asks(thanks),
          leaves(thanks),
          findsItSent(dinner, sunday),
        ],
      ),
      cancelled: Flow.make(
        'Cancels before it is sent, and sends it after all',
        [
          noChats,
          sendsFileAtOnce(dinner, report),
          cancels(dinner, report),
          sendsWithFiles(dinner, { sees: report }),
        ],
      ),
      picture: Flow.make('Sends only a picture, and opens it', [
        noChats,
        sendsOnlyAPicture,
        opensPicture({ prompt: sunset.name }, sunset),
        closesPicture({ prompt: sunset.name }, sunset),
      ]),
    }),
    trouble: Flow.group('When an upload stops', {
      'line-drops': Flow.make('The line drops, and the upload goes on', [
        noChats,
        sendsFileAtOnce(dinner, report),
        lineDropsMeanwhile(dinner),
        goesOnAndIsSent(dinner),
      ]),
      'part-lost': Flow.make('A part is lost on the way, and is sent again', [
        noChats,
        sendsFileAtOnce(dinner, report),
        losesAPart(dinner),
      ]),
      away: Flow.make('The Computer is away, and it starts once it is back', [
        noChats,
        sendsWhileAway(dinner, report),
        goesOnAndIsSent(dinner),
      ]),
      'disk-full': Flow.make('The disk is full, until there is room', [
        noChats,
        diskIsFull(notes),
        triesAgainWithRoom(notes),
        sendsWithFiles(dinner, { sees: notes }),
      ]),
      'disk-fills': Flow.make('The disk fills after you sent it', [
        noChats,
        sendsFileAtOnce(dinner, report),
        diskFillsMeanwhile(dinner, report),
        isSentWithRoom(dinner),
      ]),
    }),
  }),

  apps: Flow.group('Apps in a chat', {
    cards: Flow.group('Todos in a chat', {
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
    }),
    deletes: Flow.group('Deleting in an App', {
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
      accounts: Flow.make(
        'Picks between two Claude accounts, and one is signed out',
        [
          noChats,
          addsWorkAccount,
          picksWorkAccount,
          signsWorkOut,
          picksClaudeInstead(dinner),
        ],
      ),
      'both-computers': Flow.make('Picks a Favourite of another Computer', [
        noChats,
        connectsStudio,
        keepsOpus,
        starsOnStudio,
        picksAcross,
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
    }),
    choosing: Flow.group('Accounts and models', {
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
        'Another Favourite goes first, and a chat keeps its own model',
        [
          noChats,
          asks(dinner),
          leaves(dinner),
          startsNewOnesWithOpus(dinner),
          opensOnItsOldModel(dinner),
        ],
      ),
      'chat-gpt': Flow.make('ChatGPT answers', [
        noChats,
        addsChatGpt,
        asks(tests),
      ]),
    }),
  }),

  trouble: Flow.group('When something goes wrong', {
    breaks: Flow.make('Claude breaks, and you ask for something else', [
      noChats,
      asks(overloadedInbox),
      says(dinner, { to: overloadedInbox }),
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

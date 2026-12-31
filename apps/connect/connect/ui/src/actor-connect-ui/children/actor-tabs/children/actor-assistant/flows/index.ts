import { Flow, Locator } from '@kestack/kabuki/fake';
import {
  address,
  assistantData,
  macbook,
} from '../../../../../../fakes/index.ts';
import {
  broken,
  cleanUp,
  dinner,
  helper,
  refused,
  showsTodos,
  story,
  tests,
  thanks,
  train,
  usedUp,
  walk,
  week,
} from './asks.ts';
import type { Ask } from './asks.ts';
import { opensFolded, showsAll, ticksMilk } from './cards.ts';
import { chats, facts, onMacbook } from './places.ts';
import {
  addsAntigravity,
  addsCodex,
  addsTodos,
  agentTakesOpus,
  leavesTodosOut,
  letsTodosIn,
  opusGoes,
  picksAnother,
  picksOpus,
  opensUnchanged,
} from './settings.ts';
import {
  answers,
  goesOn,
  isAnswered,
  isAsked,
  leaves,
  looksInside,
  opens,
  seesWaiting,
  skips,
  starts,
  stays,
  stops,
} from './talking.ts';
import {
  claudeSignsIn,
  claudeSignsOut,
  lineDrops,
  lineIsBack,
  turnsOff,
  turnsOn,
} from './trouble.ts';

const { text } = Locator;

const link = address.do.OpenLink({ address: '/assistant' });

const nothingYet = Flow.opens('Opens the Assistant, with nothing asked yet', {
  at: chats,
  do: [link],
  see: [text('What can I do for you?')],
});

const OLD = 'Plan a trip to Lisbon';

const hadMany = Flow.opens('Opens the Assistant, with 100 chats from before', {
  at: chats,
  do: [
    link,
    onMacbook(macbook.power.do.TurnOff()),
    onMacbook(assistantData.do.HadChats({ chats: 100, messages: 400 })),
    onMacbook(macbook.power.do.TurnOn()),
  ],
  see: [text(OLD)],
  gives: [facts.chat(OLD)],
});

const withTodos = nothingYet.next(addsTodos);

const answered = (ask: Ask) =>
  nothingYet.next(starts(ask)).next(isAnswered(ask.prompt, ask));

const slow = week(10);

const list = showsTodos(2);

const whole = showsTodos(10);

export const flows = Flow.group(
  'Assistant',
  'Asking an agent on a Computer for something, and what comes of it.',
  {
    talking: Flow.group('Talking', 'One chat, from its first words on.', {
      'first-chat': Flow.make(
        'Asks for something, and goes on',
        answered(dinner)
          .next(goesOn(dinner.prompt, thanks))
          .next(isAnswered(dinner.prompt, thanks)),
      ),
      stopped: Flow.make(
        'Stops it while it writes, and asks for something else',
        nothingYet
          .next(starts(slow))
          .next(stays(slow.prompt, 3))
          .next(stops(slow.prompt))
          .next(goesOn(slow.prompt, thanks))
          .next(isAnswered(slow.prompt, thanks)),
      ),
      pauses: Flow.make('It falls silent, and goes on', answered(story)),
      fast: Flow.make('A long answer is there at once', answered(walk)),
      slow: Flow.make('It writes for a minute', answered(week(60))),
    }),
    several: Flow.group('Several chats', 'Chats that go on side by side.', {
      'leaves-while-it-writes': Flow.make(
        'Leaves while it writes, asks something else, and goes back to each',
        nothingYet
          .next(starts(slow))
          .next(stays(slow.prompt, 2))
          .next(leaves(slow.prompt))
          .next(starts(dinner))
          .next(isAnswered(dinner.prompt, dinner))
          .next(leaves(dinner.prompt))
          .next(opens(slow.prompt))
          .next(isAnswered(slow.prompt, slow))
          .next(leaves(slow.prompt))
          .next(opens(dinner.prompt, dinner.last)),
      ),
      'one-breaks': Flow.make(
        'Two work at once, and one breaks',
        nothingYet
          .next(starts(broken))
          .next(leaves(broken.prompt))
          .next(starts(slow))
          .next(isAnswered(slow.prompt, slow))
          .next(leaves(slow.prompt))
          .next(opens(broken.prompt))
          .next(isAnswered(broken.prompt, broken)),
      ),
      'among-many': Flow.make(
        'Among 100 old ones, some work and one waits',
        hadMany
          .next(starts(slow))
          .next(leaves(slow.prompt))
          .next(starts(story))
          .next(leaves(story.prompt))
          .next(starts(train))
          .next(leaves(train.prompt))
          .next(seesWaiting(train.prompt)),
      ),
      'old-and-long': Flow.make(
        'Opens an old one with 400 messages, and goes on',
        hadMany
          .next(opens(OLD, 'Step 200 is done.'))
          .next(goesOn(OLD, thanks))
          .next(isAnswered(OLD, thanks)),
      ),
    }),
    working: Flow.group('Working', 'What an agent does before it answers.', {
      'one-step-fails': Flow.make(
        'It runs three things, and one fails',
        answered(tests).next(
          looksInside(tests.prompt, 3, 'pnpm test · didn’t work'),
        ),
      ),
      'another-agent': Flow.make('It asks another agent', answered(helper)),
    }),
    asking: Flow.group('Asking you', 'It waits for you before it goes on.', {
      answered: Flow.make(
        'It asks which one, and you pick',
        nothingYet
          .next(starts(train))
          .next(isAsked(train))
          .next(answers(train, 'Morning'))
          .next(isAnswered(train.prompt, train)),
      ),
      skipped: Flow.make(
        'It asks which one, and you skip',
        nothingYet
          .next(starts(train))
          .next(isAsked(train))
          .next(skips(train))
          .next(isAnswered(train.prompt, { last: 'Then I leave it for now.' })),
      ),
      'may-delete': Flow.make(
        'It asks before it deletes, and may',
        nothingYet
          .next(starts(cleanUp))
          .next(isAsked(cleanUp))
          .next(answers(cleanUp, 'Delete them'))
          .next(isAnswered(cleanUp.prompt, cleanUp)),
      ),
      'may-not-delete': Flow.make(
        'It asks before it deletes, and may not',
        nothingYet
          .next(starts(cleanUp))
          .next(isAsked(cleanUp))
          .next(answers(cleanUp, 'Keep them'))
          .next(
            isAnswered(cleanUp.prompt, { last: 'I left them where they are.' }),
          ),
      ),
      'found-later': Flow.make(
        'You leave, and find it waiting',
        nothingYet
          .next(starts(train))
          .next(leaves(train.prompt))
          .next(seesWaiting(train.prompt))
          .next(opens(train.prompt, train.asks))
          .next(answers(train, 'Evening'))
          .next(
            isAnswered(train.prompt, { last: 'The one at 19:40 is yours.' }),
          ),
      ),
    }),
    cards: Flow.group(
      'Todos in a chat',
      'What an App shows, and can do there.',
      {
        ticks: Flow.make(
          'It shows two, and you tick one',
          withTodos
            .next(starts(list, [facts.todos]))
            .next(isAnswered(list.prompt, list))
            .next(ticksMilk(list)),
        ),
        folds: Flow.make(
          'An old card folds away, and opens again',
          withTodos
            .next(starts(list, [facts.todos]))
            .next(isAnswered(list.prompt, list))
            .next(goesOn(list.prompt, dinner))
            .next(isAnswered(list.prompt, dinner))
            .next(goesOn(list.prompt, thanks))
            .next(isAnswered(list.prompt, thanks))
            .next(opensFolded(list)),
        ),
        'more-than-fit': Flow.make(
          'It shows more than fit, and you open them all',
          withTodos
            .next(starts(whole, [facts.todos]))
            .next(isAnswered(whole.prompt, whole))
            .next(showsAll(whole)),
        ),
        'left-out': Flow.make(
          'A chat starts without Todos, and may use it later',
          withTodos
            .next(leavesTodosOut)
            .next(starts(dinner))
            .next(isAnswered(dinner.prompt, dinner))
            .next(letsTodosIn(dinner.prompt)),
        ),
      },
    ),
    choosing: Flow.group('Agents and models', 'Who answers, and with what.', {
      'model-goes': Flow.make(
        'A chat’s model is taken away, and you pick another',
        nothingYet
          .next(picksOpus)
          .next(starts(dinner))
          .next(isAnswered(dinner.prompt, dinner))
          .next(leaves(dinner.prompt))
          .next(opusGoes)
          .next(opens(dinner.prompt, dinner.last))
          .next(picksAnother(dinner.prompt))
          .next(goesOn(dinner.prompt, thanks))
          .next(isAnswered(dinner.prompt, thanks)),
      ),
      'keeps-its-own': Flow.make(
        'Claude gets another model, and the chat keeps its own',
        answered(dinner)
          .next(leaves(dinner.prompt))
          .next(agentTakesOpus)
          .next(opensUnchanged(dinner.prompt)),
      ),
      codex: Flow.make(
        'Codex answers',
        nothingYet
          .next(addsCodex)
          .next(starts(tests))
          .next(isAnswered(tests.prompt, tests)),
      ),
      antigravity: Flow.make(
        'Antigravity answers',
        nothingYet
          .next(addsAntigravity)
          .next(starts(dinner))
          .next(isAnswered(dinner.prompt, dinner)),
      ),
    }),
    trouble: Flow.group('Trouble', 'What goes wrong, and how it goes on.', {
      breaks: Flow.make(
        'Claude breaks while it writes, and you ask again',
        answered(broken)
          .next(goesOn(broken.prompt, thanks))
          .next(isAnswered(broken.prompt, thanks)),
      ),
      'used-up': Flow.make('Claude has nothing left', answered(usedUp)),
      'signed-out': Flow.make(
        'Claude is signed out, and in again',
        answered(dinner)
          .next(claudeSignsOut(dinner.prompt))
          .next(goesOn(dinner.prompt, refused))
          .next(isAnswered(dinner.prompt, refused))
          .next(claudeSignsIn(dinner.prompt))
          .next(goesOn(dinner.prompt, thanks))
          .next(isAnswered(dinner.prompt, thanks)),
      ),
      'line-drops': Flow.make(
        'The line drops while it writes, and comes back',
        nothingYet
          .next(starts(slow))
          .next(stays(slow.prompt, 2))
          .next(lineDrops(slow.prompt))
          .next(lineIsBack(slow.prompt))
          .next(isAnswered(slow.prompt, slow)),
      ),
      'turned-off': Flow.make(
        'The Computer is turned off while it writes, and on again',
        nothingYet
          .next(starts(slow))
          .next(stays(slow.prompt, 2))
          .next(turnsOff(slow.prompt))
          .next(turnsOn(slow.prompt))
          .next(goesOn(slow.prompt, thanks))
          .next(isAnswered(slow.prompt, thanks)),
      ),
    }),
  },
);

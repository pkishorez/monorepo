import { Flow } from '@kestack/kabuki/fake';
import {
  dinner,
  firstHalf,
  secondHalf,
  thanks,
  train,
  twoTodos,
  week,
} from './asks.ts';
import { ticksMilk } from './cards.ts';
import { asksToDelete, deletes, noMilk } from './deletes.ts';
import { keepsOpus, startsWithFavourite } from './favourites.ts';
import { asksForPulse, pulse, saysYes } from './local-apps.ts';
import { forgets, oatMilk, remembersAgain } from './memories.ts';
import { leavesForComputers, returnsByPill } from './moving.ts';
import { noChats } from './openings.ts';
import { asksToSchedule, movesToTen, news, schedules } from './schedules.ts';
import { addsTodos } from './settings.ts';
import {
  asks,
  leaves,
  leavesItWriting,
  opens,
  picks,
  readsOn,
  says,
  startsReading,
} from './talking.ts';
import { accepts, saysMore, sendsIt, talks } from './voice.ts';

export const happyPath = {
  chats: Flow.happy('3. Chats: has three, side by side', [
    noChats,
    keepsOpus,
    startsWithFavourite(dinner),
    says(thanks, { to: dinner }),
    leaves(dinner),
    startsReading(week),
    leavesItWriting(week),
    asks(train),
    picks(train, 'Morning'),
    leaves(train),
    opens(week),
    readsOn(week),
  ]),
  voice: Flow.happy('4. Voice: talks, and sends it', [
    noChats,
    talks(firstHalf),
    accepts,
    saysMore(secondHalf, { whole: dinner.prompt }),
    leavesForComputers,
    returnsByPill,
    sendsIt(dinner),
  ]),
  'apps-in-a-chat': Flow.happy('6. Apps in a chat: uses and makes one', [
    noChats,
    addsTodos,
    asks(twoTodos),
    ticksMilk(twoTodos),
    leaves(twoTodos),
    asksToDelete(noMilk),
    deletes,
    leaves(noMilk),
    asksForPulse(pulse),
    saysYes,
  ]),
  later: Flow.happy('7. Later: remembers, and plans ahead', [
    noChats,
    asks(oatMilk),
    forgets,
    remembersAgain,
    leaves(oatMilk),
    asksToSchedule(news),
    schedules,
    movesToTen,
  ]),
};

import { Flow } from '@kestack/kabuki/fake';
import {
  addsWithRightKey,
  approves,
  goesBackRenamed,
  goesBackToAll,
  goesBackToChatGpt,
  goesBackToOpus,
  makesOpusFirst,
  opensClaude,
  renames,
  signsInAtOnce,
  starsTwo,
  startsChatGpt,
} from './agents.ts';
import {
  addsPulse,
  addsTodos,
  findsPulse,
  goesHome,
  looksAt,
  opens,
  removesAndUndoes,
  todos,
  updatesTodos,
} from './apps.ts';
import { connectsAnother, removesIt } from './computers.ts';
import { claudeSignedOut, oneComputer } from './openings.ts';
import {
  findsUpdate,
  goesBackUpdated,
  opensSettings,
  updates,
} from './settings.ts';

export const happyPath = {
  computers: Flow.happy('4. Computers: adds a second one', [
    oneComputer,
    connectsAnother,
    removesIt,
  ]),
  accounts: Flow.happy('1. Accounts: signs in to three', [
    claudeSignedOut,
    opensClaude,
    signsInAtOnce,
    renames,
    goesBackRenamed,
    startsChatGpt,
    approves,
    goesBackToChatGpt,
    addsWithRightKey,
    goesBackToAll,
  ]),
  favourites: Flow.happy('2. Favourites: stars two models', [
    oneComputer,
    starsTwo,
    makesOpusFirst,
    goesBackToOpus,
  ]),
  apps: Flow.happy('3. Apps: adds, opens and updates one', [
    oneComputer,
    addsTodos,
    looksAt(todos),
    opens(todos),
    goesHome(todos),
    looksAt(todos),
    updatesTodos,
    removesAndUndoes(todos),
    findsPulse,
    addsPulse,
  ]),
  settings: Flow.happy('5. Settings: updates Connect', [
    oneComputer,
    opensSettings,
    findsUpdate,
    updates,
    goesBackUpdated,
  ]),
};

import { Flow } from '@kestack/kabuki/fake';
import {
  addsWithKey,
  approves,
  cancels,
  codeIsRefused,
  givesRightKey,
  installs,
  isToldToUpdate,
  makesOpusFirst,
  opensClaude,
  opensMissing,
  opensOld,
  nameIsThere,
  renameIsRefused,
  renames,
  renamesAgain,
  renamesWhileAway,
  signsIn,
  signsOut,
  starsTwo,
  startsChatGpt,
  updateFails,
  updates as updatesClaude,
} from './agents.ts';
import {
  addsHabits,
  addsTodos,
  addsPulse,
  addsWhatIsDamaged,
  addsWithNoScreen,
  arrivesAtLast,
  breaksBuild,
  crashes,
  downloadsScreen,
  findsPulse,
  fixesBuild,
  goesHome,
  habits,
  looksAt,
  opens,
  opensAgain,
  opensWithNoScreen,
  pulseIsHidden,
  removesAndUndoes,
  removesPulse,
  todos,
  todosIsUpToDate,
  updatesTodos,
  changesAreSaved,
  changesWithNoCloud,
} from './apps.ts';
import {
  bringsStudio,
  comesBack,
  connectsAnother,
  goesAway,
  oneIsAway,
  removesIt,
  removesTheOnlyOne,
} from './computers.ts';
import {
  claudeSignedOut,
  noClaudeCode,
  oldClaudeCode,
  oldClaudeCodeElsewhere,
  oneComputer,
} from './openings.ts';
import {
  cloudGoes,
  cloudIsBack,
  findsUpdate,
  findsUpdateWithTodos,
  goesBackUpdated,
  leavesSettings,
  opensSettings,
  updates,
  updatesFromHome,
} from './settings.ts';

export const flows = Flow.group('Computers', {
  one: Flow.group('One Computer', {
    apps: Flow.group('Its Apps', {
      opens: Flow.make('Adds Todos, opens it, and goes back', [
        oneComputer,
        addsTodos,
        looksAt(todos),
        opens(todos),
        goesHome(todos),
      ]),
      changes: Flow.make('Updates Todos, removes it, and takes it back', [
        oneComputer,
        addsTodos,
        looksAt(todos),
        updatesTodos,
        removesAndUndoes(todos),
      ]),
      'from-a-folder': Flow.make(
        'Adds an App from a folder, breaks it, and fixes it',
        [oneComputer, addsHabits, looksAt(habits), breaksBuild, fixesBuild],
      ),
      'made-here': Flow.make(
        'Adds an App made here, removes it, adds it again',
        [oneComputer, findsPulse, addsPulse, removesPulse, addsPulse],
      ),
      crashes: Flow.make('Todos crashes while it is open, and opens again', [
        oneComputer,
        addsTodos,
        looksAt(todos),
        opens(todos),
        crashes(todos),
        opensAgain(todos, 'Try again'),
      ]),
      'crashes-from-a-folder': Flow.make(
        'A Local App crashes while it is open, and opens again',
        [
          oneComputer,
          addsHabits,
          looksAt(habits),
          opens(habits),
          crashes(habits),
          opensAgain(habits, 'Open it again'),
        ],
      ),
      'no-screen': Flow.make(
        'The screen of Todos can’t be downloaded at first',
        [
          oneComputer,
          addsWithNoScreen,
          looksAt(todos),
          opensWithNoScreen,
          downloadsScreen,
        ],
      ),
      'not-downloaded': Flow.make('Todos can’t be downloaded at first', [
        oneComputer,
        addsWhatIsDamaged,
        arrivesAtLast,
      ]),
    }),
    accounts: Flow.group('Its accounts', {
      'signs-in': Flow.make('Signs in to Claude, on the second try', [
        claudeSignedOut,
        opensClaude,
        codeIsRefused,
        signsIn,
      ]),
      'chat-gpt': Flow.make('Adds ChatGPT, with a code for its page', [
        oneComputer,
        startsChatGpt,
        cancels,
        approves,
      ]),
      key: Flow.make('Adds another provider, with a key', [
        oneComputer,
        addsWithKey,
        givesRightKey,
      ]),
      renames: Flow.make('Gives Claude another name', [
        oneComputer,
        opensClaude,
        renames,
      ]),
      'signs-out': Flow.make('Signs out of Claude', [
        oneComputer,
        opensClaude,
        signsOut,
      ]),
      models: Flow.make('Stars two models, and picks which one goes first', [
        oneComputer,
        starsTwo,
        makesOpusFirst,
      ]),
    }),
    'claude-code': Flow.group('Claude Code', {
      installs: Flow.make('Installs Claude', [
        noClaudeCode,
        opensMissing,
        installs,
      ]),
      updates: Flow.make('Updates Claude, on the second try', [
        oldClaudeCode,
        opensOld,
        updateFails,
        updatesClaude,
      ]),
      'updated-elsewhere': Flow.make('Is asked to update Claude elsewhere', [
        oldClaudeCodeElsewhere,
        isToldToUpdate,
      ]),
    }),
    replaced: Flow.make('Removes it, and brings another', [
      oneComputer,
      removesTheOnlyOne,
      bringsStudio,
    ]),
    trouble: Flow.group('Trouble', {
      away: Flow.make('The Computer goes away, and comes back', [
        oneComputer,
        goesAway,
        comesBack,
      ]),
      'renamed-while-away': Flow.make(
        'Gives Claude another name while the Computer is away',
        [oneComputer, opensClaude, renamesWhileAway, comesBack, nameIsThere],
      ),
      'saved-later': Flow.make(
        'Adds an App and a Favourite while Cloud can’t be reached',
        [oneComputer, changesWithNoCloud, changesAreSaved],
      ),
      refused: Flow.make('A new name is refused, and is tried again', [
        oneComputer,
        opensClaude,
        renameIsRefused,
        renamesAgain,
      ]),
      'away-with-an-app': Flow.make(
        'The Computer goes away before its App is added',
        [
          oneComputer,
          findsPulse,
          goesAway,
          pulseIsHidden,
          comesBack,
          addsPulse,
        ],
      ),
    }),
  }),

  several: Flow.group('Several Computers', {
    another: Flow.make(
      'Connects a second one, and removes it once it is away',
      [oneComputer, connectsAnother, oneIsAway, removesIt],
    ),
  }),
});

export const settings = Flow.group('Settings', {
  updates: Flow.make('Connect has an update, and takes it', [
    oneComputer,
    opensSettings,
    findsUpdate,
    updates,
  ]),
  'with-apps': Flow.make('Updates Connect, and Todos with it', [
    oneComputer,
    addsTodos,
    opensSettings,
    findsUpdateWithTodos,
    updates,
    goesBackUpdated,
    looksAt(todos),
    todosIsUpToDate,
  ]),
  'from-home': Flow.make('Finds an update, and takes it from the Computers', [
    oneComputer,
    opensSettings,
    findsUpdate,
    leavesSettings,
    updatesFromHome,
  ]),
  'no-cloud': Flow.make('Cloud can’t be reached, and then it can', [
    oneComputer,
    opensSettings,
    cloudGoes,
    cloudIsBack,
  ]),
});

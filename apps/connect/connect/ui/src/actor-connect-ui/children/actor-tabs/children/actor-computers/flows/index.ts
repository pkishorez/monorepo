import { Flow } from '@kestack/kabuki/fake';
import {
  addsWork,
  changesHome,
  codeIsRefused,
  opensClaude,
  removesAndUndoes as removesClaudeAndUndoes,
  signsIn,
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
import { claudeSignedOut, oneComputer } from './openings.ts';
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
    agents: Flow.group('Its agents', {
      'signs-in': Flow.make('Signs in to Claude, on the second try', [
        claudeSignedOut,
        opensClaude,
        codeIsRefused,
        signsIn,
      ]),
      'another-home': Flow.make('Gives Claude another home folder', [
        oneComputer,
        opensClaude,
        changesHome,
      ]),
      'second-account': Flow.make('Adds a second Claude account', [
        oneComputer,
        addsWork,
      ]),
      removes: Flow.make('Removes Claude, and takes it back', [
        oneComputer,
        opensClaude,
        removesClaudeAndUndoes,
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

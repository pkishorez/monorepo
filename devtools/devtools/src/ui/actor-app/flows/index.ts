import { Flow } from '@kestack/kabuki/fake';
import {
  addsLauncher,
  choosesGoogle,
  cloudCrashes,
  deletesLauncher,
  looksIntoServer,
  isBuilt,
  opensAuth,
  opensLauncher,
  startsConnect,
  startsSlowly,
  stopsAll,
  takesItOver,
  triesCloudAgain,
} from './apps.js';
import {
  chromeCloses,
  fillsScreen,
  opensItsFlows,
  isDownloaded,
  opensSafari,
  opensSecond,
  opensWebApp,
  stopsIt,
  usesIt,
  watches,
} from './browsers.js';
import {
  connectsAgain,
  devtoolsAnswers,
  devtoolsStops,
  drops,
  folds,
  looksInto,
  neverReturns,
  opensAnew,
  otterOpens,
} from './kabuki-apps.js';
import {
  nothingOpen,
  otterPageDown,
  otterPageOpen,
  otterPageSlow,
  threeShops,
  worktreeOnFakes,
  worktreeOpen,
  worktreeWithMistake,
  worktreeWithPrograms,
} from './openings.js';
import {
  addsBlog,
  cannotAdd,
  opensMonorepo,
  opensReadme,
  removesMonorepo,
  worktreeIsDeleted,
} from './projects.js';
import {
  allPass,
  cannotStopCloud,
  looksAtPictures,
  oneFails,
  opensFlows,
  opensPassed,
  opensTests,
  playsAll,
  playsFlow,
  playsFromHere,
  readsWhy,
  stopsTests,
} from './tests.js';

const kabukiApps = Flow.group('Kabuki apps', {
  opens: Flow.make('One opens, and is looked into', [
    nothingOpen,
    otterOpens,
    looksInto,
  ]),
  folds: Flow.make('One is open three times, and is folded', [
    threeShops,
    folds,
  ]),
  trouble: Flow.group('Trouble', {
    drops: Flow.make('Its connection drops, for a moment and then for good', [
      otterPageOpen,
      drops,
      connectsAgain,
      drops,
      neverReturns,
      opensAnew,
    ]),
    stops: Flow.make('DevTools stops running', [otterPageOpen, devtoolsStops]),
    slow: Flow.make('DevTools is slow to answer', [
      otterPageSlow,
      devtoolsAnswers,
    ]),
    down: Flow.make('DevTools did not run, and then it does', [
      otterPageDown,
      devtoolsAnswers,
    ]),
  }),
});

const projects = Flow.group('Projects', {
  adds: Flow.make('Adds one from its folder', [nothingOpen, addsBlog]),
  removes: Flow.make('Opens one, which loses a worktree, and removes it', [
    nothingOpen,
    opensMonorepo,
    worktreeIsDeleted,
    removesMonorepo,
  ]),
  trouble: Flow.group('Trouble', {
    adding: Flow.make('DevTools stops running as one is added', [
      nothingOpen,
      cannotAdd,
    ]),
    'no-workbench': Flow.make('A worktree has no workbench.ts', [
      nothingOpen,
      opensMonorepo,
      opensReadme,
    ]),
  }),
});

const apps = Flow.group('Its apps', {
  all: Flow.make('Stops everything, and starts one part of it', [
    worktreeOpen,
    stopsAll,
    startsConnect,
  ]),
  launchers: Flow.make('Starts a launcher, adds one, and deletes one', [
    worktreeOpen,
    startsSlowly,
    isBuilt,
    addsLauncher,
    deletesLauncher,
  ]),
  google: Flow.make('Runs auth with the real Google', [
    worktreeOpen,
    opensAuth,
    choosesGoogle,
    takesItOver,
  ]),
  programs: Flow.make('Looks into a program of the launcher', [
    worktreeWithPrograms,
    opensLauncher,
    looksIntoServer,
  ]),
  trouble: Flow.group('Trouble', {
    crash: Flow.make('One stops by itself, and is started again', [
      worktreeOpen,
      cloudCrashes,
      triesCloudAgain,
    ]),
    mistake: Flow.make('A mistake is saved in the workbench.ts', [
      worktreeWithMistake,
    ]),
  }),
});

const browsers = Flow.group('Its browsers', {
  uses: Flow.make('Watches one, uses it, and stops it', [
    worktreeOpen,
    watches,
    usesIt,
    stopsIt,
  ]),
  full: Flow.make('Watches one full screen', [
    worktreeOpen,
    watches,
    fillsScreen,
  ]),
  second: Flow.make('Opens a second one, once Chrome is downloaded', [
    worktreeOpen,
    opensSecond,
    isDownloaded,
  ]),
  safari: Flow.make('Opens the web app in Safari', [
    worktreeOpen,
    opensWebApp,
    opensSafari,
  ]),
  'its-flows': Flow.make('Opens the flows of the app one shows', [
    worktreeOpen,
    watches,
    opensItsFlows,
  ]),
  trouble: Flow.group('Trouble', {
    closes: Flow.make('Chrome closes by itself', [
      worktreeOpen,
      watches,
      chromeCloses,
    ]),
  }),
});

const tests = Flow.group('Its tests', {
  passes: Flow.make('Plays them all, and they pass', [
    worktreeOpen,
    opensTests,
    playsAll,
    allPass,
  ]),
  pictures: Flow.make('Looks at the pictures of one', [
    worktreeOpen,
    opensTests,
    opensPassed,
    looksAtPictures,
  ]),
  'on-fakes': Flow.make('Plays the Flows of an app on fakes', [
    worktreeOnFakes,
    opensFlows,
    playsFlow,
  ]),
  'in-use': Flow.make('Stops an app they use, once they are stopped', [
    worktreeOpen,
    playsFromHere,
    cannotStopCloud,
    stopsTests,
  ]),
  trouble: Flow.group('Trouble', {
    fails: Flow.make('One fails, and says why', [
      worktreeOpen,
      opensTests,
      playsAll,
      oneFails,
      readsWhy,
    ]),
  }),
});

export const flows = {
  'kabuki-apps': kabukiApps,
  projects,
  worktree: Flow.group('A worktree', { apps, browsers, tests }),
};

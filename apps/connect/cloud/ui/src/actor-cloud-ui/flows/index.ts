import { Flow } from '@kestack/kabuki/fake';
import {
  breaks,
  cannotFind,
  cannotReset,
  cloudAnswers,
  cloudGoes,
  cloudIsBack,
  downloadBreaks,
  downloadsIt,
  findsAfterAll,
  findsNewer,
  graceRunsConnect,
  resets,
  starts,
  startsOlder,
  updates,
} from './connect.ts';
import {
  adaIsIn,
  adaWaits,
  graceIsNew,
  nobody,
  signInAway,
} from './openings.ts';
import {
  adaSignsIn,
  addsGrace,
  closesGoogle,
  goesToGoogle,
  googleGoesAway,
  signsOutButDataStays,
  signsOutOfBoth,
  switchesToAda,
  triesAgain,
} from './sign-in.ts';

const signedOut = Flow.group('Signed out', {
  'all-the-way': Flow.make('Signs in, all the way until Connect is open', [
    nobody,
    goesToGoogle,
    adaSignsIn,
    cloudAnswers,
    downloadsIt,
    starts,
  ]),
  closes: Flow.make('Goes to Google, and closes it', [
    nobody,
    goesToGoogle,
    closesGoogle,
  ]),
  trouble: Flow.group('Trouble', {
    away: Flow.make('The sign-in can’t be reached, as it opens and later', [
      signInAway,
      triesAgain,
      goesToGoogle,
      googleGoesAway,
    ]),
  }),
});

const signedIn = Flow.group('Signed in', {
  first: Flow.group('No Computer yet', {
    runs: Flow.make('Runs Connect on the first one, and it opens', [
      graceIsNew,
      graceRunsConnect,
    ]),
    trouble: Flow.group('Trouble', {
      away: Flow.make('Cloud goes away before the first one is there', [
        graceIsNew,
        cloudGoes,
        cloudIsBack,
        graceRunsConnect,
      ]),
    }),
  }),
  opening: Flow.group('Connect is opening', {
    older: Flow.make('An older Connect opens too', [
      adaWaits,
      cloudAnswers,
      startsOlder,
    ]),
    trouble: Flow.group('Trouble', {
      away: Flow.make('Cloud can’t be reached, and then it can', [
        adaWaits,
        cannotFind,
        findsAfterAll,
        downloadsIt,
        starts,
      ]),
      download: Flow.make('The download breaks off, and a newer one opens', [
        adaWaits,
        cloudAnswers,
        downloadBreaks,
        findsNewer,
        updates,
      ]),
    }),
  }),
  open: Flow.group('Connect is open', {
    accounts: Flow.make('Adds an account, switches back, and signs out', [
      adaIsIn,
      addsGrace,
      switchesToAda,
      signsOutOfBoth,
    ]),
    trouble: Flow.group('Trouble', {
      breaks: Flow.make('Connect breaks, and is reset on the second try', [
        adaIsIn,
        breaks,
        cannotReset,
        resets,
      ]),
      'data-stays': Flow.make('Signs out, and some data stays', [
        adaIsIn,
        signsOutButDataStays,
      ]),
    }),
  }),
});

export const flows = { 'signed-out': signedOut, 'signed-in': signedIn };

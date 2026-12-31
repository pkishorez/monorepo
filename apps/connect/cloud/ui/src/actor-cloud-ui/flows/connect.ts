import { Locator } from '@kestack/kabuki/fake';
import {
  cloud,
  connectPage,
  downloads,
  grace,
  line,
  net,
} from '../../fakes/index.ts';
import {
  away,
  broken,
  button,
  downloading,
  failed,
  finding,
  noComputer,
  open,
  press,
  starting,
} from './places.ts';

const { text } = Locator;

const isOpen = [text('Connect opens here')];

const facts = {
  noCloud: 'no line to Cloud',
  newer: 'a newer Connect',
};

export const graceRunsConnect = noComputer.step(
  'Runs Connect on the first one',
  {
    do: [cloud.do.AddComputer({ email: grace.email, name: grace.computer })],
    to: open,
    see: isOpen,
    unless: [facts.noCloud],
  },
);

export const cloudGoes = noComputer.step('The line to Cloud drops', {
  do: [net.do.Cut(line)],
  see: [text('Cloud can’t be reached. Trying again.')],
  gives: [facts.noCloud],
});

export const cloudIsBack = noComputer.step('The line to Cloud is back', {
  do: [net.do.Restore(line)],
  see: [text('Cloud can’t be reached. Trying again.').absent()],
  ends: [facts.noCloud],
});

export const cloudAnswers = finding.step('Cloud finds the Computers', {
  do: [net.do.LetAnswersGo(line)],
  to: downloading,
});

export const downloadsIt = downloading.step('Connect is downloaded', {
  do: [downloads.do.LetDownloadsGo()],
  to: starting,
});

export const starts = starting.step('Connect is ready', {
  do: [connectPage.do.LetStart()],
  to: open,
  see: [...isOpen, text('Welcome, Ada').absent()],
});

export const startsOlder = downloading.step(
  'An older Connect starts, which can’t say that it is ready',
  {
    do: [
      connectPage.do.BeOlder(),
      connectPage.do.LetStart(),
      downloads.do.LetDownloadsGo(),
    ],
    to: open,
    see: isOpen,
  },
);

export const cannotFind = finding.step('The line to Cloud drops', {
  do: [net.do.Cut(line), net.do.LetAnswersGo(line)],
  to: away,
  see: [text('Connect couldn’t open')],
});

export const findsAfterAll = away.step('The line to Cloud is back', {
  do: [net.do.Restore(line)],
  to: downloading,
});

export const downloadBreaks = downloading.step('The download breaks off', {
  do: [downloads.do.BreakDownloads(), downloads.do.LetDownloadsGo()],
  to: failed,
  see: [text('Connect couldn’t open'), button('Update Connect').absent()],
});

export const findsNewer = failed.step('Tries again, and a newer one is out', {
  do: [cloud.do.PublishConnect(), press('Try again')],
  see: [button('Update Connect')],
  gives: [facts.newer],
});

export const updates = failed.step('Updates to the newer one', {
  do: [
    downloads.do.MendDownloads(),
    connectPage.do.LetStart(),
    press('Update Connect'),
  ],
  to: open,
  see: isOpen,
  ends: [facts.newer],
});

export const breaks = open.step('Connect breaks', {
  do: [connectPage.do.Break()],
  to: broken,
  see: [text('Connect stopped working')],
});

export const cannotReset = broken.step('Resets it, with no line to Cloud', {
  do: [net.do.Cut(line), press('Reset Connect')],
  see: [text('Couldn’t reset: Cloud can’t be reached')],
  gives: [facts.noCloud],
});

export const resets = broken.step('Resets it, once Cloud is back', {
  do: [net.do.Restore(line), press('Reset Connect')],
  to: open,
  see: isOpen,
  ends: [facts.noCloud],
});

import { Act, Locator } from '@kestack/kabuki/fake';
import { devtoolsServer } from '../../services/devtools-server/fake/index.js';
import { OTTER } from './openings.js';
import { follow, home, inspector, link, press } from './places.js';

const { role, text } = Locator;

const {
  Answer,
  BringBackSession,
  GoneSession,
  LoseSession,
  OpenSession,
  StopAnswering,
} = devtoolsServer.do;

const { name } = OTTER;

const consoleTab = role('tab', { name: 'Console' });

const facts = {
  listed: 'a Kabuki app in the list',
  folded: 'the open ones folded away',
  dropped: 'a connection that dropped',
  gone: 'an app that is gone',
  stopped: 'DevTools not running',
  asked: 'an answer of DevTools',
};

export const otterOpens = home.step('A Kabuki app opens in a browser', {
  do: [OpenSession(OTTER)],
  see: [link(`${name}, connected`)],
  gives: [facts.listed],
});

export const looksInto = home.step('Looks into it', {
  do: [follow(`${name}, connected`)],
  to: inspector,
  see: [consoleTab, text('Shop')],
  needs: [facts.listed],
});

export const folds = home.step('Folds them away, and out again', {
  do: [
    press('shop, 3 open'),
    Act.waitFor(link('brave-wren, connected').absent()),
    press('shop, 3 open'),
  ],
  see: [link('brave-wren, connected')],
});

export const drops = inspector.step('Its connection drops', {
  do: [LoseSession({ name })],
  see: [text('Reconnecting to the app…')],
  unless: [facts.gone],
  gives: [facts.dropped],
});

export const connectsAgain = inspector.step('It connects again', {
  do: [BringBackSession({ name })],
  see: [consoleTab, text('Reconnecting to the app…').absent()],
  ends: [facts.dropped],
});

export const neverReturns = inspector.step('It never comes back', {
  do: [GoneSession({ name })],
  see: [text(`Gone, waiting for ${name}`)],
  ends: [facts.dropped],
  gives: [facts.gone],
});

export const opensAnew = inspector.step('It is opened again', {
  do: [OpenSession(OTTER)],
  see: [consoleTab, text(`Gone, waiting for ${name}`).absent()],
  ends: [facts.gone],
});

export const devtoolsStops = inspector.step('DevTools stops running', {
  do: [StopAnswering()],
  see: [text('Can’t reach DevTools. This is what it said last.'), consoleTab],
});

export const devtoolsAnswers = inspector.step(
  'DevTools answers, and the app is open',
  { do: [OpenSession(OTTER), Answer()], see: [consoleTab] },
);

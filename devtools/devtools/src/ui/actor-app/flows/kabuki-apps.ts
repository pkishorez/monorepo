import { Act, Locator } from '@kestack/kabuki/fake';
import { devtoolsServer } from '../../services/devtools-server/fake/index.js';
import { OTTER } from './openings.js';
import { cartFlow, follow, home, flowsPage, link, press } from './places.js';

const { text } = Locator;

const {
  Answer,
  BringBackSession,
  GoneSession,
  LoseSession,
  OpenSession,
  StopAnswering,
} = devtoolsServer.do;

const { name } = OTTER;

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
  to: flowsPage,
  see: [cartFlow],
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

export const drops = flowsPage.step('Its connection drops', {
  do: [LoseSession({ name })],
  see: [text('Reconnecting to the app…')],
  unless: [facts.gone],
  gives: [facts.dropped],
});

export const connectsAgain = flowsPage.step('It connects again', {
  do: [BringBackSession({ name })],
  see: [cartFlow, text('Reconnecting to the app…').absent()],
  ends: [facts.dropped],
});

export const neverReturns = flowsPage.step('It never comes back', {
  do: [GoneSession({ name })],
  see: [text(`Gone, waiting for ${name}`)],
  ends: [facts.dropped],
  gives: [facts.gone],
});

export const opensAnew = flowsPage.step('It is opened again', {
  do: [OpenSession(OTTER)],
  see: [cartFlow, text(`Gone, waiting for ${name}`).absent()],
  ends: [facts.gone],
});

export const devtoolsStops = flowsPage.step('DevTools stops running', {
  do: [StopAnswering()],
  see: [text('Can’t reach DevTools. This is what it said last.'), cartFlow],
});

export const devtoolsAnswers = flowsPage.step(
  'DevTools answers, and the app is open',
  { do: [OpenSession(OTTER), Answer()], see: [cartFlow] },
);

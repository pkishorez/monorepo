import { Flow, Locator } from '@kestack/kabuki/fake';
import { devtoolsServer } from '../../services/devtools-server/fake/index.js';
import { workbenchServer } from '../../workbench/services/workbench-server/fake/index.js';
import { button, home, inspector, link, worktree } from './places.js';

const { role, text } = Locator;

export const OTTER = { name: 'calm-otter', app: 'hybrid' };

const SHOPS = ['swift-raven', 'bold-hare', 'brave-wren'];

const LAUNCHER = 'connect-launcher-1.feat-workbench.monorepo';

const { OpenSession, HoldAnswers, StopAnswering } = devtoolsServer.do;

const otterPage = `/kabuki-apps/${OTTER.name}`;

const WORKTREE = '/workbench/monorepo/feat-workbench';

export const nothingOpen = Flow.opens(
  'Opens DevTools, with no Kabuki app open',
  {
    at: home,
    see: [text('No Kabuki apps open'), link('monorepo, 1 failed, 5 running')],
  },
);

export const threeShops = Flow.opens(
  'Opens DevTools, with one app open three times',
  {
    at: home,
    do: SHOPS.map((name) => OpenSession({ name, app: 'shop' })),
    see: [button('shop, 3 open'), link('brave-wren, connected')],
  },
);

export const otterPageOpen = Flow.opens('Opens the page of a Kabuki app', {
  at: inspector,
  url: otterPage,
  do: [OpenSession(OTTER)],
  see: [role('tab', { name: 'Console' })],
});

export const otterPageSlow = Flow.opens(
  'Opens the page of a Kabuki app, and DevTools is slow',
  {
    at: inspector,
    url: otterPage,
    do: [HoldAnswers()],
    see: [role('tab', { name: 'Console' }).absent()],
  },
);

export const otterPageDown = Flow.opens(
  'Opens the page of a Kabuki app, and DevTools does not run',
  {
    at: inspector,
    url: otterPage,
    do: [StopAnswering()],
    see: [text('Can’t reach DevTools')],
  },
);

export const worktreeOpen = Flow.opens('Opens a worktree, with apps running', {
  at: worktree,
  url: WORKTREE,
  see: [button('Stop all'), link('Open cloud, Running')],
});

export const worktreeWithPrograms = Flow.opens(
  'Opens a worktree, with programs that dial DevTools',
  {
    at: worktree,
    url: WORKTREE,
    do: ['launcher', 'connect-server'].map((app) =>
      OpenSession({ name: `${app}.${LAUNCHER}`, app, kind: 'Program' }),
    ),
    see: [link('Open launcher 1, Running')],
  },
);

export const worktreeWithMistake = Flow.opens(
  'Opens a worktree, with a mistake in its workbench.ts',
  {
    at: worktree,
    url: WORKTREE,
    do: [
      workbenchServer.do.BreakWorkbench({
        project: 'monorepo',
        worktree: 'feat-workbench',
      }),
    ],
    see: [text('Couldn’t read its workbench.ts.'), button('Check again')],
  },
);

export const worktreeOnFakes = Flow.opens(
  'Opens a worktree, with an app open on fakes',
  {
    at: worktree,
    url: WORKTREE,
    do: [
      OpenSession({
        name: 'browser-1.connect-ui.feat-workbench.monorepo',
        app: 'connect',
        isOnFakes: true,
      }),
    ],
    see: [link('Watch Browser 1, At /chats')],
    gives: ['an app on fakes'],
  },
);

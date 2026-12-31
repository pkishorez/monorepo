import { Locator } from '@kestack/kabuki/fake';
import { devtoolsServer } from '../../services/devtools-server/fake/index.js';
import { workbenchServer } from '../../workbench/services/workbench-server/fake/index.js';
import {
  browser,
  button,
  follow,
  inspector,
  instance,
  link,
  press,
  worktree,
} from './places.js';

const { role, text } = Locator;

const { CrashBrowser, FinishDownload, HoldDownload } = workbenchServer.do;

const ID = 'browser-1.connect-ui.feat-workbench.monorepo';

const downloading = 'a browser that downloads';

export const opensSecond = worktree.step(
  'Opens a second browser, before Chrome is on this computer',
  {
    do: [HoldDownload(), press('Open a browser on ui')],
    see: [link('Watch Browser 2, Downloading Chrome, once…')],
    gives: [downloading],
  },
);

export const isDownloaded = worktree.step('Chrome is downloaded', {
  do: [FinishDownload()],
  see: [link('Watch Browser 2, At /chats'), button('Stop Browser 2')],
  ends: [downloading],
});

export const watches = worktree.step('Watches the browser of the web app', {
  do: [follow('Watch Browser 1, At /chats')],
  to: browser,
  see: [link('Open in Chrome')],
});

export const usesIt = browser.step('Goes back in it, and reloads the page', {
  do: [press('Back, in the browser'), press('Reload the page')],
  see: [link('Open in Chrome')],
});

export const fillsScreen = browser.step('Watches it full screen', {
  do: [press('Full screen')],
  see: [
    role('dialog', { name: 'Browser 1 · connect-ui' }),
    role('application'),
  ],
  gives: ['the browser full screen'],
});

export const stopsIt = browser.step('Stops it', {
  do: [press('Stop browser')],
  to: worktree,
  see: [link('Open ui, Running'), link('Watch Browser 1, At /chats').absent()],
  unless: ['the browser full screen'],
});

export const inspectsPage = browser.step(
  'Its app connects, and is looked into',
  {
    do: [
      devtoolsServer.do.OpenSession({ name: ID, app: 'connect' }),
      follow('Inspect'),
    ],
    to: inspector,
    see: [
      role('heading', { name: 'Kabuki Session' }),
      role('tab', { name: 'Console' }),
    ],
  },
);

export const chromeCloses = browser.step('Chrome closes by itself', {
  do: [CrashBrowser({ id: ID })],
  see: [text('Chrome closed by itself.')],
});

export const opensWebApp = worktree.step('Opens the web app', {
  do: [follow('Open ui, Running')],
  to: instance,
  see: [button('Open a browser')],
});

export const opensSafari = instance.step('Opens Safari on it', {
  do: [press('Open Safari')],
  to: browser,
  see: [role('heading', { name: 'Safari 2' })],
});

import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import { routes } from '../../../../../../routes.js';
import { KabukiSessions } from '../../../../../../replica/index.js';
import {
  rowsIn,
  StopScenarios,
  WorkbenchBrowsers,
  WorkbenchInstances,
} from '../../../../../replica/index.js';
import {
  closeRefused,
  refusedWith,
  unlessRefused,
} from '../../shared/index.js';
import { closeThenLeave, pass } from './effects.js';
import { AppBrowserShape } from './shape.js';
import { joined, watchedBrowser } from './shared/index.js';
import { Body } from './view/index.js';

const failed = ({ message }: { readonly message: string }) => ({
  _tag: 'Refused' as const,
  message,
});

export const AppBrowser = AppBrowserShape.build({
  init: () => ({
    model: { refused: null, waiting: [] },
    state: { _tag: 'Idle' },
  }),
  on: {
    Closed: (_, self) => {
      const { project, worktree } = self.props;
      const browser = watchedBrowser(self);
      if (browser === null) return {};
      return unlessRefused(
        closeRefused(rowsIn(self.data.instances.value), browser),
        () => ({
          command: closeThenLeave({ id: browser.id, project, worktree }),
        }),
      );
    },
    Returned: (_, { props }) => ({
      command: Router.replace(routes.Workbench.Worktree.Browser(props)),
    }),
    TestsStopped: () => ({ command: StopScenarios.run({}, { failed }) }),
    RefusalSeen: () => ({ model: { refused: null } }),
    Refused: ({ message }) => ({ model: { refused: refusedWith(message) } }),
  },
  data: {
    browsers: WorkbenchBrowsers.read(() => ({})),
    instances: WorkbenchInstances.read(() => ({})),
    sessions: KabukiSessions.read(() => ({})),
  },
  states: {
    Idle: {
      on: {
        Acted: ({ act }, self) => {
          const browser = watchedBrowser(self);
          return browser?.status === 'Open'
            ? {
                state: { _tag: 'Passing' },
                command: pass({ id: browser.id, acts: [act] }),
              }
            : {};
        },
      },
    },
    Passing: {
      on: {
        Acted: ({ act }, { model }) => ({
          model: { waiting: joined(model.waiting, act) },
        }),
        Passed: (_, self) => {
          const { waiting } = self.model;
          const browser = watchedBrowser(self);
          return browser?.status !== 'Open' || waiting.length === 0
            ? { model: { waiting: [] }, state: { _tag: 'Idle' } }
            : {
                model: { waiting: [] },
                command: pass({ id: browser.id, acts: waiting }),
              };
        },
      },
    },
  },
});

export const AppBrowserView = View.make(AppBrowser, (self) => (
  <Body {...self} />
));

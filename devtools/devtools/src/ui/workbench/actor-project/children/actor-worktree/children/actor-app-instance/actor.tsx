import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import type { InstanceOf } from '@kestack/kabuki/types';
import { routes } from '../../../../../../routes.js';
import { KabukiSessions } from '../../../../../../replica/index.js';
import {
  StopInstances,
  StopScenarios,
  WorkbenchApps,
  WorkbenchBrowsers,
  WorkbenchInstances,
  WorkbenchLog,
  WorkbenchProjects,
} from '../../../../../replica/index.js';
import {
  changeRefused,
  placeIn,
  refusedWith,
  startAsked,
  stopAsked,
  unlessRefused,
} from '../../shared/index.js';
import {
  deleteThenLeave,
  keepSecrets,
  openThenShow,
  startThenShow,
} from './effects.js';
import { AppInstanceShape } from './shape.js';
import {
  holderOfAddress,
  missingSecrets,
  shownWay,
  startedAs,
} from './shared/index.js';
import { Body } from './view/index.js';

type Self = InstanceOf<typeof AppInstanceShape>;

const failed = ({ message }: { readonly message: string }) => ({
  _tag: 'Refused' as const,
  message,
});

const inUse = (self: Self) =>
  changeRefused(placeIn(self), {
    _tag: 'Instance',
    name: self.props.instance,
  });

const start = (
  self: Self,
  way: string,
  how: { readonly takeOver?: boolean; readonly rebuild?: boolean } = {},
) => ({
  model: { refused: null },
  state: { _tag: 'Idle' as const },
  command: startThenShow({
    ...startAsked(placeIn(self), startedAs(self, way), how),
    shown: self.props.instance,
  }),
});

const startUnlessHeld = (self: Self, way: string) =>
  holderOfAddress(self, way) === null
    ? start(self, way)
    : { state: { _tag: 'AskingTakeOver' as const, way } };

const askOrStart = (self: Self, way: string) =>
  missingSecrets(self, way).length > 0
    ? { state: { _tag: 'AskingSecrets' as const, way } }
    : startUnlessHeld(self, way);

export const AppInstance = AppInstanceShape.build({
  init: () => ({ model: { refused: null }, state: { _tag: 'Idle' } }),
  on: {
    Started: (_, self) =>
      unlessRefused(inUse(self), () => askOrStart(self, shownWay(self))),
    Rebuilt: (_, self) =>
      unlessRefused(inUse(self), () =>
        start(self, shownWay(self), { rebuild: true }),
      ),
    WaySwitched: ({ way }, self) =>
      unlessRefused(inUse(self), () => askOrStart(self, way)),
    SecretsKept: ({ way }, self) => startUnlessHeld(self, way),
    Stopped: (_, self) =>
      unlessRefused(inUse(self), () => ({
        command: StopInstances.run(
          stopAsked(placeIn(self), {
            _tag: 'Instance',
            name: self.props.instance,
          }),
          { failed },
        ),
      })),
    BrowserAsked: ({ kind }, { props }) => ({
      model: { refused: null },
      command: openThenShow({
        project: props.project,
        worktree: props.worktree,
        name: props.instance,
        kind,
      }),
    }),
    Deleted: (_, self) => {
      const { project, worktree, instance: name } = self.props;
      return unlessRefused(inUse(self), () => ({
        command: deleteThenLeave({ project, worktree, name }),
      }));
    },
    TestsStopped: () => ({ command: StopScenarios.run({}, { failed }) }),
    RefusalSeen: () => ({ model: { refused: null } }),
    Returned: (_, { props }) => ({
      command: Router.replace(routes.Workbench.Worktree.Instance(props)),
    }),
    Refused: ({ message }) => ({
      model: { refused: refusedWith(message) },
    }),
  },
  data: {
    projects: WorkbenchProjects.read(() => ({})),
    apps: WorkbenchApps.read(({ props }) => ({
      project: props.project,
      worktree: props.worktree,
    })),
    instances: WorkbenchInstances.read(() => ({})),
    browsers: WorkbenchBrowsers.read(() => ({})),
    log: WorkbenchLog.read(({ props }) => ({
      project: props.project,
      worktree: props.worktree,
      name: props.instance,
    })),
    sessions: KabukiSessions.read(() => ({})),
  },
  states: {
    Idle: {},
    AskingSecrets: {
      on: {
        SecretsEntered: ({ values }, { state, props }) => ({
          state: { _tag: 'Idle' },
          command: keepSecrets({
            project: props.project,
            worktree: props.worktree,
            way: state.way,
            values,
          }),
        }),
        Dismissed: () => ({ state: { _tag: 'Idle' } }),
      },
    },
    AskingTakeOver: {
      on: {
        TakeOverConfirmed: (_, self) =>
          start(self, self.state.way, { takeOver: true }),
        Dismissed: () => ({ state: { _tag: 'Idle' } }),
      },
    },
  },
});

export const AppInstanceView = View.make(AppInstance, (self) => (
  <Body {...self} />
));

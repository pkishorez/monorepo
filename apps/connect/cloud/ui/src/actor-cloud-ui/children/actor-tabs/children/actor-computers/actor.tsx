import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  AddApp,
  ChangeComputer,
  DeleteData,
  KnownComputers,
  KnownReleases,
  RemoveApp,
  SetApp,
  Update,
  UpdateApp,
} from '../../../../../replica/index.ts';
import { computersSeen } from '../../../../shared/index.ts';
import type { Known } from '../../../../shared/index.ts';
import { App, AppView } from './children/actor-app/index.ts';
import { Computer, ComputerView } from './children/actor-computer/index.ts';
import { reload, takeNewPage, tellToCheck, watchPage } from './effects.ts';
import { runningOn } from '../../shared/index.ts';
import { ComputersShape } from './shape.ts';
import {
  onlyComputer,
  openedApp,
  openedComputer,
  pageOutcome,
  computerReach,
  unreached,
} from './shared/index.ts';
import { Body } from './view/index.ts';

const refused = ({ message }: { readonly message: string }) =>
  ({ _tag: 'ChangeRefused', why: message }) as const;

const changing = (known: Known, computerIds: ReadonlyArray<string>) => {
  const computers = computerIds.map((computerId) => ({
    computerId,
    at: computerReach(known, computerId),
  }));
  return {
    done: () => ({ _tag: 'ChangeKept', computers }) as const,
    failed: refused,
  };
};

const UNCHANGED = {
  refused: null,
  notUpdated: null,
  changed: [],
  saidAt: { _tag: 'Computers' },
} as const;

export const Computers = ComputersShape.build({
  init: () => ({
    model: { ...UNCHANGED, isPageOld: false },
    state: { _tag: 'Still' },
  }),
  data: {
    computers: KnownComputers.read(({ props }) => ({
      account: props.account.id,
    })),
    releases: KnownReleases.read(({ props }) => ({
      account: props.account.id,
    })),
  },
  workers: { page: { run: watchPage } },
  on: {
    Went: ({ to }) => ({
      model: UNCHANGED,
      emit: { _tag: 'Went', to },
    }),
    AppAdded: ({ app }, { props: { account }, data }) => {
      const runOn = onlyComputer({ data });
      return {
        model: UNCHANGED,
        command: AddApp.run(
          { account: account.id, app, runOn },
          changing({ data }, runOn === null ? [] : [runOn]),
        ),
        ...(computersSeen({ data }).length > 1
          ? {
              emit: {
                _tag: 'Went' as const,
                to: { _tag: 'App' as const, app },
              },
            }
          : {}),
      };
    },
    UpdateAsked: (_, { props: { account }, data }) => ({
      model: UNCHANGED,
      command: Update.run(
        { account: account.id },
        changing(
          { data },
          computersSeen({ data }).map(({ computerId }) => computerId),
        ),
      ),
    }),
    AppUpdateAsked: ({ app }, { props: { account }, data }) => ({
      model: UNCHANGED,
      command: UpdateApp.run(
        { account: account.id, app },
        {
          ...changing(
            { data },
            runningOn({ data }, app).map(({ computerId }) => computerId),
          ),
          failed: ({ message }) =>
            ({ _tag: 'AppNotUpdated', app, why: message }) as const,
        },
      ),
    }),
    AppNotUpdated: ({ app, why }) => ({ model: { notUpdated: { app, why } } }),
    PageSaid: ({ isOld }) => ({ model: { isPageOld: isOld } }),
    PageAsked: () => ({ command: takeNewPage({}) }),
    AppRemoved: ({ app }, { props: { account }, data }) => ({
      model: UNCHANGED,
      command: RemoveApp.run(
        { account: account.id, app },
        changing(
          { data },
          computersSeen({ data })
            .filter(({ apps }) => apps.some(({ id }) => id === app))
            .map(({ computerId }) => computerId),
        ),
      ),
      emit: { _tag: 'Went', to: { _tag: 'Computers' } },
    }),
    AppSet: ({ computerId, app, on }, { props: { account }, data }) => ({
      model: UNCHANGED,
      command: SetApp.run(
        {
          account: account.id,
          computerId,
          app,
          state: on ? 'Running' : 'Stopped',
        },
        changing({ data }, [computerId]),
      ),
    }),
    ComputerChanged: ({ computerId, to }, { props: { account }, data }) => ({
      model: UNCHANGED,
      command: ChangeComputer.run(
        { account: account.id, computerId, to },
        changing({ data }, [computerId]),
      ),
      ...(to === 'Removed'
        ? {
            emit: { _tag: 'Went' as const, to: { _tag: 'Computers' as const } },
          }
        : {}),
    }),
    DataUnwanted: ({ computerId, app }, { data }) => {
      const at = computerReach({ data }, computerId);
      return {
        model: UNCHANGED,
        ...(at === null
          ? {}
          : {
              command: DeleteData.run(
                { ...at, computerId, app },
                {
                  done: () => ({ _tag: 'DataDeleted' }) as const,
                  failed: refused,
                },
              ),
            }),
      };
    },
    DataDeleted: () => ({}),
    ChangeKept: ({ computers }, self) => ({
      model: {
        changed: unreached(
          self,
          computers.map(({ computerId }) => computerId),
        ),
        saidAt: self.props.at,
      },
      command: tellToCheck({
        computers: computers.flatMap(({ at }) => at ?? []),
      }),
    }),
    ChangeRefused: ({ why }, { props: { account, at } }) => ({
      model: { refused: why, notUpdated: null, changed: [], saidAt: at },
      command: [
        KnownComputers.refresh({ account: account.id }),
        KnownReleases.refresh({ account: account.id }),
      ],
    }),
    AccountAsked: ({ ask }) => ({ emit: { _tag: 'AccountAsked', ask } }),
  },
  states: {
    Still: {
      on: {
        ReloadAsked: () => ({
          model: UNCHANGED,
          state: { _tag: 'Reloading' },
        }),
      },
    },
    Reloading: {
      workers: { reload: { run: reload } },
      on: { Reloaded: () => ({ state: { _tag: 'Still' } }) },
    },
  },
  children: {
    computer: Actor.child(Computer, {
      each: openedComputer,
      key: ({ computerId }) => computerId,
      props: (self) => ({
        account: self.props.account,
        connections: self.props.connections,
        computer: self.row,
        outcome: pageOutcome(self),
      }),
      emits: {
        AppSet: ({ app, on }, computerId) => ({
          _tag: 'AppSet',
          computerId,
          app,
          on,
        }),
        DataUnwanted: ({ app }, computerId) => ({
          _tag: 'DataUnwanted',
          computerId,
          app,
        }),
        Changed: ({ to }, computerId) => ({
          _tag: 'ComputerChanged',
          computerId,
          to,
        }),
      },
    }),
    app: Actor.child(App, {
      each: openedApp,
      key: ({ id }) => id,
      props: (self) => ({
        account: self.props.account,
        connections: self.props.connections,
        app: self.row,
        outcome: pageOutcome(self),
        notUpdated:
          self.model.notUpdated?.app === self.row.id
            ? self.model.notUpdated.why
            : null,
      }),
      emits: {
        Set: ({ computerId, on }, app) => ({
          _tag: 'AppSet',
          computerId,
          app,
          on,
        }),
        Opened: (_, app) => ({ _tag: 'Went', to: { _tag: 'OpenApp', app } }),
        UpdateAsked: (_, app) => ({ _tag: 'AppUpdateAsked', app }),
        Removed: (_, app) => ({ _tag: 'AppRemoved', app }),
      },
    }),
  },
});

export const ComputersView = View.make(Computers, (self) => (
  <Body
    {...self}
    pages={[
      ...self.children.computer.map((one) => ({
        name: one.props.computer.name,
        page: <ComputerView key={one.key} instance={one} />,
      })),
      ...self.children.app.map((one) => ({
        name: one.props.app.name,
        page: <AppView key={one.key} instance={one} />,
      })),
    ]}
  />
));

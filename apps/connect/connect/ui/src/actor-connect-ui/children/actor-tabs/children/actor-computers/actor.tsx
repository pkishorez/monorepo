import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  AddApp,
  ChangeComputer,
  DeleteData,
  KnownComputers,
  KnownApps,
  KnownNews,
  RemoveApp,
  SetApp,
} from '../../../../../replica/index.ts';
import {
  computersSeen,
  reachable,
  updateSeen,
} from '../../../../shared/index.ts';
import { App, AppView } from './children/actor-app/index.ts';
import { Computer, ComputerView } from './children/actor-computer/index.ts';
import { changeAccounts, reload, tellToCheck, update } from './effects.ts';
import { ComputersShape } from './shape.ts';
import {
  onlyComputer,
  openedApp,
  openedComputer,
  pageOutcome,
  unreached,
} from './shared/index.ts';
import { Body } from './view/index.ts';

const refused = ({ message }: { readonly message: string }) =>
  ({ _tag: 'ChangeRefused', why: message }) as const;

type Seen = Parameters<typeof reachable>[0];

const computerReach = (seen: Seen, computerId: string) => {
  const found = reachable(seen).find((one) => one.computerId === computerId);
  return found === undefined
    ? null
    : { address: found.address, key: found.key };
};

const changing = (seen: Seen, computerId: string) => {
  const computers = [{ computerId, at: computerReach(seen, computerId) }];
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
    model: UNCHANGED,
    state: { _tag: 'Still' },
  }),
  data: {
    computers: KnownComputers.read(({ props }) => ({
      account: props.account.id,
    })),
    apps: KnownApps.read(({ props }) => ({
      account: props.account.id,
    })),
    news: KnownNews.read(({ props }) => ({ account: props.account.id })),
  },
  on: {
    Went: ({ to }) => ({
      model: UNCHANGED,
      emit: { _tag: 'Went', to },
    }),
    AppAdded: ({ app }, self) => {
      const { account } = self.props;
      const computerId = onlyComputer(self);
      return computerId === null
        ? {
            model: UNCHANGED,
            emit: { _tag: 'Went', to: { _tag: 'App', app } },
          }
        : {
            model: UNCHANGED,
            command: AddApp.run(
              { account: account.id, computerId, app },
              changing(self, computerId),
            ),
          };
    },
    AppRemoved: ({ app, computerIds }, self) => ({
      model: UNCHANGED,
      command: computerIds.map((computerId) =>
        RemoveApp.run(
          { account: self.props.account.id, computerId, app },
          changing(self, computerId),
        ),
      ),
      ...(self.props.at._tag === 'App'
        ? {
            emit: { _tag: 'Went' as const, to: { _tag: 'Computers' as const } },
          }
        : {}),
    }),
    AppSet: ({ computerId, app, on }, self) => ({
      model: UNCHANGED,
      command: computersSeen(self).some(
        (computer) =>
          computer.computerId === computerId &&
          computer.apps.some(({ id }) => id === app),
      )
        ? SetApp.run(
            {
              account: self.props.account.id,
              computerId,
              app,
              state: on ? 'Running' : 'Stopped',
            },
            changing(self, computerId),
          )
        : AddApp.run(
            { account: self.props.account.id, computerId, app },
            changing(self, computerId),
          ),
    }),
    ComputerChanged: ({ computerId, to }, self) => ({
      model: UNCHANGED,
      command: ChangeComputer.run(
        { account: self.props.account.id, computerId, to },
        changing(self, computerId),
      ),
      ...(to === 'Removed'
        ? {
            emit: { _tag: 'Went' as const, to: { _tag: 'Computers' as const } },
          }
        : {}),
    }),
    DataUnwanted: ({ computerId, app }, self) => {
      const at = computerReach(self, computerId);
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
        changed: [
          ...new Set([
            ...self.model.changed,
            ...unreached(
              self,
              computers.map(({ computerId }) => computerId),
            ),
          ]),
        ],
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
        KnownApps.refresh({ account: account.id }),
      ],
    }),
    AccountAsked: ({ ask }) => ({ command: changeAccounts({ ask }) }),
  },
  states: {
    Still: {
      on: {
        ReloadAsked: () => ({
          model: UNCHANGED,
          state: { _tag: 'Reloading' },
        }),
        UpdateAsked: (_, { data }) => ({
          model: UNCHANGED,
          state: { _tag: 'Updating', update: updateSeen({ data }) },
        }),
      },
    },
    Reloading: {
      workers: { reload: { run: reload } },
      on: {
        Reloaded: () => ({ state: { _tag: 'Still' } }),
        UpdateAsked: (_, { data }) => ({
          model: UNCHANGED,
          state: { _tag: 'Updating', update: updateSeen({ data }) },
        }),
      },
    },
    Updating: {
      workers: { update: { run: update } },
      on: {
        Updated: (_, self) => ({
          state: { _tag: 'Still' },
          model: {
            changed: unreached(
              self,
              computersSeen(self).map(({ computerId }) => computerId),
            ),
            saidAt: self.props.at,
          },
          command: [
            KnownComputers.refresh({ account: self.props.account.id }),
            KnownApps.refresh({ account: self.props.account.id }),
          ],
        }),
        NotUpdated: ({ why }) => ({
          state: { _tag: 'Still' },
          model: { notUpdated: why },
        }),
      },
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
        AppRemoved: ({ app }, computerId) => ({
          _tag: 'AppRemoved',
          app,
          computerIds: [computerId],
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
      }),
      emits: {
        Set: ({ computerId, on }, app) => ({
          _tag: 'AppSet',
          computerId,
          app,
          on,
        }),
        Opened: (_, app) => ({ _tag: 'Went', to: { _tag: 'OpenApp', app } }),
        Removed: ({ computerIds }, app) => ({
          _tag: 'AppRemoved',
          app,
          computerIds,
        }),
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

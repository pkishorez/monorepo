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
} from '../../../../../replica/index.ts';
import { reachable } from '../../../../shared/index.ts';
import { allApps } from '../../shared/index.ts';
import { Computer, ComputerView } from './children/actor-computer/index.ts';
import { changeAccounts, reload, tellToCheck } from './effects.ts';
import { ComputersShape } from './shape.ts';
import { openedComputer, pageOutcome, unreached } from './shared/index.ts';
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
  removed: null,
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
    UpdateAsked: () => ({ emit: { _tag: 'UpdateAsked' } }),
    AppAdded: ({ computerId, app }, self) => ({
      model: UNCHANGED,
      command: AddApp.run(
        { account: self.props.account.id, computerId, app },
        changing(self, computerId),
      ),
    }),
    AppRemoved: ({ computerId, app }, self) => ({
      model: {
        ...UNCHANGED,
        removed: {
          id: app,
          name: allApps(self).find(({ id }) => id === app)?.name ?? app,
        },
        saidAt: self.props.at,
      },
      command: RemoveApp.run(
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
      model: { refused: why, removed: null, changed: [], saidAt: at },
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
      },
    },
    Reloading: {
      workers: { reload: { run: reload } },
      on: {
        Reloaded: () => ({ state: { _tag: 'Still' } }),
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
        update: self.props.update,
      }),
      emits: {
        UpdateAsked: () => ({ _tag: 'UpdateAsked' }),
        AppOpened: ({ app }) => ({
          _tag: 'Went',
          to: { _tag: 'OpenApp', app },
        }),
        AppAdded: ({ app }, computerId) => ({
          _tag: 'AppAdded',
          computerId,
          app,
        }),
        AppRemoved: ({ app }, computerId) => ({
          _tag: 'AppRemoved',
          computerId,
          app,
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
  },
});

export const ComputersView = View.make(Computers, (self) => (
  <Body
    {...self}
    pages={self.children.computer.map((one) => ({
      name: one.props.computer.name,
      page: <ComputerView key={one.key} instance={one} />,
    }))}
  />
));

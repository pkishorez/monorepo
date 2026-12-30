import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  AddApp,
  AddLocalApp,
  ChangeComputer,
  DeleteData,
  KnownComputers,
  KnownApps,
  KnownNews,
  RemoveApp,
} from '../../../../../replica/index.ts';
import { computersSeen, reachable } from '../../../../shared/index.ts';
import {
  CONNECT,
  hasNoComputer,
  placeAbove,
  placeSettled,
} from '../../shared/index.ts';
import { Computer, ComputerView } from './children/actor-computer/index.ts';
import { Settings, SettingsView } from './children/actor-settings/index.ts';
import { lookAgain, reload, tellToCheck } from './effects.ts';
import { ComputersShape } from './shape.ts';
import { connectRelease, removedApp, unreached } from './shared/index.ts';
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
    model: { ...UNCHANGED, bringing: null },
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
  workers: {
    look: {
      each: (self) =>
        self.model.bringing !== null || hasNoComputer(self) ? ['cloud'] : [],
      run: lookAgain,
    },
  },
  on: {
    BringAsked: (_, self) => ({
      model: {
        bringing: computersSeen(self).map(({ computerId }) => computerId),
      },
    }),
    BringClosed: () => ({ model: { bringing: null } }),
    Went: ({ to }, self) => ({
      model: UNCHANGED,
      emit: { _tag: 'Went', to: placeSettled(self, to) },
    }),
    UpdateAsked: ({ which }) => ({ emit: { _tag: 'UpdateAsked', which } }),
    AppAdded: ({ computerId, app }, self) => ({
      model: UNCHANGED,
      command: AddApp.run(
        { account: self.props.account.id, computerId, app },
        changing(self, computerId),
      ),
    }),
    LocalAppAdded: ({ computerId, folder, app }, self) => ({
      model: UNCHANGED,
      command: AddLocalApp.run(
        { account: self.props.account.id, computerId, folder, app },
        changing(self, computerId),
      ),
    }),
    AppRemoved: ({ computerId, app }, self) => {
      const { at, account } = self.props;
      const isOpen =
        at._tag === 'AppSettings' &&
        at.computerId === computerId &&
        at.app === app;
      const next = isOpen ? placeSettled(self, placeAbove(at)) : at;
      return {
        model: {
          ...UNCHANGED,
          removed: { computerId, id: app, ...removedApp(self, app) },
          saidAt: next,
        },
        command: RemoveApp.run(
          { account: account.id, computerId, app },
          changing(self, computerId),
        ),
        ...(isOpen ? { emit: { _tag: 'Went' as const, to: next } } : {}),
      };
    },
    ComputerChanged: ({ computerId, to }, self) => ({
      model: UNCHANGED,
      command: ChangeComputer.run(
        { account: self.props.account.id, computerId, to },
        changing(self, computerId),
      ),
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
        computers: [
          ...new Map(
            [
              ...computers.flatMap(({ at }) => at ?? []),
              ...reachable(self),
            ].map(({ address, key }) => [address, { address, key }]),
          ).values(),
        ],
      }),
    }),
    ChangeRefused: ({ why }, { props: { account } }) => ({
      model: { ...UNCHANGED, refused: why },
      command: [
        KnownComputers.refresh({ account: account.id }),
        KnownApps.refresh({ account: account.id }),
      ],
    }),
    NoticeGone: ({ notice }) => ({
      model:
        notice === 'refused'
          ? { refused: null }
          : { removed: null, changed: [] },
    }),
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
      each: computersSeen,
      key: ({ computerId }) => computerId,
      props: (self) => ({
        account: self.props.account,
        connections: self.props.connections,
        computer: self.row,
        updates: self.props.updates,
        at: self.props.at,
        isAlone: computersSeen(self).length === 1,
      }),
      emits: {
        Went: ({ to }) => ({ _tag: 'Went', to }),
        UpdateAsked: ({ app }) => ({ _tag: 'UpdateAsked', which: app }),
        AppAdded: ({ app }, computerId) => ({
          _tag: 'AppAdded',
          computerId,
          app,
        }),
        LocalAppAdded: ({ folder, app }, computerId) => ({
          _tag: 'LocalAppAdded',
          computerId,
          folder,
          app,
        }),
        Refused: ({ why }) => ({ _tag: 'ChangeRefused', why }),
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
    settings: Actor.child(Settings, {
      props: (self) => ({
        account: self.props.account,
        accounts: self.props.accounts,
        switchingTo: self.props.switchingTo,
        accountProblem: self.props.accountProblem,
        release: connectRelease(self),
        isOpen: self.props.at._tag === 'Settings',
      }),
      emits: {
        Went: ({ to }) => ({ _tag: 'Went', to }),
        ReloadAsked: () => ({ _tag: 'ReloadAsked' }),
        UpdateAsked: () => ({ _tag: 'UpdateAsked', which: CONNECT }),
      },
    }),
  },
});

export const ComputersView = View.make(Computers, (self) => (
  <Body
    {...self}
    settings={<SettingsView instance={self.children.settings} />}
    computers={self.children.computer.map((one) => (
      <ComputerView key={one.key} instance={one} />
    ))}
  />
));

import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  BuildLocalApp,
  DeleteData,
  KnownComputers,
  KnownApps,
} from '../../../../../../../replica/index.ts';
import {
  AddLocalApp,
  AddLocalAppView,
} from './children/actor-add-local-app/index.ts';
import { ComputerShape } from './shape.ts';
import { reachOf } from '../../../../../../shared/index.ts';
import { foldersAdded } from './shared/index.ts';
import { Body } from './view/index.ts';

const asksToBuild = (
  props: Parameters<typeof reachOf>[0],
  app: string,
  verb: 'Reload' | 'Stop',
) => {
  const at = reachOf(props);
  return at === null
    ? {}
    : {
        command: BuildLocalApp.run(
          { ...at, app, verb },
          {
            done: () => ({ _tag: 'BuildAnswered', why: null }) as const,
            failed: ({ message }) =>
              ({ _tag: 'BuildAnswered', why: message }) as const,
          },
        ),
      };
};

export const Computer = ComputerShape.build({
  init: () => ({ model: { opened: 0 }, state: { _tag: 'Still' } }),
  data: {
    computers: KnownComputers.read(({ props }) => ({
      account: props.account.id,
    })),
    apps: KnownApps.read(({ props }) => ({
      account: props.account.id,
    })),
    deletions: DeleteData.transactions.read(),
  },
  on: {
    PageAsked: () => ({ emit: { _tag: 'PageOpened' } }),
    OpenAsked: ({ app }) => ({ emit: { _tag: 'AppOpened', app } }),
    CheckAsked: (_, { props: { account } }) => ({
      command: KnownApps.refresh({ account: account.id }),
    }),
    UpdateAsked: ({ app }) => ({ emit: { _tag: 'UpdateAsked', app } }),
    AppAdded: ({ app }) => ({ emit: { _tag: 'AppAdded', app } }),
    AppRemoved: ({ app }) => ({ emit: { _tag: 'AppRemoved', app } }),
    DeleteDataAsked: ({ app }) => ({ emit: { _tag: 'DataUnwanted', app } }),
    ReloadAsked: ({ app }, { props }) => asksToBuild(props, app, 'Reload'),
    StopBuildAsked: ({ app }, { props }) => asksToBuild(props, app, 'Stop'),
    BuildAnswered: ({ why }) =>
      why === null ? {} : { emit: { _tag: 'Refused', why } },
    StopAsked: () => ({ emit: { _tag: 'Changed', to: 'Stopped' } }),
    StartAsked: () => ({ emit: { _tag: 'Changed', to: 'Running' } }),
    RemoveAsked: () => ({ emit: { _tag: 'Changed', to: 'Removed' } }),
  },
  states: {
    Still: {
      on: {
        FolderAsked: (_, { model }) => ({
          model: { opened: model.opened + 1 },
          state: { _tag: 'FindingFolder' },
        }),
      },
    },
    FindingFolder: {
      on: {
        FolderDismissed: () => ({ state: { _tag: 'Still' } }),
        FolderChosen: ({ folder, app }) => ({
          state: { _tag: 'Still' },
          emit: { _tag: 'LocalAppAdded', folder, app },
        }),
      },
    },
  },
  children: {
    addLocalApp: Actor.child(AddLocalApp, {
      each: ({ model }) => (model.opened === 0 ? [] : [`${model.opened}`]),
      props: ({ props }) => ({
        computer: props.computer.name,
        reach: reachOf(props),
        added: foldersAdded(props),
      }),
      emits: {
        Chosen: ({ folder, app }) => ({ _tag: 'FolderChosen', folder, app }),
      },
    }),
  },
});

export const ComputerView = View.make(Computer, (self) => (
  <Body
    {...self}
    addLocalApp={self.children.addLocalApp.map((one) => (
      <AddLocalAppView key={one.key} instance={one} />
    ))}
  />
));

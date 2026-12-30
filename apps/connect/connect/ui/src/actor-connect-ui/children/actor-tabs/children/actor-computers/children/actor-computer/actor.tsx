import { Actor } from '@kestack/kabuki';
import { View, useChild } from '@kestack/kabuki/react';
import {
  DeleteData,
  KnownApps,
  KnownComputers,
} from '../../../../../../../replica/index.ts';
import { reachOf } from '../../../../../../shared/index.ts';
import { AddApp, AddAppView } from './children/actor-add-app/index.ts';
import { Agents, AgentsView, needsYou } from './children/actor-agents/index.ts';
import {
  AppSettings,
  AppSettingsView,
} from './children/actor-app-settings/index.ts';
import { ComputerShape } from './shape.ts';
import { agentShown, appShown, foldersAdded } from './shared/index.ts';
import { Body } from './view/index.ts';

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
    Went: ({ to }) => ({ emit: { _tag: 'Went', to } }),
    UpdateAsked: ({ app }) => ({ emit: { _tag: 'UpdateAsked', app } }),
    AppAdded: ({ app }) => ({ emit: { _tag: 'AppAdded', app } }),
    AppRemoved: ({ app }) => ({ emit: { _tag: 'AppRemoved', app } }),
    Refused: ({ why }) => ({ emit: { _tag: 'Refused', why } }),
    DeleteDataAsked: ({ app }) => ({ emit: { _tag: 'DataUnwanted', app } }),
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
    appSettings: Actor.child(AppSettings, {
      each: appShown,
      props: ({ props }, app) => ({
        account: props.account,
        connections: props.connections,
        computer: props.computer,
        updates: props.updates,
        app,
      }),
      emits: {
        Went: ({ to }) => ({ _tag: 'Went', to }),
        UpdateAsked: (_, app) => ({ _tag: 'UpdateAsked', app }),
        Removed: (_, app) => ({ _tag: 'AppRemoved', app }),
        Refused: ({ why }) => ({ _tag: 'Refused', why }),
      },
    }),
    agents: Actor.child(Agents, {
      props: ({ props }) => ({
        account: props.account,
        connections: props.connections,
        computer: props.computer,
        agent: agentShown({ props }),
      }),
      emits: { Went: ({ to }) => ({ _tag: 'Went', to }) },
    }),
    addApp: Actor.child(AddApp, {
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

export const ComputerView = View.make(Computer, (self) => {
  const hasAgentWaiting = useChild(self.children.agents, needsYou);
  return (
    <Body
      {...self}
      hasAgentWaiting={hasAgentWaiting === true}
      agents={<AgentsView instance={self.children.agents} />}
      appSettings={self.children.appSettings.map((one) => (
        <AppSettingsView key={one.key} instance={one} />
      ))}
      addApp={self.children.addApp.map((one) => (
        <AddAppView key={one.key} instance={one} />
      ))}
    />
  );
});

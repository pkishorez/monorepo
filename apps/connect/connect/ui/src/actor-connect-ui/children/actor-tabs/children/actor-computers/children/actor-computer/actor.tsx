import { Actor } from '@kestack/kabuki';
import { View, useChild } from '@kestack/kabuki/react';
import {
  DeleteData,
  KnownApps,
  KnownComputers,
} from '../../../../../../../replica/index.ts';
import { Agents, AgentsView, needsYou } from './children/actor-agents/index.ts';
import {
  AppSettings,
  AppSettingsView,
} from './children/actor-app-settings/index.ts';
import { LocalApps, LocalAppsView } from './children/actor-local-apps/index.ts';
import { ComputerShape } from './shape.ts';
import {
  agentShown,
  appShown,
  areModelsShown,
  isComputerShown,
} from './shared/index.ts';
import { Body } from './view/index.ts';

export const Computer = ComputerShape.build({
  init: () => ({}),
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
    LocalAppAdded: ({ folder, app }) => ({
      emit: { _tag: 'LocalAppAdded', folder, app },
    }),
    AppRemoved: ({ app }) => ({ emit: { _tag: 'AppRemoved', app } }),
    Refused: ({ why }) => ({ emit: { _tag: 'Refused', why } }),
    DeleteDataAsked: ({ app }) => ({ emit: { _tag: 'DataUnwanted', app } }),
    StopAsked: () => ({ emit: { _tag: 'Changed', to: 'Stopped' } }),
    StartAsked: () => ({ emit: { _tag: 'Changed', to: 'Running' } }),
    RemoveAsked: () => ({ emit: { _tag: 'Changed', to: 'Removed' } }),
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
        isModelsShown: areModelsShown({ props }),
      }),
      emits: { Went: ({ to }) => ({ _tag: 'Went', to }) },
    }),
    localApps: Actor.child(LocalApps, {
      props: ({ props }) => ({
        connections: props.connections,
        computer: props.computer,
        isShown:
          isComputerShown({ props }) ||
          (props.isAlone && props.at._tag === 'Computers'),
      }),
      emits: {
        Went: ({ to }) => ({ _tag: 'Went', to }),
        Added: ({ folder, app }) => ({ _tag: 'LocalAppAdded', folder, app }),
        Removed: ({ app }) => ({ _tag: 'AppRemoved', app }),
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
      localApps={<LocalAppsView instance={self.children.localApps} />}
    />
  );
});

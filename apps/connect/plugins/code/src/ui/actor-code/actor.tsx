import { Layer } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { PluginUi } from '@kestack/connect-plugin/ui';
import { Replicas } from '@kestack/std-toolkit/replica';
import { CodePlugin } from '@kestack/connect-plugin-code/api';
import { Tails } from './capabilities/tails/contract/index.ts';
import { tailsLayer } from './capabilities/tails/real/index.ts';
import {
  ProjectPicker,
  ProjectPickerView,
} from './children/actor-project-picker/index.ts';
import { Sessions, SessionsView } from './children/actor-sessions/index.ts';
import {
  CodeDevice,
  CodeReplica,
  CodeShape,
  init,
  isPicking,
  hasInstances,
  pickerPropsOf,
  sessionsPropsOf,
  updates,
  workers,
} from './logic/index.ts';
import { ProjectPageLive, ProjectPageView } from './project/page.tsx';
import { SessionPageLive, SessionPageView } from './session/page.tsx';
import { SettingsPageLive, SettingsPageView } from './settings/page.tsx';
import { Body, NestedBody } from './view/index.ts';

export const Code = CodeShape.build({
  init,
  on: updates,
  workers,
  data: { instances: PluginUi.readInstances(CodePlugin) },
  provides: {
    capabilities: [CodeReplica, CodeDevice, Tails],
    layer: () =>
      Layer.mergeAll(Replicas.layer([CodeReplica, CodeDevice]), tailsLayer),
  },
  pages: {
    Session: SessionPageLive,
    Project: ProjectPageLive,
    Settings: SettingsPageLive,
  },
  children: {
    sessions: Actor.child(Sessions, {
      while: hasInstances,
      props: sessionsPropsOf,
    }),
    picker: Actor.child(ProjectPicker, {
      while: isPicking,
      props: pickerPropsOf,
      emits: {
        Picked: ({ key, project }) => ({
          _tag: 'ProjectPicked',
          key,
          project,
        }),
        Abandoned: () => ({ _tag: 'PickerClosed' }),
      },
    }),
  },
});

export const CodeView = View.make(Code, (self) => (
  <Body
    {...self}
    session={
      self.children.Session ? (
        <SessionPageView instance={self.children.Session} />
      ) : null
    }
    project={
      self.children.Project ? (
        <ProjectPageView instance={self.children.Project} />
      ) : null
    }
    settings={
      self.children.Settings ? (
        <SettingsPageView instance={self.children.Settings} />
      ) : null
    }
    picker={
      self.children.picker ? (
        <ProjectPickerView instance={self.children.picker} />
      ) : null
    }
  />
));

export const CodeNestedView = View.make(Code, (self) => (
  <NestedBody
    {...self}
    sessions={
      self.children.sessions ? (
        <SessionsView instance={self.children.sessions} />
      ) : null
    }
  />
));

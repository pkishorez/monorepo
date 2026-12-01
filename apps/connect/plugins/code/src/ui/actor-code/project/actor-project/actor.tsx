import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { PluginUi } from '@kestack/connect/plugin/ui';
import { CodePlugin } from '@kestack/connect-plugin-code/api';
import {
  Harnesses,
  HarnessesView,
} from '../../children/shared/actor-harnesses/index.ts';
import {
  ChosenRows,
  harnessesPropsOf,
  init,
  InstanceSessions,
  noneEnabled,
  ProjectRow,
  ProjectShape,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Project = ProjectShape.build({
  init,
  on: updates,
  workers,
  data: {
    project: ProjectRow.follow(({ model }) => ({
      key: model.key,
      project: model.project,
    })),
    sessions: InstanceSessions.follow(({ model }) => ({ key: model.key })),
    chosen: ChosenRows.follow(() => ({})),
    instances: PluginUi.readInstances(CodePlugin),
  },
  children: {
    harnesses: Actor.child(Harnesses, {
      while: noneEnabled,
      input: ({ model }) => ({ key: model.key }),
      props: harnessesPropsOf,
    }),
  },
});

export const ProjectView = View.make(Project, (self) => (
  <Body
    {...self}
    harnesses={
      self.children.harnesses ? (
        <HarnessesView instance={self.children.harnesses} />
      ) : null
    }
  />
));

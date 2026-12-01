import { Actor } from '@kestack/kabuki';
import { useChild, View } from '@kestack/kabuki/react';
import { PluginUi } from '@kestack/connect/plugin/ui';
import { CodePlugin } from '@kestack/connect-plugin-code/api';
import {
  anyEnabledOf,
  Harnesses,
  HarnessesView,
} from '../../children/shared/actor-harnesses/index.ts';
import {
  harnessesPropsOf,
  ProjectRow,
  ProjectShape,
} from './logic/shared/index.ts';
import { Body } from './view/index.ts';

export const Project = ProjectShape.build({
  init: ({ key, project }) => ({ model: { key, project } }),
  data: {
    project: ProjectRow.follow(({ model }) => ({
      key: model.key,
      project: model.project,
    })),
    instances: PluginUi.readInstances(CodePlugin),
  },
  children: {
    harnesses: Actor.child(Harnesses, {
      input: ({ model }) => ({ key: model.key }),
      props: harnessesPropsOf,
    }),
  },
});

export const ProjectView = View.make(Project, (self) => (
  <Body
    {...self}
    enabled={useChild(self.children.harnesses, anyEnabledOf) ?? null}
    harnesses={<HarnessesView instance={self.children.harnesses} />}
  />
));

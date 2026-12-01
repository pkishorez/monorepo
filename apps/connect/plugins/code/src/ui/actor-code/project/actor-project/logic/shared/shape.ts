import { Schema } from 'effect';
import { eq } from '@tanstack/db';
import { Actor } from '@kestack/kabuki';
import { PluginLinks, PluginUi } from '@kestack/connect/plugin/ui';
import { Replica } from '@kestack/std-toolkit/replica';
import { CodeReplica } from '../../../../logic/shared/index.ts';

const OneProject = Schema.Struct({
  key: Schema.String,
  project: Schema.String,
});

export const ProjectRow = Replica.read('ProjectRow', {
  uses: [CodeReplica],
  args: OneProject,
  query:
    ({ key, project }) =>
    (q) =>
      q
        .from({ project: CodeReplica.at(key).projects })
        .where((row) => eq(row.project.id, project)),
});

export const ProjectShape = Actor.define('Project', {
  description:
    'One Project on one code Instance, where a new Session starts. While its Computer has no harness enabled, its harness cards show first.',
  requires: [PluginLinks, CodeReplica],
  input: OneProject,
  model: { key: Schema.String, project: Schema.String },
  data: { project: ProjectRow.result, instances: PluginUi.instances },
});

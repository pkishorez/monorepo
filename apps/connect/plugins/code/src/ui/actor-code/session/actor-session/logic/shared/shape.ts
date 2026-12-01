import { Schema } from 'effect';
import { eq } from '@tanstack/db';
import { Actor } from '@kestack/kabuki';
import { PluginLinks, PluginUi } from '@kestack/connect/plugin/ui';
import { Replica } from '@kestack/std-toolkit/replica';
import { CodeReplica } from '../../../../logic/shared/index.ts';

const OneSession = Schema.Struct({
  key: Schema.String,
  session: Schema.String,
});

export const SessionRow = Replica.read('SessionRow', {
  uses: [CodeReplica],
  args: OneSession,
  query:
    ({ key, session }) =>
    (q) =>
      q
        .from({ session: CodeReplica.at(key).sessions })
        .where((row) => eq(row.session.id, session)),
});

export const SessionShape = Actor.define('Session', {
  description: 'One Session on one code Instance.',
  requires: [PluginLinks, CodeReplica],
  input: OneSession,
  model: { key: Schema.String, session: Schema.String },
  data: { session: SessionRow.result, instances: PluginUi.instances },
});

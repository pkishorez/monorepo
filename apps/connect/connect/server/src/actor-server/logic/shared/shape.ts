import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { Launcher } from '../../../services/launcher/contract/index.ts';

const Part = Schema.Struct({ name: Schema.String, version: Schema.String });

export const ServerShape = Actor.define('Server', {
  description: 'Connect on this Computer, and the parts it has reached',
  requires: [Cloud, Launcher],
  model: { cloud: Schema.NullOr(Part), launcher: Schema.NullOr(Part) },
  message: { CloudReached: { part: Part }, LauncherReached: { part: Part } },
});

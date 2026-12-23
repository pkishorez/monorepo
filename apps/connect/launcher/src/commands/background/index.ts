import { Effect } from 'effect';
import { Command, Flag } from 'effect/cli';
import { runLauncherOnNode } from '../shared/run-launcher/index.ts';
import {
  computerName,
  folder,
  servicesFor,
} from '../shared/which-launcher/index.ts';

export const background = Command.make(
  'background',
  {
    name: Flag.String('name'),
    cloud: Flag.String('cloud'),
    auth: Flag.String('auth'),
    folder,
  },
  ({ folder, ...environment }) =>
    runLauncherOnNode({ environment, name: computerName(folder) }).pipe(
      Effect.provide(servicesFor(environment, folder)),
    ),
).pipe(Command.unlisted);

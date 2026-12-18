import { Actor } from '@kestack/kabuki';

import { FakeApp } from './children/actor-fake-app/index.js';
import {
  FakeAppsShape,
  init,
  operations,
  updates,
  workers,
} from './logic/index.js';

export const FakeApps = FakeAppsShape.build({
  init,
  operations,
  on: updates,
  workers,
  children: {
    apps: Actor.child(FakeApp, {
      each: ({ model }) => model.running,
      key: ({ build }) => build,
      input: ({ row }) => row,
    }),
  },
});

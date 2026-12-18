import { Actor } from '@kestack/kabuki';

import { FakeApp } from './children/actor-fake-app/index.js';
import { FakeAppsShape, init, operations, updates } from './logic/index.js';

export const FakeApps = FakeAppsShape.build({
  init,
  operations,
  on: updates,
  children: {
    apps: Actor.child(FakeApp, {
      each: ({ model }) => model.running,
      key: ({ app }) => app.id,
      input: ({ row }) => row,
    }),
  },
});

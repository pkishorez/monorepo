import { Router } from '@kestack/kabuki/routing';
import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { forget, retry } from './commands.ts';
import { type Device, routeOf } from './shared/index.ts';

export const init: InitOf<typeof Device> = () => ({
  model: { who: null, signedIn: [], heard: false, opened: 0 },
});

export const updates: UpdatesOf<typeof Device> = {
  AccountChanged: ({ who, signedIn }, { model }) => {
    if (signedIn === null) return { model: { who, heard: true } };
    const gone = model.signedIn.filter((id) => !signedIn.includes(id));
    return {
      model: { who, signedIn, heard: true },
      ...(gone.length > 0 ? { command: forget({ accounts: gone }) } : {}),
    };
  },
  Cleared: (_, { model }) => ({ model: { opened: model.opened + 1 } }),
  Retried: () => ({ command: retry({}) }),
  Picked: ({ place }) => ({ command: Router.push(routeOf(place)) }),
};

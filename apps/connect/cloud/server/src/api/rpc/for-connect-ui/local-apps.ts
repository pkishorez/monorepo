import { Effect } from 'effect';
import { LocalAppsCalls } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import { Computers } from '../../../services/computers/contract/index.ts';
import { userId } from '../shared/index.ts';
import { onRelease, refused } from './shared.ts';

const LONGEST_ID = 40;
const LETTERS_FOR_ITS_FOLDER = 4;

const localId = (where: {
  readonly computerId: string;
  readonly folder: string;
  readonly appId: string;
}) =>
  Effect.promise(() =>
    crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(`${where.computerId}\n${where.folder}`),
    ),
  ).pipe(
    Effect.map((hash) => {
      const own = [...new Uint8Array(hash)]
        .slice(0, LETTERS_FOR_ITS_FOLDER)
        .map((byte) => (byte % 36).toString(36))
        .join('');
      return `${where.appId.slice(0, LONGEST_ID)}-local-${own}`;
    }),
  );

export const localAppsHandlers = LocalAppsCalls.toLayer({
  'LocalApps.Add': ({ computerId, folder, app }) =>
    Effect.gen(function* () {
      const user = yield* userId;
      yield* onRelease(user);
      const appId = yield* localId({ computerId, folder, appId: app.id });
      yield* (yield* Computers)
        .addApp({
          userId: user,
          computerId,
          app: appId,
          local: { ...app, folder },
        })
        .pipe(Effect.mapError(refused));
      return { appId };
    }),
});

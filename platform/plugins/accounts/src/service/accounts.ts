import { Effect, Layer, Option } from 'effect';
import {
  Accounts as SignedIn,
  type AccountsLayer,
  AuthWorkerRejected,
} from '@kestack/auth-toolkit/client';
import {
  browser,
  browserAccountsMigrations,
  browserAccountsTable,
} from '@kestack/auth-toolkit/client/browser';
import {
  device,
  deviceAccountsMigrations,
  deviceAccountsTable,
} from '@kestack/auth-toolkit/client/device';
import { IDB } from '@kestack/std-toolkit/idb';
import { Memory } from '@kestack/std-toolkit/memory';
import { nativePlugin, platform } from '@kestack/web-platform/plugins';
import { type AccountsPlugin, PLUGIN_NAME } from '../contract/index.ts';
import { sheetOver } from './sheet.ts';

export interface AccountsOptions {
  readonly url: string;
}

const database = IDB.database({ name: 'kestack-accounts' });

const remembered = { database, tableName: 'auth-browser-accounts' };

const signedIn = { database, tableName: 'auth-device-accounts' };

const rememberedHere = Layer.unwrap(
  IDB.setup(browserAccountsMigrations, {
    ...remembered,
    mode: 'disposable',
  }).pipe(
    Effect.as(IDB.layer(browserAccountsTable, remembered)),
    Effect.catch((error) =>
      Effect.as(
        Effect.logWarning(
          'plugin-accounts: the Accounts last signed in are kept only until this page closes',
          error,
        ),
        Memory.layer(browserAccountsTable),
      ),
    ),
  ),
);

const signedInHere = Layer.unwrap(
  IDB.setup(deviceAccountsMigrations, { ...signedIn, mode: 'persistent' }).pipe(
    Effect.orDie,
    Effect.as(IDB.layer(deviceAccountsTable, signedIn)),
  ),
);

const onWeb = ({ url }: AccountsOptions): AccountsLayer =>
  browser({ url, cache: rememberedHere });

const inApp = (
  plugin: AccountsPlugin,
  { url }: AccountsOptions,
): AccountsLayer =>
  Layer.unwrap(
    Effect.map(
      Effect.promise(() => plugin.app()),
      (app) =>
        device({
          url,
          app: app.name,
          version: app.version,
          storage: signedInHere,
          sheet: sheetOver(plugin, app.scheme),
        }),
    ),
  );

const lacking = ({ url }: AccountsOptions): AccountsLayer =>
  Layer.effect(
    SignedIn,
    Effect.gen(function* () {
      const accounts = yield* SignedIn;
      return SignedIn.of({
        ...accounts,
        signIn: () =>
          Effect.fail(
            new AuthWorkerRejected({
              url,
              status: 0,
              reason:
                'This app was built without signing in. Update the app to sign in.',
            }),
          ),
      });
    }),
  ).pipe(
    Layer.provideMerge(device({ url, app: 'app', storage: signedInHere })),
  );

export class Accounts extends SignedIn {
  static readonly layer = (options: AccountsOptions): AccountsLayer =>
    Layer.suspend(() => {
      const { _tag } = platform();
      if (_tag === 'Browser' || _tag === 'Pwa') return onWeb(options);
      return Option.match(nativePlugin<AccountsPlugin>(PLUGIN_NAME), {
        onNone: () => lacking(options),
        onSome: (plugin) => inApp(plugin, options),
      });
    });
}

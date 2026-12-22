import { homedir, userInfo } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { Layer } from 'effect';
import {
  backgroundLayer,
  linux,
  mac,
} from './services/background/real/index.ts';
import type { Keeper } from './services/background/real/index.ts';
import { databaseLayer } from './services/database/real/index.ts';
import { downloadsLayer } from './services/downloads/real/index.ts';
import { folderLayer, folderPathOf } from './services/folder/real/index.ts';
import { processesLayer } from './services/processes/real/index.ts';
import { singleInstanceLayer } from './services/single-instance/real/index.ts';

const keeperHere = (home: string): Keeper => {
  if (process.platform === 'darwin')
    return mac({ home, uid: process.getuid?.() ?? 0 });
  if (process.platform === 'linux') {
    const config = process.env['XDG_CONFIG_HOME'];
    return linux({
      user: userInfo().username,
      config:
        config !== undefined && isAbsolute(config)
          ? config
          : join(home, '.config'),
    });
  }
  throw new Error(
    `[@kestack/cli-platform] It runs on macOS and Linux, not yet on ${process.platform}`,
  );
};

const passedOn = () =>
  Object.fromEntries(
    ['PATH', 'KESTACK_HOME', 'XDG_DATA_HOME'].flatMap((name) => {
      const value = process.env[name];
      return value === undefined ? [] : [[name, value]];
    }),
  );

export interface CliPlatformOptions {
  readonly app: string;
  readonly environment?: string;
}

const layer = ({ app, environment = 'production' }: CliPlatformOptions) => {
  const home = homedir();
  const folder = folderLayer(
    folderPathOf({
      app,
      environment,
      home,
      kestackHome: process.env['KESTACK_HOME'],
      dataHome: process.env['XDG_DATA_HOME'],
    }),
  );
  const background = backgroundLayer({
    label: `kestack-${app}-${environment}`,
    computer: `${process.platform}-${process.arch}`,
    keeper: keeperHere(home),
    env: passedOn(),
  });
  return Layer.mergeAll(
    background,
    databaseLayer,
    processesLayer,
    singleInstanceLayer,
  ).pipe(Layer.provideMerge(downloadsLayer), Layer.provideMerge(folder));
};

export const CliPlatform = { layer };

export { processesLayer };

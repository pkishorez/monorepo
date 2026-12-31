import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { Effect } from 'effect';
import { readPackage } from '../../shared/index.ts';
import { NotMade } from '../contract/index.ts';
import type { AppAbout } from '../contract/index.ts';
import type { Sdk } from './find-sdk.ts';

const SDK = '@kestack/connect-sdk';

const linkTo = (target: string, link: string) => {
  mkdirSync(dirname(link), { recursive: true });
  symlinkSync(target, link);
};

const writeApp = (folder: string, app: AppAbout, sdk: Sdk) => {
  cpSync(join(sdk.folder, 'starter'), folder, { recursive: true });
  const file = join(folder, 'package.json');
  writeFileSync(
    file,
    `${JSON.stringify(
      {
        ...JSON.parse(readFileSync(file, 'utf8')),
        name: app.id,
        connect: app,
        dependencies: { [SDK]: `link:${sdk.folder}` },
      },
      null,
      2,
    )}\n`,
  );
  const modules = join(folder, 'node_modules');
  linkTo(sdk.folder, join(modules, SDK));
  for (const name of sdk.uses)
    linkTo(join(sdk.folder, 'node_modules', name), join(modules, name));
};

const isThis = (folder: string, id: string) => {
  const read = readPackage(folder);
  return read._tag === 'App' && read.app.id === id;
};

export const createApp = (
  sources: string,
  { id, name, icon, description }: AppAbout,
  sdk: Sdk,
) => {
  const folder = join(sources, id);
  if (existsSync(folder))
    return isThis(folder, id)
      ? Effect.succeed(folder)
      : Effect.fail(
          new NotMade({ message: `There is already something in ${folder}` }),
        );
  const making = join(sources, `.${id}.part`);
  return Effect.try({
    try: () => {
      rmSync(making, { recursive: true, force: true });
      writeApp(making, { id, name, icon, description }, sdk);
      renameSync(making, folder);
      return folder;
    },
    catch: (cause) =>
      new NotMade({
        message: cause instanceof Error ? cause.message : String(cause),
      }),
  });
};

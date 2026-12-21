import { Effect } from 'effect';
import {
  checkNeeds,
  needsMessage,
} from '@kestack/connect-contracts/compatibility';
import type { WantedApp } from '@kestack/connect-contracts/cloud/for-connect-server';
import type { Choice } from '@kestack/connect-contracts/cloud/for-connect-ui';
import { connectTable } from '../../db/index.ts';
import type { Chosen } from '../../db/index.ts';
import { Catalog } from '../catalog/index.ts';
import { Releases } from '../releases/index.ts';
import { ComputerStopped, ComputerUnknown, NotChoosable } from './errors.ts';
import { readChosen, stoppedFor, writeChosen } from './users.ts';

type ChosenApp = Chosen['apps'][number];

const { computers } = connectTable.entities;

const firstRepeated = (values: ReadonlyArray<string>) =>
  values.find((value, at) => values.indexOf(value) !== at);

export const isWantedOn = (app: ChosenApp, computerId: string): boolean =>
  app.computers.find((computer) => computer.computerId === computerId)
    ?.enabled ?? app.onNewComputers;

const refuse = (why: string) => Effect.fail(new NotChoosable({ why }));

export const readCatalog = Effect.gen(function* () {
  const connect = (yield* (yield* Releases).everyConnect).map(
    ({ version, provides }) => ({ version, provides }),
  );
  return { connect, apps: yield* (yield* Catalog).apps };
});

export const choose = (userId: string, chosen: Choice) =>
  Effect.gen(function* () {
    const release = yield* (yield* Releases).connect(chosen.connect);
    if (release === null)
      return yield* refuse(`Connect ${chosen.connect} is not there to choose`);
    const repeatedApp = firstRepeated(chosen.apps.map(({ id }) => id));
    if (repeatedApp !== undefined)
      return yield* refuse(`${repeatedApp} is chosen more than once`);
    for (const app of chosen.apps) {
      const repeatedComputer = firstRepeated(
        app.computers.map(({ computerId }) => computerId),
      );
      if (repeatedComputer !== undefined)
        return yield* refuse(
          `${app.id} names the Computer ${repeatedComputer} more than once`,
        );
      const manifest = yield* (yield* Catalog).app(app.id, app.version);
      if (manifest === null)
        return yield* refuse(`${app.id} ${app.version} is not there to choose`);
      const misfit = checkNeeds(manifest.needs, release.provides).find(
        ({ compatibility }) => compatibility !== 'compatible',
      );
      if (misfit !== undefined)
        return yield* refuse(
          needsMessage(
            `${manifest.name} ${manifest.version}`,
            `Connect ${release.version}`,
            misfit,
          ),
        );
    }
    yield* writeChosen(userId, chosen);
  });

export const listWantedApps = (
  userId: string,
  signInId: string,
  computerId: string,
) =>
  Effect.gen(function* () {
    const computer = yield* Effect.orDie(computers.get({ userId, computerId }));
    if (computer === null) return yield* new ComputerUnknown();
    if (stoppedFor(computer.value, signInId))
      return yield* new ComputerStopped();
    const catalog = yield* Catalog;
    const chosen = yield* readChosen(userId);
    const wanted: Array<WantedApp> = [];
    for (const { id, version } of chosen.apps.filter((app) =>
      isWantedOn(app, computerId),
    )) {
      const manifest = yield* catalog.app(id, version);
      const sha256 = manifest?.sha256['server.mjs'];
      if (manifest === null || sha256 === undefined) {
        yield* Effect.logWarning(`${id} ${version} is chosen but not there`);
        continue;
      }
      wanted.push({
        id,
        version,
        manifest,
        server: { url: catalog.url(id, version, 'server.mjs'), sha256 },
      });
    }
    return wanted;
  });

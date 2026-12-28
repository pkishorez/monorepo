import { Data, Effect, Option, Schedule, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { Downloads } from '@kestack/plugin-downloads';
import {
  AccountGroup,
  AppGroup,
  AppRowsGroup,
  ComputerGroup,
  askedFile,
  WantedFiles,
} from '../../../replica/index.ts';
import type { Computer } from '../../../replica/index.ts';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import {
  downloadName,
  filesWanted,
  isFileDownload,
} from '../../shared/index.ts';
import type { FilesShape } from './shape.ts';
import { everythingOn, fetches, forgets } from './shared/index.ts';

type Self = SelfOf<typeof FilesShape>;

const BEFORE_ANOTHER_TRY = '5 seconds';

export const watchDownloads = (self: Self) =>
  Effect.gen(function* () {
    const { list } = yield* Downloads;
    const account = (yield* self.get).props.account.id;
    yield* Stream.runForEach(list, (all) =>
      self.send({
        _tag: 'Listed',
        downloads: all.filter((one) => isFileDownload(account, one)),
      }),
    );
  }).pipe(
    Effect.catchCause((cause) =>
      Effect.andThen(
        Effect.logWarning(cause),
        Effect.sleep(BEFORE_ANOTHER_TRY),
      ),
    ),
    Effect.forever,
  );

export const fetchFile = (self: Self, key: string) =>
  Effect.gen(function* () {
    const now = yield* self.get;
    const found = fetches(now).find((one) => one.key === key);
    if (found === undefined) return;
    const { name, url, file } = found;
    const asked = yield* askedFile(now.props.account.id, file.id);
    if (asked === undefined || asked.forgotten === true) return;
    const why = yield* Effect.flatMap(Downloads, ({ start }) =>
      start({ id: name, url, title: file.title }),
    ).pipe(
      Effect.match({
        onSuccess: () => null,
        onFailure: ({ why }) => why,
      }),
      Effect.catchDefect((defect) => Effect.succeed(String(defect))),
    );
    yield* self.send({ _tag: 'Asked', file: file.id, url, why });
  });

export const removeFile = (self: Self, key: string) =>
  Effect.gen(function* () {
    const now = yield* self.get;
    const found = forgets(now).find((one) => one.key === key);
    if (found === undefined) return;
    const account = now.props.account.id;
    const { id } = found.file;
    yield* (yield* Downloads).remove(downloadName(account, id));
    const asked = yield* askedFile(account, id);
    if (asked?.forgotten === true)
      yield* WantedFiles.effect.remove({ account }, [id]);
  }).pipe(
    Effect.retry(Schedule.spaced(BEFORE_ANOTHER_TRY)),
    Effect.ignoreCause({ log: true }),
  );

class NotSettled extends Data.TaggedError('NotSettled')<{}> {}

const SETTLES = Schedule.min([
  Schedule.exponential('250 millis'),
  Schedule.spaced('10 minutes'),
]);

const forgetFiles = (self: Self, computers: ReadonlyArray<Computer>) =>
  Effect.gen(function* () {
    const now = yield* self.get;
    const isThere = ({
      app,
      computerId,
    }: ReturnType<typeof filesWanted>[number]) =>
      computers.some((one) => one.computerId === computerId) &&
      computers.some(({ apps }) => apps.some(({ id }) => id === app));
    yield* WantedFiles.effect.upsert(
      { account: now.props.account.id },
      filesWanted(now)
        .filter((file) => !isThere(file))
        .map((file) => ({ ...file, forgotten: true })),
    );
  });

const forgetApps = (account: string, computers: ReadonlyArray<Computer>) =>
  Effect.gen(function* () {
    const apps = [
      ...new Set(computers.flatMap(({ apps }) => apps.map(({ id }) => id))),
    ];
    yield* AppGroup.effect.keep({ account }, apps);
    yield* Effect.forEach(
      apps,
      (app) =>
        AppRowsGroup.effect.keep(
          { account, app },
          computers.map(({ computerId }) => computerId),
        ),
      { discard: true },
    );
    yield* ComputerGroup.effect.keep(
      { account },
      computers.map(({ computerId }) => computerId),
    );
    const { list, remove } = yield* Downloads;
    const everyApp = `${AccountGroup.path({ account })}/app/`;
    const kept = apps.map((app) => `${AppGroup.path({ account, app })}/`);
    yield* Effect.forEach(
      Option.getOrElse(yield* Stream.runHead(list), () => []).filter(
        ({ id }) =>
          id.startsWith(everyApp) &&
          !kept.some((folder) => id.startsWith(folder)),
      ),
      ({ id }) => remove(id),
      { discard: true },
    );
  });

export const tidy = (self: Self, there: string) =>
  Effect.gen(function* () {
    const computers = yield* (yield* Cloud).computers.get;
    if (everythingOn(computers) !== there) return yield* new NotSettled();
    yield* forgetFiles(self, computers);
    yield* forgetApps((yield* self.get).props.account.id, computers);
  }).pipe(Effect.retry(SETTLES), Effect.ignoreCause({ log: true }));

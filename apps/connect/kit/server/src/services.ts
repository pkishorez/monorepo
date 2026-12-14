import { Context, Data, Effect, Redacted, type Stream } from 'effect';
import {
  type KeyName,
  keyEnv,
  type ModelChoice,
} from '@kestack/connect-plugin-contract/shared';
import type { Caller as CallerOf } from '@kestack/connect-plugin-contract/shared';
import type { StatusKind } from '@kestack/connect-plugin-contract/shared';
import type { StdTableService } from '@kestack/std-toolkit/db';
import type { PluginTable } from '@kestack/connect-plugin-contract';

export class PluginCannotRun extends Data.TaggedError('PluginCannotRun')<{
  readonly why: string;
}> {}

export class FileFailed extends Data.TaggedError('FileFailed')<{
  readonly path: string;
  readonly why: string;
}> {}

export interface TablesService {
  readonly open: <Name extends string>(
    table: PluginTable & { readonly meta: { readonly logicalName: Name } },
  ) => Effect.Effect<Context.Context<StdTableService<Name>>, PluginCannotRun>;
}

export class Tables extends Context.Service<Tables, TablesService>()(
  '@kestack/connect-plugin/Tables',
) {}

export interface FilesService {
  readonly write: <E = never>(
    path: string,
    data: Uint8Array | Stream.Stream<Uint8Array, E>,
  ) => Effect.Effect<void, FileFailed | E>;
  readonly read: (path: string) => Stream.Stream<Uint8Array, FileFailed>;
  readonly remove: (path: string) => Effect.Effect<void, FileFailed>;
  readonly list: (
    folder?: string,
  ) => Effect.Effect<ReadonlyArray<string>, FileFailed>;
  readonly url: (path: string) => string;
  readonly onDisk?: (path: string) => Effect.Effect<string, FileFailed>;
}

export class Files extends Context.Service<Files, FilesService>()(
  '@kestack/connect-plugin/Files',
) {}

export interface StatusService {
  readonly line: (text: string, kind?: StatusKind) => Effect.Effect<void>;
}

export class Status extends Context.Service<Status, StatusService>()(
  '@kestack/connect-plugin/Status',
) {}

export class AppsAway extends Data.TaggedError('AppsAway')<{
  readonly why: string;
}> {}

export interface AppsAt {
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
}

export interface AppsService {
  readonly mcp: Effect.Effect<AppsAt, AppsAway>;
}

export class Apps extends Context.Service<Apps, AppsService>()(
  '@kestack/connect-plugin/Apps',
) {}

export interface ModelsService {
  readonly list: Effect.Effect<ReadonlyArray<ModelChoice>>;
}

export class Models extends Context.Service<Models, ModelsService>()(
  '@kestack/connect-plugin/Models',
) {}

export class KeyMissing extends Data.TaggedError('KeyMissing')<{
  readonly name: string;
}> {}

const key = (
  name: KeyName,
): Effect.Effect<Redacted.Redacted<string>, KeyMissing> =>
  Effect.suspend(() => {
    const value = process.env[keyEnv(name)];
    return value === undefined || value === ''
      ? Effect.fail(new KeyMissing({ name }))
      : Effect.succeed(Redacted.make(value));
  });

export class Caller extends Context.Service<Caller, CallerOf>()(
  '@kestack/connect-plugin/Caller',
) {}

const table = <Name extends string>(
  source: PluginTable & { readonly meta: { readonly logicalName: Name } },
): Effect.Effect<
  Context.Context<StdTableService<Name>>,
  PluginCannotRun,
  Tables
> => Effect.flatMap(Tables, (tables) => tables.open(source));

const status = (
  text: string,
  kind: StatusKind = 'success',
): Effect.Effect<void, never, Status> =>
  Effect.flatMap(Status, (status) => status.line(text, kind));

export const Kit = {
  table,
  files: Effect.map(Files, (files) => files),
  status,
  apps: Effect.map(Apps, (apps) => apps),
  caller: Effect.map(Caller, (caller) => caller),
  key,
  models: Effect.flatMap(Models, (models) => models.list),
} as const;

const parts = (path: string) =>
  path.split('/').filter((part) => part !== '' && part !== '.');

export const cleanPath = (path: string): Effect.Effect<string, FileFailed> => {
  const kept = parts(path);
  return kept.length === 0 || kept.includes('..') || path.includes('\0')
    ? Effect.fail(
        new FileFailed({ path, why: 'it is not a path inside files/' }),
      )
    : Effect.succeed(kept.join('/'));
};

export const filesUrl = (computer: string, path: string) =>
  `/c/${encodeURIComponent(computer)}/files/${parts(path)
    .map(encodeURIComponent)
    .join('/')}`;

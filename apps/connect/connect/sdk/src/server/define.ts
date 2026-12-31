import { Context } from 'effect';
import type { Effect, FileSystem, Layer, Path } from 'effect';
import type { HttpPlatform, HttpServer } from 'effect/http';
import type { Broadcaster } from '@kestack/std-toolkit/core';
import type { Migrations } from '@kestack/std-toolkit/migrations';
import type { StdTableService } from '@kestack/std-toolkit/table';
import type { AppContract, AppParts } from '../app-contract/index.ts';
import type { AppHandlers } from './handlers.ts';
import type { CardPage } from './tools.ts';

export class AppData extends Context.Service<
  AppData,
  { readonly folder: string }
>()('ConnectSdk/server/AppData') {}

/** What an App's handlers may use, and what finds the files its UI asks for. */
export type AppServerServices<Name extends string = string> =
  | AppData
  | StdTableService<Name>
  | Broadcaster
  | FileSystem.FileSystem
  | Path.Path;

export interface AppServerDefinition<
  Parts extends AppParts = AppParts,
  Name extends string = string,
> {
  readonly contract: AppContract<Parts>;
  readonly table: Migrations<Name>['table'];
  /**
   * The steps from the table's older versions, once it has more than one.
   *
   * Each Computer moves its own database when this version of the App starts.
   */
  readonly migrations?: Migrations;
  /** What `appHandlersLayer` makes of the contract. */
  readonly handlers: Layer.Layer<
    AppHandlers<Parts>,
    never,
    AppServerServices<Name>
  >;
  /**
   * The file a UI reads at `path`, as a path inside the App's data folder, or
   * `null` for none.
   *
   * `path` is decoded, and never holds a `..`.
   */
  readonly files?: (
    path: string,
  ) => Effect.Effect<string | null, never, AppServerServices<Name>>;
}

export const defineAppServer = <Parts extends AppParts, Name extends string>(
  definition: AppServerDefinition<Parts, Name>,
): AppServerDefinition<Parts, Name> => definition;

export interface AppTableBinding<Name extends string> {
  readonly layer: Layer.Layer<StdTableService<Name>>;
  readonly setup: Effect.Effect<void, unknown>;
}

export interface AppServerGiven {
  readonly connect: { readonly url: string; readonly pass: string };
  readonly listen: (
    port: number,
  ) => Layer.Layer<HttpServer.HttpServer, unknown>;
  readonly disk: Layer.Layer<
    FileSystem.FileSystem | Path.Path | HttpPlatform.HttpPlatform
  >;
  readonly bindTable: <Name extends string>(
    table: Migrations<Name>['table'],
    dataFolder: string,
    migrations: Migrations,
  ) => AppTableBinding<Name>;
  readonly cardPage?: CardPage | undefined;
}

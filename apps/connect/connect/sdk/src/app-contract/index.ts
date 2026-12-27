import { Schema } from 'effect';
import { RpcGroup } from 'effect/rpc';
import type { Rpc } from 'effect/rpc';
import type { AppServer } from '../connect/index.ts';

export { CONNECT } from '../connect/index.ts';

export const APP_PATH = '/rpc';

export const FILES_PATH = '/files';

/** Where an App's `server` serves the file its `files` finds at `path`. */
export const fileUrl = ({ url, key }: AppServer, path: string): string =>
  `${url}${FILES_PATH}/${path.split('/').map(encodeURIComponent).join('/')}?key=${encodeURIComponent(key)}`;

export const MANIFEST_FILE = 'app.json';

export const SERVER_FILE = 'server.mjs';

export const UI_FILE = 'ui.mjs';

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {}

export const defineAppContract = <const Rpcs extends ReadonlyArray<Rpc.Any>>(
  ...rpcs: Rpcs
): RpcGroup.RpcGroup<Rpcs[number]> => RpcGroup.make(...rpcs);

export type AppContract<Rpcs extends Rpc.Any = Rpc.Any> =
  RpcGroup.RpcGroup<Rpcs>;

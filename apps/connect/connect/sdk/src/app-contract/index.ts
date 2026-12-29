import type { AppServer } from '../connect/index.ts';

export {
  CONNECT,
  MANIFEST_FILE,
  SERVER_FILE,
  TOOLS_PATH,
  UI_FILE,
} from '../connect/index.ts';
export {
  collection,
  defineAppContract,
  mutation,
  Refused,
  single,
} from './contract.ts';

export const APP_PATH = '/rpc';

export const FILES_PATH = '/files';

/** Where an App's `server` serves the file its `files` finds at `path`. */
export const fileUrl = ({ url, key }: AppServer, path: string): string =>
  `${url}${FILES_PATH}/${path.split('/').map(encodeURIComponent).join('/')}?key=${encodeURIComponent(key)}`;

export type {
  AnyAppContract,
  AppCard,
  AppContract,
  AppParts,
  Collection,
  Entity,
  Input,
  Mutation,
  Output,
  Single,
} from './contract.ts';

import { Schema } from 'effect';
import type { AppServer } from '../connect/index.ts';
import type { Entity } from './contract.ts';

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

const inWords = (name: string) =>
  name.replace(/(?<=[a-z0-9])(?=[A-Z])/g, '_').toLowerCase();

/** One row as an AI reads it: what the entity holds, and nothing of how it is kept. */
export const rowSchema = ({ fields }: Entity) => jsonSchema(fields);

export const jsonSchema = (fields: Schema.Struct.Fields) =>
  Schema.Struct(fields) as unknown as Schema.Codec<object, unknown>;

/** What an AI calls each part by. */
export const TOOL_NAMES = {
  list: (collection: string) => `list_${inWords(collection)}`,
  show: (collection: string) => `show_${inWords(collection)}`,
  read: (single: string) => `read_${inWords(single)}`,
  change: (mutation: string) => inWords(mutation),
};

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

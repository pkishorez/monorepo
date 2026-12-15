import { Layer } from 'effect';
import { kabukiEndpoints, kabukiServer } from '../app/kabuki/server/index.js';
import { lotelEndpoints, lotelServer } from '../app/lotel/server/index.js';
import {
  monoverseEndpoints,
  monoverseServer,
} from '../app/monoverse/server/index.js';
import type { ToolPlace } from './serve/index.js';

export const tools = {
  server: ({ db, url, origins }: ToolPlace) =>
    Layer.mergeAll(
      lotelServer({ db }),
      monoverseServer({ db, devtools: url }),
      kabukiServer({ origins }),
    ),
  endpoints: {
    ...lotelEndpoints,
    ...monoverseEndpoints,
    ...kabukiEndpoints,
  },
};

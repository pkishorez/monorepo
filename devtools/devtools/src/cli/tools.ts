import { kabukiEndpoints, kabukiServer } from '../app/kabuki/server/index.js';
import type { ToolPlace } from './serve/index.js';

export const tools = {
  server: ({ url, origins }: ToolPlace) =>
    kabukiServer({ origins, devtools: url }),
  endpoints: kabukiEndpoints,
};

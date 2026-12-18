import { Layer } from 'effect';
import { McpProtocol, McpServer } from 'effect/ai';

import { kabukiTools } from './kabuki/index.js';

export const MCP_PATH = '/mcp';

const INSTRUCTIONS =
  'DevTools for local development. Each tool is named for what it works on: kabuki_* for running Kabuki apps.';

export function mcpLive({
  version,
  ownOrigins,
}: {
  readonly version: string;
  readonly ownOrigins: ReadonlyArray<string>;
}) {
  const server = McpServer.layerHttp({
    name: 'devtools',
    version,
    instructions: INSTRUCTIONS,
    path: MCP_PATH,
    protocols: [
      McpProtocol.v2025_11_25,
      McpProtocol.v2025_06_18,
      McpProtocol.v2025_03_26,
    ],
    allowedOrigins: ownOrigins,
    allowSessionTermination: true,
  });

  return kabukiTools.pipe(Layer.provideMerge(server));
}

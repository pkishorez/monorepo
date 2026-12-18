import { Layer } from 'effect';
import { McpProtocol, McpServer } from 'effect/ai';

import { kabukiTools } from './kabuki-tools/index.js';

export const MCP_PATH = '/mcp';

const INSTRUCTIONS =
  'DevTools for local development. To see a Kabuki app, kabuki_start_fake_app builds and runs it in fake mode, and kabuki_take_shots saves a picture of each of its Stories. The other kabuki_* tools read and drive an app open in a browser.';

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

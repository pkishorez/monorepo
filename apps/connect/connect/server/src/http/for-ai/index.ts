import type { LiveInstance } from '@kestack/kabuki/types';
import { MCP_PATH, mcpRoute, offerTools } from '@kestack/connect-contracts/mcp';
import type { Server } from '../../actor-server/index.ts';
import { offeredHere, onceStarted } from '../shared/index.ts';

const LONGEST_START = '4 seconds';

export const toolsForAi = ({
  key,
  server,
}: {
  readonly key: string;
  readonly server: LiveInstance<typeof Server>;
}) =>
  mcpRoute(
    offerTools(onceStarted(server, LONGEST_START), offeredHere(server)),
    {
      name: 'connect',
      version: '1.0.0',
      path: MCP_PATH,
      key,
    },
  );

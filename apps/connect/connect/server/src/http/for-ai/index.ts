import { Effect, Stream } from 'effect';
import { McpSchema } from 'effect/ai';
import type { LiveInstance } from '@kestack/kabuki/types';
import { mcpRoute, offerTools } from '@kestack/connect-contracts/mcp';
import type { OfferedTool } from '@kestack/connect-contracts/mcp';
import { appsHere } from '../../actor-server/index.ts';
import type { AppsSeenHere, Server } from '../../actor-server/index.ts';
import { AppTools } from '../../services/app-tools/contract/index.ts';

export const PATH = '/mcp';

const failed = (why: string) =>
  new McpSchema.CallToolResult({
    isError: true,
    content: [{ type: 'text', text: why }],
  });

const toolsOf = ({ status }: AppsSeenHere['apps'][number]) =>
  status._tag === 'Running' || status._tag === 'Updating' ? status.tools : [];

export const toolsForAi = ({
  key,
  server,
}: {
  readonly key: string;
  readonly server: LiveInstance<typeof Server>;
}) => {
  const offered = Effect.map(AppTools, (appTools) => {
    const call =
      (id: string, tool: McpSchema.Tool): OfferedTool['call'] =>
      (args) => {
        const app = server.children.apps?.child('apps', id);
        if (app?.state._tag !== 'Running')
          return Effect.succeed(failed(`${id} is not running now`));
        const { start, port } = app.state;
        return Effect.catch(
          appTools.call({ id, start, port }, tool, args),
          ({ message }) => Effect.succeed(failed(message)),
        );
      };
    return Stream.map(appsHere(server), ({ apps }) =>
      apps.flatMap((app) =>
        toolsOf(app).map((tool) => ({
          tool: new McpSchema.Tool({ ...tool, name: `${app.id}_${tool.name}` }),
          call: call(app.id, tool),
        })),
      ),
    );
  });
  return mcpRoute(offerTools([], Stream.unwrap(offered)), {
    name: 'connect',
    version: '1.0.0',
    path: PATH,
    key,
  });
};

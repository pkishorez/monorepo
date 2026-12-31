import { Effect, Stream } from 'effect';
import { McpSchema } from 'effect/ai';
import type { LiveInstance } from '@kestack/kabuki/types';
import { failed, pageUri } from '@kestack/connect-contracts/mcp';
import type { OfferedTool } from '@kestack/connect-contracts/mcp';
import { appsHere } from '../../actor-server/index.ts';
import type { AppsSeenHere, Server } from '../../actor-server/index.ts';
import { AppTools } from '../../services/app-tools/contract/index.ts';
import { cardsFrom } from './cards.ts';

type RunningServer = LiveInstance<typeof Server>;

type AppSeenHere = AppsSeenHere['apps'][number];

const toolsOf = ({ status }: AppSeenHere) =>
  status._tag === 'Running' || status._tag === 'Updating'
    ? (status.tools ?? [])
    : [];

const runningNow = (server: RunningServer, id: string) => {
  const app = server.children.apps?.child('apps', id);
  if (app?.state._tag !== 'Running') return null;
  const { start, port } = app.state;
  return { id, start, port };
};

const callOf =
  (
    server: RunningServer,
    appTools: AppTools['Service'],
    id: string,
    tool: McpSchema.Tool,
  ): OfferedTool['call'] =>
  (args) => {
    const app = runningNow(server, id);
    return app === null
      ? Effect.succeed(failed(`${id} is not running now`))
      : appTools.call(app, tool, args).pipe(
          Effect.map((result) =>
            cardsFrom({ app: id, computerId: server.model.computerId }, result),
          ),
          Effect.catch(({ message }) => Effect.succeed(failed(message))),
        );
  };

const pageOf = (
  server: RunningServer,
  appTools: AppTools['Service'],
  id: string,
  tool: McpSchema.Tool,
) =>
  Effect.suspend(() => {
    const app = runningNow(server, id);
    return app === null
      ? Effect.succeed(null)
      : Effect.orElseSucceed(appTools.page(app, tool), () => null);
  });

export const appOf = (tool: string) => tool.slice(0, tool.indexOf('_'));

const toolsHere = (server: RunningServer) =>
  Stream.unwrap(
    Effect.map(AppTools, (appTools) =>
      Stream.map(appsHere(server), ({ apps }) => ({
        apps,
        tools: apps.flatMap((app) =>
          toolsOf(app).map((tool): OfferedTool => ({
            tool: new McpSchema.Tool({
              ...tool,
              name: `${app.id}_${tool.name}`,
            }),
            call: callOf(server, appTools, app.id, tool),
            ...(pageUri(tool) !== null && {
              page: pageOf(server, appTools, app.id, tool),
            }),
          })),
        ),
      })),
    ),
  );

const isStarting = ({ status }: AppSeenHere) =>
  status._tag === 'Downloading' ||
  status._tag === 'Starting' ||
  status._tag === 'Building' ||
  (status._tag === 'Running' && status.tools === null);

export const onceStarted = (
  server: RunningServer,
  patience: '4 seconds' | '8 seconds',
  id?: string,
) =>
  toolsHere(server).pipe(
    Stream.takeUntil(
      ({ apps }) =>
        server.model.wanted !== null &&
        !apps.some(
          (app) => (id === undefined || app.id === id) && isStarting(app),
        ),
    ),
    Stream.interruptWhen(Effect.sleep(patience)),
    Stream.runLast,
    Effect.map((last) => (last._tag === 'Some' ? last.value.tools : [])),
  );

export const offeredHere = (server: RunningServer) =>
  Stream.map(toolsHere(server), ({ tools }) => tools);

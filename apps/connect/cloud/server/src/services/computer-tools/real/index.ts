import { Effect, Layer } from 'effect';
import { FetchHttpClient } from 'effect/http';
import {
  askPage,
  askTool,
  askTools,
  failed,
  MCP_PATH,
  nameApart,
  pageUri,
} from '@kestack/connect-contracts/mcp';
import type { McpAddress } from '@kestack/connect-contracts/mcp';
import { Computers } from '../../computers/contract/index.ts';
import type { Computer } from '../../computers/contract/index.ts';
import { ComputerTools } from '../contract/index.ts';
import type { OfferedTool } from '../contract/index.ts';
import { onePerName } from './one-per-name.ts';
import type { ToolOnComputer } from './one-per-name.ts';

const TUNNEL = /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/;
const THIS_MACHINE = /^http:\/\/127\.0\.0\.1:\d+$/;

const LONGEST_LIST = '5 seconds';
const LONGEST_CALL = '1 minute';

const isComputer = (address: string) =>
  TUNNEL.test(address) || THIS_MACHINE.test(address);

const http = Layer.merge(
  FetchHttpClient.layer,
  Layer.succeed(FetchHttpClient.RequestInit)({ redirect: 'manual' }),
);

interface Reached {
  readonly name: string;
  readonly address: McpAddress;
}

const reached = (computers: ReadonlyArray<Computer>): ReadonlyArray<Reached> =>
  computers.flatMap((computer) => {
    const status = computer.connect?.status;
    if (computer.state !== 'Running' || status?._tag !== 'Online') return [];
    if (!isComputer(status.address)) return [];
    return [
      {
        name: nameApart(computers, computer),
        address: { url: `${status.address}${MCP_PATH}`, key: status.key },
      },
    ];
  });

const toolsOn = ({
  name,
  address,
}: Reached): Effect.Effect<ReadonlyArray<ToolOnComputer>> =>
  askTools(address).pipe(
    Effect.timeout(LONGEST_LIST),
    Effect.map((tools) =>
      tools.map((tool) => ({
        computer: name,
        tool,
        call: (args: Parameters<OfferedTool['call']>[0]) =>
          askTool(address, tool, args).pipe(
            Effect.timeout(LONGEST_CALL),
            Effect.catch(({ message }) =>
              Effect.succeed(failed(`${name} did not answer: ${message}`)),
            ),
            Effect.provide(http),
          ),
        ...(pageUri(tool) !== null && {
          page: askPage(address, tool).pipe(
            Effect.timeout(LONGEST_CALL),
            Effect.orElseSucceed(() => null),
            Effect.provide(http),
          ),
        }),
      })),
    ),
    Effect.catch(() =>
      Effect.as(Effect.logInfo('A computer did not list its tools'), []),
    ),
    Effect.provide(http),
  );

export const computerToolsLayer = Layer.effect(ComputerTools)(
  Effect.map(Computers, (computers) => ({
    list: (userId) =>
      Effect.gen(function* () {
        const online = reached(yield* computers.list(userId));
        const tools = yield* Effect.forEach(online, toolsOn, {
          concurrency: 'unbounded',
        });
        return onePerName(tools.flat());
      }),
  })),
);

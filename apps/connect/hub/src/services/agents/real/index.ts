import { Effect, Layer, Stream } from 'effect';
import { FetchHttpClient } from 'effect/http';
import {
  type Rpc,
  RpcClient,
  type RpcClientError,
  type RpcGroup,
} from 'effect/rpc';
import {
  AgentsApi,
  ChatsApi,
  HUB_AGENTS_PATH,
  HUB_CHATS_PATH,
  TARGET_HEADER,
} from '@kestack/connect-cloud-contract/agent';
import { isChatEvent } from '@kestack/connect-plugin-contract/shared';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { Place } from '../../place/contract/index.ts';
import { SignIns } from '../../sign-ins/contract/index.ts';
import { Agents, Away, type ComputerAt } from '../contract/index.ts';

const TOO_OLD = 'ComputerTooOld';

interface Problem {
  readonly error: string;
  readonly why: string;
}

const problemOf = async (response: Response): Promise<Problem> => {
  const read: unknown = await response.json().catch(() => null);
  const { error, why } =
    typeof read === 'object' && read !== null
      ? (read as { error?: unknown; why?: unknown })
      : {};
  return {
    error: typeof error === 'string' ? error : 'Unanswered',
    why:
      typeof why === 'string'
        ? why
        : `The Computer answered ${response.status}.`,
  };
};

const UNANSWERED = 'The Computer did not answer.';

interface Line {
  readonly fetch: typeof globalThis.fetch;
  readonly away: (error: unknown) => Away;
}

const lineOf = (): Line => {
  let problem: Problem | null = null;
  return {
    fetch: async (input, init) => {
      const response = await fetch(input, init);
      if (response.ok) return response;
      problem = await problemOf(response);
      throw new Error(problem.why);
    },
    away: (error) => {
      if (problem !== null)
        return new Away({
          why: problem.why,
          tooOld: problem.error === TOO_OLD,
        });
      const why =
        typeof error === 'object' && error !== null && 'why' in error
          ? String(error.why)
          : UNANSWERED;
      return new Away({ why, tooOld: false });
    },
  };
};

type AgentsClient = RpcClient.FromGroup<
  typeof AgentsApi,
  RpcClientError.RpcClientError
>;

type ChatsClient = RpcClient.FromGroup<
  typeof ChatsApi,
  RpcClientError.RpcClientError
>;

const targeted = (target: string) => ({ headers: { [TARGET_HEADER]: target } });

export const agentsLayer = Layer.effect(
  Agents,
  Effect.gen(function* () {
    const { connect } = yield* Place;
    const signIns = yield* SignIns;

    const protocolFor = <Rpcs extends Rpc.Any>(
      group: RpcGroup.RpcGroup<Rpcs>,
      path: string,
      at: ComputerAt,
    ) =>
      Layer.unwrap(
        Effect.map(signIns.bearer(at.account), (token) =>
          client(group, {
            url: `${connect}${path}${encodeURIComponent(at.computer)}`,
            ...(token === null
              ? { credentials: 'include' as const }
              : {
                  credentials: 'omit' as const,
                  headers: { authorization: `Bearer ${token}` },
                }),
          }),
        ),
      );

    const agents = <A, E>(
      at: ComputerAt,
      use: (api: AgentsClient) => Effect.Effect<A, E>,
    ): Effect.Effect<A, Away> => {
      const line = lineOf();
      return Effect.flatMap(RpcClient.make(AgentsApi), use).pipe(
        Effect.scoped,
        Effect.provide(protocolFor(AgentsApi, HUB_AGENTS_PATH, at)),
        Effect.provideService(FetchHttpClient.Fetch, line.fetch),
        Effect.mapError(line.away),
      );
    };

    const chats = <A, E>(
      at: ComputerAt,
      use: (api: ChatsClient) => Effect.Effect<A, E>,
    ): Effect.Effect<A, Away> => {
      const line = lineOf();
      return Effect.flatMap(RpcClient.make(ChatsApi), use).pipe(
        Effect.scoped,
        Effect.provide(protocolFor(ChatsApi, HUB_CHATS_PATH, at)),
        Effect.provideService(FetchHttpClient.Fetch, line.fetch),
        Effect.mapError(line.away),
      );
    };

    const streamed = <A, E>(
      at: ComputerAt,
      use: (api: ChatsClient) => Stream.Stream<A, E>,
    ): Stream.Stream<A, Away> => {
      const line = lineOf();
      return Stream.unwrap(Effect.map(RpcClient.make(ChatsApi), use)).pipe(
        Stream.provide(protocolFor(ChatsApi, HUB_CHATS_PATH, at)),
        Stream.provideService(FetchHttpClient.Fetch, line.fetch),
        Stream.mapError(line.away),
      );
    };

    return Agents.of({
      providers: (at) => agents(at, (api) => api.Providers()),
      setAgent: (at, provider, on) =>
        agents(at, (api) => api.SetAgent({ provider, on })),
      models: (at) => agents(at, (api) => api.Models()),
      setModels: (at, models) => agents(at, (api) => api.SetModels({ models })),
      keys: (at) => agents(at, (api) => api.Keys()),
      setKey: (at, name, value) =>
        agents(at, (api) => api.SetKey({ name, value })),
      removeKey: (at, name) => agents(at, (api) => api.RemoveKey({ name })),
      chats: (at, plugin) => chats(at, (api) => api.Chats({ plugin })),
      start: (at, start) =>
        streamed(at, (api) =>
          api.Start(start).pipe(Stream.filter(isChatEvent)),
        ),
      send: (at, { target, ...send }) =>
        streamed(at, (api) =>
          api.Send(send, targeted(target)).pipe(Stream.filter(isChatEvent)),
        ),
      open: (at, chat) =>
        streamed(at, (api) => api.Open(chat).pipe(Stream.filter(isChatEvent))),
      respond: (at, { target, ...respond }) =>
        chats(at, (api) => api.Respond(respond, targeted(target))),
      cancel: (at, chat) => chats(at, (api) => api.Cancel(chat)),
      notes: (at, plugin) => chats(at, (api) => api.Notes({ plugin })),
      attention: (at) => streamed(at, (api) => api.Attention()),
    });
  }),
);

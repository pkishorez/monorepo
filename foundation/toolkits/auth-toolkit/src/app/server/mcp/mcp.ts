import { Cause, Context, Effect, Layer, Option, Scope } from 'effect';
import { McpServer } from 'effect/ai';
import type { McpSchema, Tool, Toolkit } from 'effect/ai';
import type { HttpRouter } from 'effect/http';

import { ToolPermission, User } from '../../guard/index.js';
import type { Permission, Principal } from '../../guard/index.js';
import { sharedNames } from '../callers/index.js';
import type { Guard, Resolution } from '../contract/index.js';
import { challengeOf, fronted, type Answer } from '../front/index.js';
import { callerOf, identify, permissionRefusal } from '../guard-layer/index.js';
import { answerMcp } from './transport.js';

type Tools = Record<string, Tool.Any>;

type Unlabelled<T extends Tools> = {
  [Name in keyof T]: User extends Tool.Requirements<T[Name]> ? never : Name;
}[keyof T];

/** Holds for tools that all say under which permission they are shared; else it names those that do not. */
export type EveryToolLabelled<T extends Tools> = [Unlabelled<T>] extends [never]
  ? unknown
  : { readonly 'needs Authz.thirdParty': Unlabelled<T> };

/** What an MCP server says of itself. */
export interface ServeOptions {
  readonly version: string;
  /** Told to the model that uses the tools: what they are for, and how. */
  readonly instructions?: string | undefined;
}

const permissionsOf = (guard: Guard, tools: Tools) => {
  const known = sharedNames(guard);
  return new Map(
    Object.values(tools).map((tool) => {
      const permission = Context.getOption(tool.annotations, ToolPermission);
      if (Option.isNone(permission)) {
        throw new Error(
          `The tool "${tool.name}" has no label. Share it under a permission with Authz.thirdParty.`,
        );
      }
      const { name } = permission.value;
      if (guard.callers.thirdParties !== 'none' && !known.has(name)) {
        throw new Error(
          `The tool "${tool.name}" is shared under "${name}", which the Guard's thirdParties does not list.`,
        );
      }
      return [tool.name, permission.value];
    }),
  );
};

const withoutOrigin = (request: Request) => {
  const passed = new Request(request);
  passed.headers.delete('origin');
  return passed;
};

/** One tool of a list that changes, the permission it is shared under, and what it does. */
export interface ThirdPartyTool {
  readonly tool: McpSchema.Tool;
  readonly permission: Permission;
  readonly call: (
    args: Readonly<Record<string, unknown>>,
  ) => Effect.Effect<McpSchema.CallToolResult, never, User>;
}

const maySee = (
  known: ReadonlySet<string>,
  principal: Principal,
  permission: Permission,
) =>
  permissionRefusal(known, principal, { kind: 'thirdParty', permission }) ===
  null;

const answering = (
  guard: Guard,
  registrations: () => Layer.Layer<never, unknown>,
  { version, instructions }: ServeOptions,
): Answer => {
  const known = sharedNames(guard);
  const handler = answerMcp(
    {
      name: guard.name,
      version,
      ...(instructions !== undefined && { instructions }),
      path: (new URL(guard.address).pathname || '/') as HttpRouter.PathInput,
    },
    registrations,
  );

  const refused = (status: 401 | 403 | 409 | 503, reason: string) =>
    Response.json(
      { error: reason },
      {
        status,
        headers:
          status === 401 && known.size > 0
            ? {
                'www-authenticate': challengeOf(guard, {
                  status,
                  permissions: [...known],
                }),
              }
            : {},
      },
    );

  const who = (request: Request): Effect.Effect<Resolution | Response> =>
    identify(guard, request, { 'mcp.server': guard.name }).pipe(
      Effect.flatMap((resolved) =>
        Effect.map(callerOf(resolved, request), (principal) => ({
          principal,
          refreshedCookies: resolved?.refreshedCookies ?? [],
        })),
      ),
      Effect.catchTags({
        Unauthenticated: ({ reason }) => Effect.succeed(refused(401, reason)),
        Forbidden: ({ reason }) => Effect.succeed(refused(403, reason)),
        AccountChanged: ({ reason }) => Effect.succeed(refused(409, reason)),
        Unavailable: ({ reason }) => Effect.succeed(refused(503, reason)),
      }),
    );

  return fronted(guard, async (request) => {
    const caller = await Effect.runPromise(who(request));
    if (caller instanceof Response) return caller;
    const answered = await handler(
      withoutOrigin(request),
      Context.make(User, caller.principal) as never,
    );
    const response = new Response(answered.body, answered);
    for (const cookie of caller.refreshedCookies)
      response.headers.append('set-cookie', cookie);
    return response;
  });
};

/**
 * Answers `toolkit` as an MCP server at the Guard's `address`, to the callers
 * it lists.
 *
 * Every tool needs `Authz.thirdParty(permission)`, and a caller sees only the
 * tools it has the permission for. It keeps no sessions: each request stands
 * alone, as on Cloudflare Workers, also for a client that speaks an older
 * version of MCP.
 */
export const serve = <T extends Tools>(
  guard: Guard,
  toolkit: Toolkit.Toolkit<T> & EveryToolLabelled<T>,
  handlers: Layer.Layer<Tool.HandlersFor<T>, unknown>,
  options: ServeOptions,
): Answer => {
  const permissions = permissionsOf(guard, toolkit.tools);
  const known = sharedNames(guard);

  const allowed = McpServer.visibility(({ target }) =>
    Effect.map(User, (principal) => {
      const permission = permissions.get(target);
      return permission !== undefined && maySee(known, principal, permission);
    }),
  );

  const built = Effect.runPromise(
    Layer.buildWithScope(
      handlers as Layer.Layer<never, unknown>,
      Scope.makeUnsafe(),
    ),
  );

  return answering(
    guard,
    () =>
      McpServer.toolkit(toolkit as unknown as Toolkit.Toolkit<Tools>).pipe(
        Layer.provide(allowed.layer),
        Layer.provide(Layer.effectContext(Effect.promise(() => built))),
      ) as unknown as Layer.Layer<never, unknown>,
    options,
  );
};

/**
 * As `serve`, for tools that are not known when the server is written, such as
 * those of the programs a person runs now.
 *
 * `tools` is asked on every request, with the caller as `Authz.User`. The
 * caller sees and calls only those it has the permission for.
 */
export const serveTools = (
  guard: Guard,
  tools: Effect.Effect<ReadonlyArray<ThirdPartyTool>, never, User>,
  options: ServeOptions & {
    /**
     * What a caller may read beside the tools, such as the pages of MCP Apps.
     *
     * Its handlers may ask for `Authz.User`.
     */
    readonly resources?: Layer.Layer<never, never, any>;
  },
): Answer => {
  const known = sharedNames(guard);

  const allowed = Effect.gen(function* () {
    const principal = yield* User;
    return (yield* tools).filter(({ permission }) =>
      maySee(known, principal, permission),
    );
  });

  return answering(
    guard,
    () =>
      Layer.merge(
        options.resources ?? Layer.empty,
        McpServer.toolSource({
          list: Effect.map(allowed, (list) => list.map(({ tool }) => tool)),
          call: (name, args) =>
            Effect.flatMap(allowed, (list) => {
              const found = list.find(({ tool }) => tool.name === name);
              return found === undefined
                ? Effect.fail(new Cause.NoSuchElementError(name))
                : found.call(args);
            }),
        }),
      ) as unknown as Layer.Layer<never, unknown>,
    options,
  );
};

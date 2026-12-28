import { Context, Effect, Layer, Option } from 'effect';
import { McpProtocol, McpServer, type Tool, type Toolkit } from 'effect/ai';
import { HttpRouter } from 'effect/http';

import { ToolPermission, User } from '../../guard/index.js';
import { sharedNames } from '../callers/index.js';
import type { Guard, Resolution } from '../contract/index.js';
import { challengeOf, fronted, type Answer } from '../front/index.js';
import { callerOf, identify, permissionRefusal } from '../guard-layer/index.js';

type Tools = Record<string, Tool.Any>;

type Unshared<T extends Tools> = {
  [Name in keyof T]: User extends Tool.Requirements<T[Name]> ? never : Name;
}[keyof T];

/** Holds for tools that all say under which permission they are shared; else it names those that do not. */
export type EveryToolShared<T extends Tools> = [Unshared<T>] extends [never]
  ? unknown
  : { readonly 'needs Authz.shared': Unshared<T> };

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
          `The tool "${tool.name}" has no label. Share it under a permission with Authz.shared.`,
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

/**
 * Answers `toolkit` as an MCP server at the Guard's `address`, to the callers
 * it lists.
 *
 * Every tool needs `Authz.shared(permission)`, and a caller sees only the
 * tools it has the permission for. It keeps no sessions: each request stands
 * alone, as on Cloudflare Workers.
 */
export const serve = <T extends Tools>(
  guard: Guard,
  toolkit: Toolkit.Toolkit<T> & EveryToolShared<T>,
  handlers: Layer.Layer<Tool.HandlersFor<T>, unknown>,
  { version, instructions }: ServeOptions,
): Answer => {
  const permissions = permissionsOf(guard, toolkit.tools);
  const known = sharedNames(guard);

  const allowed = McpServer.visibility(({ target }) =>
    Effect.map(User, (principal) => {
      const permission = permissions.get(target);
      return (
        permission !== undefined &&
        permissionRefusal(known, principal, { kind: 'shared', permission }) ===
          null
      );
    }),
  );

  const { handler } = HttpRouter.toWebHandler(
    McpServer.layerHttpRequestScoped({
      name: guard.name,
      version,
      ...(instructions !== undefined && { instructions }),
      path: (new URL(guard.address).pathname || '/') as HttpRouter.PathInput,
      protocols: [McpProtocol.v2026_07_28],
      registrations: McpServer.toolkit(
        toolkit as unknown as Toolkit.Toolkit<Tools>,
      ).pipe(
        Layer.provide(allowed.layer),
        Layer.provide(handlers as Layer.Layer<never, unknown>),
      ) as Layer.Layer<never, unknown>,
    }) as unknown as Layer.Layer<never, unknown, HttpRouter.HttpRouter>,
    { disableLogger: true },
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

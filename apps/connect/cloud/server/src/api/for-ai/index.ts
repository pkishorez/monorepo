import type { Layer } from 'effect';
import { Effect } from 'effect';
import type { McpSchema } from 'effect/ai';
import { Authz } from '@kestack/auth-toolkit';
import type { Callers, GuardService } from '@kestack/auth-toolkit/server';
import { serveTools } from '@kestack/auth-toolkit/server/mcp';
import { MCP_PATH, offerPages } from '@kestack/connect-contracts/mcp';
import manifest from '../../../package.json' with { type: 'json' };
import { ComputerTools } from '../../services/computer-tools/contract/index.ts';

const Can = Authz.Permissions({
  Apps: {
    see: 'See everything in your Apps',
    change: 'Add, change and delete things in your Apps',
  },
});

const INSTRUCTIONS =
  "The tools of the Apps on this person's own computers. A tool is here only while its App runs on a computer that is on.";

const permissionFor = ({ annotations }: McpSchema.Tool) =>
  annotations?.readOnlyHint === true ? Can.Apps.see : Can.Apps.change;

export const FOR_AI: Callers = {
  websites: 'none',
  apps: 'none',
  thirdParties: Can,
};

export const isForAi = (path: string) =>
  path === MCP_PATH || path.startsWith('/.well-known/oauth-protected-resource');

export const answerAi = (
  guard: GuardService,
  services: Layer.Layer<ComputerTools>,
) => {
  const offered = Effect.gen(function* () {
    const { user } = yield* Authz.User;
    return yield* (yield* ComputerTools).list(user.id);
  }).pipe(Effect.provide(services));
  return serveTools(
    guard,
    Effect.map(offered, (tools) =>
      tools.map((one) => ({ ...one, permission: permissionFor(one.tool) })),
    ),
    {
      version: manifest.version,
      instructions: INSTRUCTIONS,
      resources: offerPages(offered),
    },
  );
};

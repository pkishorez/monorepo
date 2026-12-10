import { Effect, Layer, Option } from 'effect';
import { Antigravity } from '../../harness/antigravity/contract/index.ts';
import { Claude } from '../../harness/claude/contract/index.ts';
import { Codex } from '../../harness/codex/contract/index.ts';
import { OpenCode } from '../../harness/opencode/contract/index.ts';
import { Agent, type Harness } from '../contract/index.ts';
import type { Adapter } from './adapter.ts';
import { makeAgent } from './agent.ts';
import { antigravityAdapter } from './antigravity.ts';
import { claudeAdapter } from './claude.ts';
import { codexAdapter } from './codex.ts';
import { opencodeAdapter, type OpenCodeOptions } from './opencode.ts';

export interface LayerOptions {
  readonly opencode?: OpenCodeOptions;
}

export const layer = (options: LayerOptions = {}) =>
  Layer.effect(
    Agent,
    Effect.gen(function* () {
      const adapters: Partial<Record<Harness, Adapter>> = {};
      const claude = yield* Effect.serviceOption(Claude);
      const codex = yield* Effect.serviceOption(Codex);
      const opencode = yield* Effect.serviceOption(OpenCode);
      const antigravity = yield* Effect.serviceOption(Antigravity);
      if (Option.isSome(claude)) adapters.claude = claudeAdapter(claude.value);
      if (Option.isSome(codex)) adapters.codex = codexAdapter(codex.value);
      if (Option.isSome(opencode))
        adapters.opencode = opencodeAdapter(opencode.value, options.opencode);
      if (Option.isSome(antigravity))
        adapters.antigravity = antigravityAdapter(antigravity.value);
      return yield* makeAgent(adapters);
    }),
  );

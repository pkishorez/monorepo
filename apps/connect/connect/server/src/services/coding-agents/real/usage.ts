import { Effect } from 'effect';
import type { Scope } from 'effect';
import type { AgentUsage } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { AgentHome } from '../contract/index.ts';
import { openAntigravity, openClaude, openCodex } from './open-agent.ts';
import type { Place } from './open-agent.ts';

type Window = AgentUsage['windows'][number];

const DAY_IN_MINUTES = 24 * 60;

const claudeUsage = (home: string, place: Place) =>
  Effect.gen(function* () {
    const { windows, extra } = yield* (yield* openClaude(home, place)).limits();
    const about = {
      session: null,
      weekly: null,
      weeklyOpus: 'Opus',
      weeklySonnet: 'Sonnet',
      weeklyOauthApps: 'Other apps',
    };
    return {
      windows: windows.map(({ kind, model, used, resetsAt }): Window => ({
        span: kind === 'session' ? 'now' : 'week',
        about: kind === 'weeklyModel' ? model : about[kind],
        left: 100 - used,
        fullAt: resetsAt.getTime(),
      })),
      extra:
        extra === null || !extra.enabled || extra.used === null
          ? null
          : {
              used: extra.used / 100,
              limit: extra.limit === null ? null : extra.limit / 100,
              currency: extra.currency ?? 'USD',
            },
    };
  });

const codexUsage = (home: string, place: Place) =>
  Effect.gen(function* () {
    const { rateLimits } = yield* (yield* openCodex(home, place)).rateLimits();
    return {
      windows: [rateLimits.primary, rateLimits.secondary].flatMap((window) =>
        window === null
          ? []
          : [
              {
                span:
                  (window.windowDurationMins ?? 0) <= DAY_IN_MINUTES
                    ? ('now' as const)
                    : ('week' as const),
                about: null,
                left: 100 - window.usedPercent,
                fullAt:
                  window.resetsAt === null ? null : window.resetsAt * 1000,
              },
            ],
      ),
      extra: null,
    };
  });

const antigravityUsage = (home: string, place: Place) =>
  Effect.gen(function* () {
    const { groups } = yield* (yield* openAntigravity(home, place)).usage;
    return {
      windows: groups.flatMap(({ name, buckets = [] }) =>
        buckets.flatMap(({ window, remaining_fraction, reset_time }) =>
          remaining_fraction === undefined
            ? []
            : [
                {
                  span:
                    window === 'weekly' ? ('week' as const) : ('now' as const),
                  about: name ?? null,
                  left: remaining_fraction * 100,
                  fullAt:
                    reset_time === undefined ? null : Date.parse(reset_time),
                },
              ],
        ),
      ),
      extra: null,
    };
  });

const read = (
  { kind, home }: AgentHome,
  place: Place,
): Effect.Effect<AgentUsage, { readonly _tag: string }, Scope.Scope> => {
  switch (kind) {
    case 'Claude':
      return claudeUsage(home, place);
    case 'Codex':
      return codexUsage(home, place);
    case 'Antigravity':
      return antigravityUsage(home, place);
  }
};

export const usageAt = (agentHome: AgentHome, place: Place) =>
  read(agentHome, place).pipe(
    Effect.map((usage) =>
      usage.windows.length === 0 && usage.extra === null ? null : usage,
    ),
  );

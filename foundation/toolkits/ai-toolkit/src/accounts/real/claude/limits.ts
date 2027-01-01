import type { Effect } from 'effect';
import type { ClaudeService } from '../../../harness/claude/contract/index.ts';
import type { LimitWindow, PlanLimits } from '../../contract/index.ts';

type Said = Effect.Success<ReturnType<ClaudeService['limits']>>;

const ABOUT = {
  session: null,
  weekly: null,
  weeklyOpus: 'Opus',
  weeklySonnet: 'Sonnet',
  weeklyOauthApps: 'Other apps',
};

export const limitsIn = ({ windows, extra }: Said): PlanLimits | null => {
  const limits: PlanLimits = {
    windows: windows.map(({ kind, model, used, resetsAt }): LimitWindow => ({
      span: kind === 'session' ? 'now' : 'week',
      about: kind === 'weeklyModel' ? model : ABOUT[kind],
      used,
      resetsAt: resetsAt.getTime(),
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
  return limits.windows.length === 0 && limits.extra === null ? null : limits;
};

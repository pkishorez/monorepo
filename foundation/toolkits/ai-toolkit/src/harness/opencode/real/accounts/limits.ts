import { Effect } from 'effect';
import type { LimitWindow, PlanLimits } from '../../contract/index.js';

const PATIENCE = 15_000;

const DAY = 24 * 60 * 60;

const CHATGPT = 'https://chatgpt.com/backend-api/wham/usage';

const GROK = 'https://cli-chat-proxy.grok.com/v1/billing?format=credits';

export interface Token {
  readonly access: string;
  readonly accountID: string | undefined;
}

type Fields = Readonly<Record<string, unknown>>;

const fields = (value: unknown): Fields =>
  typeof value === 'object' && value !== null ? (value as Fields) : {};

const numberIn = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

export const chatGptLimits = (said: unknown): PlanLimits => {
  const limits = fields(fields(said)['rate_limit']);
  return {
    windows: ['primary_window', 'secondary_window'].flatMap(
      (name): ReadonlyArray<LimitWindow> => {
        const window = fields(limits[name]);
        const used = numberIn(window['used_percent']);
        const resetsAt = numberIn(window['reset_at']);
        return used === null
          ? []
          : [
              {
                span:
                  (numberIn(window['limit_window_seconds']) ?? 0) <= DAY
                    ? 'now'
                    : 'week',
                about: null,
                used,
                resetsAt: resetsAt === null ? null : resetsAt * 1000,
              },
            ];
      },
    ),
    extra: null,
  };
};

export const grokLimits = (said: unknown): PlanLimits => {
  const config = fields(fields(said)['config'] ?? said);
  const end = fields(config['currentPeriod'])['end'];
  if (typeof end !== 'string') return { windows: [], extra: null };
  return {
    windows: [
      {
        span: 'week',
        about: null,
        used: numberIn(config['creditUsagePercent']) ?? 0,
        resetsAt: Date.parse(end),
      },
    ],
    extra: null,
  };
};

const ask = (url: string, headers: Record<string, string>) =>
  Effect.tryPromise(async (signal) => {
    const answer = await fetch(url, {
      headers: { accept: 'application/json', ...headers },
      signal: AbortSignal.any([signal, AbortSignal.timeout(PATIENCE)]),
    });
    if (!answer.ok) throw new Error(`It answered ${answer.status}`);
    return (await answer.json()) as unknown;
  });

const ASKS: Readonly<
  Record<string, (token: Token) => Effect.Effect<PlanLimits, unknown>>
> = {
  openai: ({ access, accountID }) =>
    Effect.map(
      ask(CHATGPT, {
        authorization: `Bearer ${access}`,
        ...(accountID === undefined ? {} : { 'chatgpt-account-id': accountID }),
      }),
      chatGptLimits,
    ),
  xai: ({ access }) =>
    Effect.map(
      ask(GROK, {
        authorization: `Bearer ${access}`,
        'x-xai-token-auth': 'xai-grok-cli',
      }),
      grokLimits,
    ),
};

export const asksLimits = (provider: string) => ASKS[provider];

export const goLimits = (said: unknown): PlanLimits | null => {
  const go = fields(fields(said)['go']);
  const windows = (
    [
      ['rolling', 'now'],
      ['weekly', 'week'],
      ['monthly', 'month'],
    ] as const
  ).flatMap(([name, span]): ReadonlyArray<LimitWindow> => {
    const window = fields(go[name]);
    const used = numberIn(window['percent']);
    const resets = window['resetsAt'];
    return used === null
      ? []
      : [
          {
            span,
            about: null,
            used,
            resetsAt:
              typeof resets === 'string'
                ? Date.parse(resets)
                : numberIn(resets),
          },
        ];
  });
  return windows.length === 0 ? null : { windows, extra: null };
};

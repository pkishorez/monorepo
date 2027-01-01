export interface Way {
  readonly integration: string;
  readonly method: string;
  readonly answer?: Readonly<Record<string, string>>;
}

const BY_PROVIDER: Readonly<Record<string, Way>> = {
  openai: { integration: 'openai', method: 'chatgpt-headless' },
  xai: { integration: 'xai', method: 'device' },
  'opencode-go': { integration: 'opencode', method: 'device' },
  'github-copilot': {
    integration: 'github-copilot',
    method: 'device',
    answer: { deploymentType: 'github.com' },
  },
};

export const WAYS: ReadonlyArray<Way> = Object.values(BY_PROVIDER);

export const isIn = (
  all: ReadonlyArray<{
    readonly id: string;
    readonly methods: ReadonlyArray<{
      readonly type: string;
      readonly id?: string;
    }>;
  }>,
  { integration, method }: Way,
): boolean =>
  all.some(
    ({ id, methods }) =>
      id === integration &&
      methods.some((one) => one.type === 'oauth' && one.id === method),
  );

const HAS_A_WAY_OF_ITS_OWN = new Set(['anthropic', 'claude-agent', 'opencode']);

export const wayOf = (provider: string): Way | undefined =>
  BY_PROVIDER[provider];

export const isOffered = (provider: string): boolean =>
  !HAS_A_WAY_OF_ITS_OWN.has(provider);

export const integrationsOf = (provider: string): ReadonlyArray<string> => [
  ...new Set([BY_PROVIDER[provider]?.integration ?? provider, provider]),
];

const CODE = /\b[A-Z0-9]{4}-[A-Z0-9]{4,6}\b/;

export const codeIn = (instructions: string): string | null =>
  CODE.exec(instructions)?.[0] ?? null;

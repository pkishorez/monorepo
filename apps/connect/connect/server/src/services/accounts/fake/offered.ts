import type { AccountModel } from '@kestack/ai-toolkit/accounts';

const MODELS: Readonly<Record<string, ReadonlyArray<AccountModel>>> = {
  claude: [
    {
      id: 'opus',
      name: 'Opus',
      efforts: ['low', 'medium', 'high', 'max'],
      speeds: [{ id: 'fast', name: 'Fast' }],
      default: false,
    },
    {
      id: 'sonnet',
      name: 'Sonnet',
      efforts: ['low', 'medium', 'high'],
      speeds: [],
      default: true,
    },
    { id: 'haiku', name: 'Haiku', efforts: [], speeds: [], default: false },
  ],
  openai: [
    {
      id: 'openai/gpt',
      name: 'GPT',
      efforts: ['low', 'medium', 'high', 'xhigh'],
      speeds: [],
      default: true,
    },
    {
      id: 'openai/gpt-mini',
      name: 'GPT Mini',
      efforts: ['low', 'medium'],
      speeds: [],
      default: false,
    },
  ],
  xai: [
    {
      id: 'xai/grok',
      name: 'Grok',
      efforts: ['low', 'high'],
      speeds: [],
      default: true,
    },
  ],
  google: [
    {
      id: 'google/gemini-pro',
      name: 'Gemini Pro',
      efforts: ['low', 'high'],
      speeds: [],
      default: true,
    },
    {
      id: 'google/gemini-flash',
      name: 'Gemini Flash',
      efforts: [],
      speeds: [],
      default: false,
    },
  ],
};

export const modelsFor = (provider: string): ReadonlyArray<AccountModel> =>
  MODELS[provider] ?? [
    {
      id: `${provider}/large`,
      name: 'Large',
      efforts: [],
      speeds: [],
      default: true,
    },
  ];

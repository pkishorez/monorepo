import { Provider } from '@kestack/connect-plugin-contract/shared';
import type { AgentsSettings, ModelChoice } from '../contract/index.js';

export const PROVIDERS = Provider.literals;

export const choicesOf = ({
  on,
  models,
}: AgentsSettings): ReadonlyArray<ModelChoice> =>
  models.filter((choice) => on.includes(choice.provider));

export const openRouterConfig = (key: string) =>
  JSON.stringify({ provider: { openrouter: { options: { apiKey: key } } } });

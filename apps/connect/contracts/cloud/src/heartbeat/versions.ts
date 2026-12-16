import type { Generations } from '@kestack/connect-plugin-contract/package';

export const outdatedLine = (
  told: Generations | null,
  own: Generations,
): string | null =>
  told !== null && told['heartbeat'] === own['heartbeat']
    ? null
    : 'This CLI is too old for Cloud: run `npm i -g @kestack/connect@latest`, then start it again.';

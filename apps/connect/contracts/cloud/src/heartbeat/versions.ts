import { belowMinimum } from '@kestack/connect-plugin-contract/shared';

export const outdatedLine = (
  version: string | null,
  minCli: string | null,
): string | null =>
  minCli === null || (version !== null && !belowMinimum(version, minCli))
    ? null
    : `${version === null ? 'This CLI' : `CLI ${version}`} is older than Cloud accepts (${minCli}): run \`npm i -g @kestack/connect@latest\`, then start it again.`;

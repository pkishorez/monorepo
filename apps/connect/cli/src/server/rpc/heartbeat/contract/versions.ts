import { belowMinimum } from '@kestack/connect-plugin/release-log';

export const outdatedLine = (
  version: string | null,
  minConnect: string | null,
): string | null =>
  minConnect === null ||
  (version !== null && !belowMinimum(version, minConnect))
    ? null
    : `${version === null ? 'This ke-connect' : `ke-connect ${version}`} is older than Connect Cloud accepts (${minConnect}): run \`npm i -g @kestack/connect@latest\`, then start it again.`;

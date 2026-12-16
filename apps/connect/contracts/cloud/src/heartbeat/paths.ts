export const AUTH_PATH = '/auth';

export const HEARTBEAT_PATH = '/rpc/heartbeat';

export const VERSION_HEADER = 'ke-connect-version';

export const UPGRADE_REQUIRED = 426;

export const CONTRACTS_HEADER = 'ke-connect-contracts';

const GENERATION = /^([a-z][a-z-]{0,31})=([1-9][0-9]{0,8})$/;

export const writeContracts = (
  contracts: Readonly<Record<string, number>>,
): string =>
  Object.entries(contracts)
    .map(([name, generation]) => `${name}=${generation}`)
    .join(',');

export const readContracts = (
  header: string | null,
): Record<string, number> | null => {
  if (header === null || header.length > 512) return null;
  const pairs = header.split(',').map((pair) => GENERATION.exec(pair.trim()));
  return pairs.length === 0 || pairs.some((pair) => pair === null)
    ? null
    : Object.fromEntries(pairs.map((pair) => [pair![1]!, Number(pair![2])]));
};

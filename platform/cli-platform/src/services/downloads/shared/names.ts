import { Effect } from 'effect';
import { DownloadFailed } from '../contract/index.ts';
import type { Wanted } from '../contract/index.ts';

const NAME = /^[a-z0-9][a-z0-9.-]*$/;
const SHA256 = /^[0-9a-f]{64}$/;

export const UNPACKED = 'unpacked';

const wrongIn = ({ name, url, sha256 }: Wanted) => {
  if (!NAME.test(name))
    return `The name "${name}" may hold only small letters, digits, dots and hyphens`;
  if (!URL.canParse(url)) return `"${url}" is not an address`;
  if (!SHA256.test(sha256)) return `"${sha256}" is not a SHA-256`;
  return null;
};

export const checked = (wanted: Wanted) => {
  const message = wrongIn(wanted);
  return message === null
    ? Effect.succeed(wanted)
    : Effect.fail(
        new DownloadFailed({
          name: wanted.name,
          reason: 'not-asked-right',
          message,
        }),
      );
};

export const folderNameOf = ({ name, sha256 }: Wanted) =>
  `${name}-${sha256.slice(0, 12)}`;

export const fileNameOf = ({ name, url }: Wanted) => {
  const last = new URL(url).pathname.split('/').at(-1) ?? '';
  const safe = last.replaceAll(/[^A-Za-z0-9._-]/g, '-');
  const taken = safe === 'info.json' || safe === UNPACKED;
  return safe === '' || safe.startsWith('.') || taken ? `file-${name}` : safe;
};

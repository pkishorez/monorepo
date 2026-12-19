import { join } from 'node:path';
import { Effect } from 'effect';
import { Downloads } from '@kestack/cli-platform';

const VERSION = '2026.12.2';
const FROM = `https://github.com/cloudflare/cloudflared/releases/download/${VERSION}`;

const RELEASES: {
  readonly [computer: string]: {
    readonly file: string;
    readonly sha256: string;
    readonly packed: boolean;
  };
} = {
  'darwin-arm64': {
    file: 'cloudflared-darwin-arm64.tgz',
    sha256: '9a01239dc2fbdb1af4b7ea7230db612069ae2e6a2ca4466ee70e18b04b7156e3',
    packed: true,
  },
  'darwin-x64': {
    file: 'cloudflared-darwin-amd64.tgz',
    sha256: 'f64432dc7b116f78f70853900cc2bb2fd8bc2d9b38acd704b23dcdce2cacfa97',
    packed: true,
  },
  'linux-arm64': {
    file: 'cloudflared-linux-arm64',
    sha256: '4dcab96c353485a9b7f3919c2762f2875560553469460c821a696b6f16e2d947',
    packed: false,
  },
  'linux-x64': {
    file: 'cloudflared-linux-amd64',
    sha256: '758796d8fdea3c095a6899865e50a7a80b99d12d63a6e0e881ac14dcb1da51c2',
    packed: false,
  },
};

export const cloudflared = Effect.gen(function* () {
  const computer = `${process.platform}-${process.arch}`;
  const release = RELEASES[computer];
  if (release === undefined)
    return yield* Effect.fail(
      new Error(`There is no cloudflared for ${computer}`),
    );
  const downloads = yield* Downloads;
  const wanted = {
    name: `cloudflared-${VERSION}`,
    url: `${FROM}/${release.file}`,
    sha256: release.sha256,
  };
  return release.packed
    ? join(yield* downloads.getUnpacked(wanted), 'cloudflared')
    : yield* downloads.get(wanted);
});

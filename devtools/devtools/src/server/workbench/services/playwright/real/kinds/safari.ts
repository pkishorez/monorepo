import { release } from 'node:os';
import type { Kind, Program } from './kind.js';

const WEBKIT = '2413';

const WEBKIT_SHA256: Readonly<Record<string, string>> = {
  'mac-26-arm64':
    '33342756fbc4a5252ba0d0ca3a8d98fd6ede82f4abad7bdef6b3196b3832cecf',
  'mac-26': 'ab42a5d279a4c283edee710c8d0211b6315ed24739e98ce62d14fc4387fc50b5',
  'mac-15-arm64':
    '2f8f07eee3a47d32d04631d8c1ee6eb45897634541bb374aedc33aff67bd770b',
  'mac-15': '2fc8ce6c7db5b61c428028486ff1976c68174913d6ab1df33e59fc7a995148b7',
};

const DARWIN_OF_MACOS_15 = 24;

const program = (): Program | string => {
  const darwin = Number.parseInt(release(), 10);
  if (darwin < DARWIN_OF_MACOS_15) return 'Safari needs macOS 15 or later.';
  const system = darwin === DARWIN_OF_MACOS_15 ? 'mac-15' : 'mac-26';
  const build = process.arch === 'arm64' ? `${system}-arm64` : system;
  return {
    wanted: {
      name: `webkit-${WEBKIT}`,
      url: `https://cdn.playwright.dev/builds/webkit/${WEBKIT}/webkit-${build}.zip`,
      sha256: WEBKIT_SHA256[build] ?? '',
    },
    binary: 'pw_run.sh',
  };
};

export const safari: Kind = {
  program,
  engine: 'webkit',
  device: 'iPhone 15',
  args: () => [],
  hasWheel: false,
  isShared: false,
  phoneSize: null,
  inspector: null,
};

import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import type { Plugin, Rolldown } from 'vite';

const MODULE = 'virtual:connect/hub-files';

const RESOLVED = `\0${MODULE}`;

interface Built {
  readonly path: string;
  readonly bytes: Uint8Array;
}

interface HubFile {
  readonly path: string;
  readonly sha256: string;
  readonly size: number;
}

const RELEASES = 'releases/';

const isServed = (path: string) =>
  !path.startsWith(RELEASES) &&
  !path.endsWith('.map') &&
  !path.endsWith('.html') &&
  !path.split('/').some((part) => part.startsWith('.') || part.startsWith('_'));

const publicFiles = async (dir: string): Promise<Array<Built>> => {
  const entries = await readdir(dir, {
    recursive: true,
    withFileTypes: true,
  }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  return Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map(async (entry) => {
        const path = join(entry.parentPath, entry.name);
        return {
          path: relative(dir, path).split(sep).join('/'),
          bytes: new Uint8Array(await readFile(path)),
        };
      }),
  );
};

const encoder = new TextEncoder();

const bundled = (bundle: Rolldown.OutputBundle): Array<Built> =>
  Object.values(bundle).map((file) => ({
    path: file.fileName,
    bytes:
      file.type === 'chunk'
        ? encoder.encode(file.code)
        : typeof file.source === 'string'
          ? encoder.encode(file.source)
          : file.source,
  }));

const hubFileOf = ({ path, bytes }: Built): HubFile => ({
  path,
  sha256: createHash('sha256').update(bytes).digest('hex'),
  size: bytes.byteLength,
});

export const hubFiles = (): Plugin => {
  let files: ReadonlyArray<HubFile> | null = null;
  return {
    name: 'connect:hub-files',
    enforce: 'post',
    sharedDuringBuild: true,
    resolveId: (id) => (id === MODULE ? RESOLVED : undefined),
    load(id) {
      if (id !== RESOLVED) return undefined;
      const { command, consumer } = this.environment.config;
      if (command === 'build' && consumer === 'server' && files === null)
        this.warn(
          'the server built before the client, so the Hub has no bundle',
        );
      return `export default ${JSON.stringify(files ?? [])};\n`;
    },
    async writeBundle(_options, bundle) {
      if (this.environment.name !== 'client') return;
      const { publicDir, build } = this.environment.config;
      const fromPublic =
        publicDir && build.copyPublicDir ? await publicFiles(publicDir) : [];
      const own = bundled(bundle);
      const paths = new Set(own.map(({ path }) => path));
      files = [...fromPublic.filter(({ path }) => !paths.has(path)), ...own]
        .filter(({ path }) => isServed(path))
        .map(hubFileOf)
        .toSorted((one, other) => one.path.localeCompare(other.path));
    },
  };
};

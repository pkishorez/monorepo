import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { desktopPlugin } from '@kestack/desktop-platform';
import { AppManifest, MANIFEST_PATH } from '@kestack/web-platform/manifest';
import { Schema } from 'effect';
import {
  type NativeChecked,
  type NativeStatus,
  PLUGIN_NAME,
  STATUS_EVENT,
  type WebUpdatePlugin,
} from '../contract/index.ts';
import { pluginsFit } from './fit.ts';

const KEPT = 'current.json';

const decode = Schema.decodeUnknownSync(AppManifest);

const manifestIn = (folder: string): AppManifest =>
  decode(JSON.parse(readFileSync(join(folder, MANIFEST_PATH), 'utf8')));

const keptIn = (
  dataDir: string,
): { readonly version: string; readonly build: number } | undefined => {
  try {
    return JSON.parse(readFileSync(join(dataDir, KEPT), 'utf8'));
  } catch {
    return undefined;
  }
};

const fetched = async (url: URL): Promise<Uint8Array> => {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`${url.href} answered ${response.status}.`);
  return new Uint8Array(await response.arrayBuffer());
};

const sixAtATime = async <A>(
  items: ReadonlyArray<A>,
  work: (item: A) => Promise<void>,
) => {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(6, items.length) }, async () => {
      while (next < items.length) await work(items[next++]!);
    }),
  );
};

const write = (path: string, bytes: Uint8Array | string) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
};

export default desktopPlugin<WebUpdatePlugin>(
  PLUGIN_NAME,
  ({ shell, carried, website, dataDir, emit }) => {
    const kept = keptIn(dataDir);
    let running =
      kept !== undefined &&
      kept.build === shell.desktop.build &&
      existsSync(join(dataDir, kept.version, MANIFEST_PATH))
        ? join(dataDir, kept.version)
        : website.builtIn;
    for (const item of readdirSync(dataDir)) {
      const path = join(dataDir, item);
      if (running !== website.builtIn && (path === running || item === KEPT))
        continue;
      rmSync(path, { recursive: true, force: true });
    }
    if (running !== website.builtIn) website.serve(running);

    let status: NativeStatus = { state: 'Idle' };
    let ready: string | undefined;
    const say = (next: NativeStatus) => {
      status = next;
      emit(STATUS_EVENT, next);
    };

    const download = async (manifest: AppManifest) => {
      const { version } = manifest;
      const into = join(dataDir, `${version}.incoming`);
      const total = manifest.files.length;
      let done = 0;
      rmSync(into, { recursive: true, force: true });
      say({ state: 'Downloading', version, done, total });
      try {
        await sixAtATime(manifest.files, async (file) => {
          const bytes = await fetched(new URL(file.path, website.url));
          const sha = createHash('sha256').update(bytes).digest('hex');
          if (bytes.byteLength !== file.bytes || sha !== file.sha256)
            throw new Error(`${file.path} is not the file the manifest names.`);
          write(join(into, file.path), bytes);
          say({ state: 'Downloading', version, done: ++done, total });
        });
        write(join(into, MANIFEST_PATH), JSON.stringify(manifest));
        copyFileSync(join(into, manifest.entry), join(into, 'index.html'));
        const folder = join(dataDir, version);
        rmSync(folder, { recursive: true, force: true });
        renameSync(into, folder);
        write(
          join(dataDir, KEPT),
          JSON.stringify({ version, build: shell.desktop.build }),
        );
        ready = version;
        say({ state: 'Downloaded', version });
      } catch (error) {
        rmSync(into, { recursive: true, force: true });
        say({
          state: 'Failed',
          why:
            error instanceof Error
              ? error.message
              : 'The new version stopped downloading.',
        });
      }
    };

    const check = async (): Promise<NativeChecked> => {
      if (status.state === 'Downloading')
        return { state: 'Downloading', version: status.version };
      const before = status;
      say({ state: 'Checking' });
      let manifest: AppManifest;
      try {
        manifest = decode(
          JSON.parse(
            new TextDecoder().decode(
              await fetched(new URL(MANIFEST_PATH, website.url)),
            ),
          ),
        );
      } catch {
        say(before);
        throw new Error('The website could not be reached.');
      }
      const { version } = manifest;
      if (version === manifestIn(running).version) {
        say({ state: 'Idle' });
        return { state: 'Latest' };
      }
      if (!pluginsFit(carried, manifest.plugins)) {
        say({ state: 'NeedsNewerApp', version });
        return { state: 'NeedsNewerApp', version };
      }
      if (ready === version) {
        say({ state: 'Downloaded', version });
        return { state: 'Downloaded', version };
      }
      void download(manifest);
      return { state: 'Downloading', version };
    };

    void check().catch(() => undefined);

    return {
      current: () => {
        const manifest = manifestIn(running);
        return Promise.resolve({
          id: manifest.version,
          builtAt: manifest.builtAt,
          downloadedAt:
            running === website.builtIn
              ? null
              : statSync(join(running, MANIFEST_PATH)).mtime.toISOString(),
          files: manifest.files.map(({ path, bytes }) => ({ path, bytes })),
        });
      },
      check,
      switchToNew: () => {
        if (ready === undefined)
          return Promise.reject(new Error('No new version is downloaded.'));
        running = join(dataDir, ready);
        ready = undefined;
        say({ state: 'Idle' });
        website.serve(running);
        return Promise.resolve();
      },
      status: () => Promise.resolve(status),
    };
  },
);

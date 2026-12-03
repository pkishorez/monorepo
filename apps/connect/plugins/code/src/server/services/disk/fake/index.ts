import { Effect, Layer } from 'effect';
import { Disk, DiskFailed, type Inside, type Look } from '../contract/index.ts';

export const FAKE_SCRATCH = '/fake/code/scratch';
export const FAKE_WORKTREES = '/fake/code/worktrees';
export const FAKE_ATTACHMENTS = '/fake/code/attachments';
export const FAKE_HOME = '/fake/home';

export const FAKE_FOLDERS: FakeFolders = {
  folders: [
    `${FAKE_HOME}/code`,
    `${FAKE_HOME}/code/app`,
    `${FAKE_HOME}/code/app/src`,
    `${FAKE_HOME}/code/site`,
    `${FAKE_HOME}/notes`,
    `${FAKE_HOME}/.config`,
  ],
};

const parentOf = (path: string) => path.slice(0, path.lastIndexOf('/')) || '/';

const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1);

export const fakeDisk = (
  commands: ReadonlyArray<string>,
  given: FakeFolders = FAKE_FOLDERS,
) => {
  const home = given.home ?? FAKE_HOME;
  const folders = new Set([home, ...(given.folders ?? [])]);
  const links = new Map(Object.entries(given.links ?? {}));
  const denied = new Set(given.denied ?? []);
  const files = new Map<string, Uint8Array>();

  const follow = (path: string): string => {
    if (path === '/') return path;
    const above = follow(parentOf(path));
    const real = `${above === '/' ? '' : above}/${nameOf(path)}`;
    const target = links.get(real);
    return target === undefined ? real : follow(target);
  };

  const look = (path: string): Look => {
    const real = follow(path.replace(/\/+$/, '') || '/');
    if (denied.has(real)) return { _tag: 'Denied' };
    return folders.has(real)
      ? { _tag: 'Folder', path: real }
      : { _tag: 'Missing' };
  };

  const inside = (path: string): ReadonlyArray<Inside> =>
    [...folders, ...links.keys()]
      .filter((each) => each !== path && parentOf(each) === path)
      .flatMap((each) => {
        const found = look(each);
        return found._tag === 'Folder'
          ? [{ name: nameOf(each), path: found.path }]
          : [];
      });

  return Layer.succeed(
    Disk,
    Disk.of({
      find: (command) =>
        Effect.succeed(
          commands.includes(command) ? `/fake/bin/${command}` : null,
        ),
      scratch: Effect.succeed(FAKE_SCRATCH),
      home: Effect.succeed(home),
      worktrees: Effect.succeed(FAKE_WORKTREES),
      attachments: Effect.succeed(FAKE_ATTACHMENTS),
      look: (path) => Effect.sync(() => look(path)),
      folders: (path) =>
        Effect.suspend(() =>
          denied.has(path)
            ? Effect.fail(new DiskFailed({ kind: 'denied', detail: path }))
            : Effect.succeed(inside(path)),
        ),
      make: (path) =>
        Effect.suspend(() => {
          if (folders.has(path) || links.has(path))
            return Effect.fail(
              new DiskFailed({ kind: 'exists', detail: path }),
            );
          if (!folders.has(parentOf(path)))
            return Effect.fail(
              new DiskFailed({ kind: 'missing', detail: path }),
            );
          if (denied.has(parentOf(path)))
            return Effect.fail(
              new DiskFailed({ kind: 'denied', detail: path }),
            );
          folders.add(path);
          return Effect.void;
        }),
      save: (path, bytes) => Effect.sync(() => void files.set(path, bytes)),
      remove: (path) =>
        Effect.sync(() => {
          for (const each of [...files.keys(), ...folders])
            if (each === path || each.startsWith(`${path}/`)) {
              files.delete(each);
              folders.delete(each);
            }
        }),
    }),
  );
};

export interface FakeFolders {
  readonly home?: string;
  readonly folders?: ReadonlyArray<string>;
  readonly links?: Readonly<Record<string, string>>;
  readonly denied?: ReadonlyArray<string>;
}

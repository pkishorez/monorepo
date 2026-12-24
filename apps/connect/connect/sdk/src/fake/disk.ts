import {
  ByteSize,
  Effect,
  FileSystem,
  Layer,
  Option,
  Path,
  PlatformError,
  Stream,
} from 'effect';
import { Etag, HttpPlatform } from 'effect/http';

const missing = (method: string, path: string) =>
  PlatformError.systemError({
    _tag: 'NotFound',
    module: 'FileSystem',
    method,
    pathOrDescriptor: path,
  });

const info = (
  type: 'File' | 'Directory',
  size: number,
): FileSystem.File.Info => ({
  type,
  size: ByteSize.bytes(size),
  mtime: Option.none(),
  atime: Option.none(),
  birthtime: Option.none(),
  dev: BigInt(0),
  ino: Option.none(),
  mode: 0,
  nlink: Option.none(),
  uid: Option.none(),
  gid: Option.none(),
  rdev: Option.none(),
  blksize: Option.none(),
  blocks: Option.none(),
});

const bytesOf = (content: string | Uint8Array) =>
  typeof content === 'string' ? new TextEncoder().encode(content) : content;

const numberOf = (size: ByteSize.Input | undefined, otherwise: number) =>
  size === undefined
    ? otherwise
    : Number(Option.getOrThrow(ByteSize.fromInput(size)));

/**
 * A Computer's files in memory: `files` by its whole path, and what is written
 * after.
 *
 * Give it to `runAppServer` as `disk` where the server runs in a page.
 */
export const fakeDisk = (
  files: Readonly<Record<string, string | Uint8Array>> = {},
): Layer.Layer<
  FileSystem.FileSystem | Path.Path | HttpPlatform.HttpPlatform
> => {
  const kept = new Map(
    Object.entries(files).map(([path, content]) => [path, bytesOf(content)]),
  );
  const folders = new Set<string>();
  let temporary = 0;
  const under = (folder: string) => `${folder.replace(/\/$/, '')}/`;
  const within = (folder: string) =>
    [...kept.keys(), ...folders].filter((path) =>
      path.startsWith(under(folder)),
    );
  const isFolder = (path: string) =>
    folders.has(path) || within(path).length > 0;
  const read = (method: string, path: string) =>
    Effect.suspend(() => {
      const content = kept.get(path);
      return content === undefined
        ? Effect.fail(missing(method, path))
        : Effect.succeed(content);
    });
  const write = (path: string, content: Uint8Array) =>
    Effect.sync(() => void kept.set(path, content.slice()));
  const makeDirectory = (path: string) =>
    Effect.sync(() => void folders.add(path));
  const remove = (path: string) =>
    Effect.sync(() => {
      for (const one of [path, ...within(path)]) {
        kept.delete(one);
        folders.delete(one);
      }
    });
  const disk = FileSystem.layerNoop({
    realPath: Effect.succeed,
    exists: (path) => Effect.sync(() => kept.has(path) || isFolder(path)),
    readFile: (path) => read('readFile', path),
    readFileString: (path) =>
      Effect.map(read('readFileString', path), (bytes) =>
        new TextDecoder().decode(bytes),
      ),
    writeFile: write,
    writeFileString: (path, text) => write(path, bytesOf(text)),
    makeDirectory,
    makeTempDirectoryScoped: ({ directory = '/tmp', prefix = '' } = {}) =>
      Effect.acquireRelease(
        Effect.suspend(() => {
          temporary += 1;
          const path = `${under(directory)}${prefix}${temporary}`;
          return Effect.as(makeDirectory(path), path);
        }),
        remove,
      ),
    readDirectory: (path) =>
      Effect.suspend(() =>
        isFolder(path)
          ? Effect.succeed([
              ...new Set(
                within(path).map(
                  (one) => one.slice(under(path).length).split('/')[0]!,
                ),
              ),
            ])
          : Effect.fail(missing('readDirectory', path)),
      ),
    remove,
    rename: (from, to) =>
      Effect.flatMap(read('rename', from), (content) =>
        Effect.sync(() => {
          kept.delete(from);
          kept.set(to, content);
        }),
      ),
    stat: (path) =>
      Effect.suspend(() =>
        isFolder(path)
          ? Effect.succeed(info('Directory', 0))
          : Effect.map(read('stat', path), ({ length }) =>
              info('File', length),
            ),
      ),
    stream: (path, options) =>
      Stream.unwrap(
        Effect.map(read('stream', path), (bytes) => {
          const from = numberOf(options?.offset, 0);
          const length = numberOf(options?.bytesToRead, bytes.length - from);
          return Stream.succeed(bytes.slice(from, from + length));
        }),
      ),
  });
  return HttpPlatform.layer.pipe(
    Layer.provide(Etag.layer),
    Layer.provideMerge(Layer.merge(disk, Path.layer)),
  );
};

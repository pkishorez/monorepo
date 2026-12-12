# @kestack/opfs-files

Raw files in the browser's Origin Private File System: chunked SyncAccessHandle writes from a Worker, cross-tab Web Locks, disk-backed File reads, and an in-memory store for tests.

## Big picture

Browsers keep raw binary files (videos, offline downloads, recordings) in the Origin Private File System (OPFS), where files survive reloads and iOS cross-origin frame launches. Safari does not allow writing to OPFS from the main thread, so every write must go through a dedicated Worker using `createSyncAccessHandle()`.

This package wraps that Worker, folder traversal, cross-tab Web Locks, and disk-backed `File` reads into one small `FileStore` abstraction. `@kestack/plugin-background-download` uses it for resumable web downloads, and apps such as Connect reuse it to keep offline files on disk without maintaining their own Worker.

## Install

```sh
pnpm add @kestack/opfs-files
```

No peer dependencies.

## Exports

### `@kestack/opfs-files`

| Export                  | What it does                                                                     |
| ----------------------- | -------------------------------------------------------------------------------- |
| `OpfsFiles.open`        | Opens a `FileStore` backed by an OPFS folder path.                               |
| `OpfsFiles.memory`      | Creates an in-memory `FileStore` for tests or browsers without OPFS.             |
| `OpfsFiles.folderAt`    | Walks into an OPFS directory path and returns its handle or `null`.              |
| `OpfsFiles.keepFolders` | Removes sibling directories outside a given keep list.                           |
| `OpfsFiles.available`   | Reports whether OPFS and the Worker writer are available here.                   |
| `openOpfsFolder`        | Opens an OPFS `FileStore` with optional custom directory and writer hooks.       |
| `memoryFileStore`       | Creates an in-memory `FileStore`.                                                |
| `folderAt`              | Walks into an OPFS directory path and returns its handle or `null`.              |
| `keepFolders`           | Removes sibling directories outside a given keep list.                           |
| `writerHere`            | Returns the shared inline Worker writer for `createSyncAccessHandle`, or `null`. |
| `opfsAvailable`         | Checks whether OPFS and dedicated Workers exist in the current runtime.          |
| `holdLock`              | Serializes work under a Web Lock (or an in-process queue fallback).              |
| `CHUNK_SIZE`            | Default 2 MB chunk size used when streaming files to disk.                       |

## Usage

### Write chunks and serve a disk-backed file

Stream bytes into OPFS in chunks, then open a disk-backed `File` for playback without loading the whole file into memory.

```ts
import { OpfsFiles } from '@kestack/opfs-files';

const store = OpfsFiles.open(['my-app', 'videos']);
const part1 = new Uint8Array([1, 2, 3, 4]);
const part2 = new Uint8Array([5, 6, 7, 8]);

await store.writeChunk('clip.mp4', 0, part1);
await store.writeChunk('clip.mp4', part1.byteLength, part2);

const file = await store.openFile('clip.mp4', 'video/mp4');
if (file !== null) {
  const url = URL.createObjectURL(file);
  console.info('Ready to play:', url, file.size);
  URL.revokeObjectURL(url);
}
```

- Every `writeChunk` seeks to the given byte offset, writes the slice, and calls `flush()` inside the dedicated Worker so interrupted downloads can resume from `store.size(name)`.
- `openFile` returns a `File` backed by OPFS disk storage so `<video>` can stream and seek without copying the file into RAM.

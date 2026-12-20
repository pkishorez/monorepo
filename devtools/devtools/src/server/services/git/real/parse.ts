import type {
  ChangedFile,
  ContextEntry,
  FilePatch,
} from '../../../rpc/contract/index.js';

export const DELETED = 'deleted';

const fields = (text: string) => text.split('\0').filter((one) => one !== '');

export const remoteOf = (url: string) => {
  const web =
    /^(?:https?|ssh|git):\/\/(?:[^@/]+@)?([\w.-]+)(?::\d+)?\/(.+?)(?:\.git)?\/?$/.exec(
      url,
    );
  const found = web ?? /^(?:[\w.-]+@)?([\w.-]+):(.+?)(?:\.git)?\/?$/.exec(url);
  const host = found?.[1];
  const path = found?.[2];
  return host !== undefined &&
    path !== undefined &&
    /^[\w.-]+\/[\w.-]+$/.test(path)
    ? { host, repository: path, ssh: web === null || url.startsWith('ssh:') }
    : null;
};

export const hostNameIn = (sshConfig: string) =>
  /^hostname\s+(\S+)\s*$/m.exec(sshConfig)?.[1]?.toLowerCase() ?? null;

export const originIn = (config: string) => {
  let inOrigin = false;
  for (const raw of config.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('[')) inOrigin = /^\[remote\s+"origin"\]$/.test(line);
    else if (inOrigin) {
      const url = /^url\s*=\s*(.+)$/.exec(line);
      if (url !== null) return url[1]!;
    }
  }
  return null;
};

export const numstatIn = (text: string) => {
  const counts = new Map<string, { added: number; removed: number }>();
  for (const entry of fields(text)) {
    const [added, removed, path] = entry.split('\t');
    if (path === undefined) continue;
    counts.set(path, {
      added: added === '-' ? 0 : Number(added),
      removed: removed === '-' ? 0 : Number(removed),
    });
  }
  return counts;
};

const statusOf = (letter: string): ChangedFile['status'] =>
  letter === 'A' ? 'added' : letter === 'D' ? 'deleted' : 'modified';

export const rawIn = (text: string) => {
  const parts = fields(text);
  const files: Array<{
    readonly path: string;
    readonly status: ChangedFile['status'];
    readonly hash: string;
  }> = [];
  for (let at = 0; at + 1 < parts.length; at += 2) {
    const [, , , hash, letter] = parts[at]!.split(' ');
    const status = statusOf(letter ?? 'M');
    files.push({
      path: parts[at + 1]!,
      status,
      hash: status === 'deleted' ? DELETED : hash!,
    });
  }
  return files;
};

export const nameStatusIn = (text: string) => {
  const parts = fields(text);
  const files: Array<{
    readonly path: string;
    readonly status: ChangedFile['status'];
  }> = [];
  for (let at = 0; at + 1 < parts.length; at += 2)
    files.push({ path: parts[at + 1]!, status: statusOf(parts[at]!) });
  return files;
};

export const pathsIn = (text: string) => fields(text);

export const treeIn = (text: string): ReadonlyArray<ContextEntry> =>
  fields(text).flatMap((entry) => {
    const tab = entry.indexOf('\t');
    if (tab === -1) return [];
    const [, type] = entry.slice(0, tab).split(' ');
    return [{ path: entry.slice(tab + 1), folder: type === 'tree' }];
  });

export interface Ref {
  readonly name: string;
  readonly remote: boolean;
  readonly tip: string;
  readonly upstream: string | null;
  readonly committedAt: number;
}

export const refsIn = (text: string): ReadonlyArray<Ref> =>
  text
    .split('\n')
    .filter((line) => line !== '')
    .flatMap((line) => {
      const [ref, tip, upstream, date] = line.split('\0');
      if (ref === undefined || tip === undefined) return [];
      const remote = ref.startsWith('refs/remotes/');
      if (remote && ref.endsWith('/HEAD')) return [];
      return [
        {
          name: ref.slice(
            remote ? 'refs/remotes/'.length : 'refs/heads/'.length,
          ),
          remote,
          tip,
          upstream: upstream === undefined || upstream === '' ? null : upstream,
          committedAt: Number(date ?? 0) * 1000,
        },
      ];
    });

export const commitsIn = (text: string) =>
  text
    .split('\x1e')
    .map((one) => one.trim())
    .filter((one) => one !== '')
    .map((one) => {
      const [sha, subject, author, date] = one.split('\0');
      return {
        sha: sha!,
        subject: subject ?? '',
        author: author ?? '',
        committedAt: Number(date ?? 0) * 1000,
      };
    });

export const leftRightIn = (text: string) => {
  const [behind, ahead] = text.trim().split(/\s+/).map(Number);
  return { behind: behind ?? 0, ahead: ahead ?? 0 };
};

export const foldersOf = (paths: ReadonlyArray<string>) =>
  new Set(
    paths.map((path) =>
      path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '',
    ),
  ).size;

export const ancestorsOf = (paths: ReadonlyArray<string>) => {
  const folders = new Set<string>();
  for (const path of paths) {
    const parts = path.split('/');
    for (let depth = 1; depth < parts.length; depth++)
      folders.add(parts.slice(0, depth).join('/'));
  }
  return [...folders].sort();
};

export const plural = (count: number, one: string) =>
  `${count.toLocaleString('en')} ${count === 1 ? one : `${one}s`}`;

const HEADER = 'diff --git ';

const pathOfHeader = (line: string) => {
  const names = line.slice(HEADER.length);
  return names.slice(2, 2 + (names.length - 5) / 2);
};

export const patchesIn = (text: string): ReadonlyArray<FilePatch> =>
  text
    .split(/^(?=diff --git )/m)
    .filter((part) => part.startsWith(HEADER))
    .map((patch) => ({
      path: pathOfHeader(patch.slice(0, patch.indexOf('\n'))),
      patch,
    }));

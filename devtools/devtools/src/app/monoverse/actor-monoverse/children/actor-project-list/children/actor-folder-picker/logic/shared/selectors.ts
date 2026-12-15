import type { Folder } from '../../../../../../../server/rpc/projects/contract/index.js';
import type { Listing, Model } from './shape.js';

export const sameSegments = (
  a: ReadonlyArray<string>,
  b: ReadonlyArray<string>,
) => a.length === b.length && a.every((name, at) => name === b[at]);

export const hiddenOf = (query: string) => query.trim().startsWith('.');

const covers = (listing: Listing, query: string) => {
  const wanted = query.trim();
  if (listing.hidden !== hiddenOf(wanted)) return false;
  if (listing.query === wanted) return true;
  return (
    listing.problem === null &&
    !listing.truncated &&
    wanted.toLowerCase().includes(listing.query.toLowerCase())
  );
};

export const isWaiting = ({ listing, query }: Model) =>
  listing === null || !covers(listing, query);

export const absolute = (home: string, segments: ReadonlyArray<string>) =>
  segments.length === 0 ? home : `${home}/${segments.join('/')}`;

export function tilde(path: string, home: string | null): string {
  if (home === null) return path;
  if (path === home) return '~';
  return path.startsWith(`${home}/`) ? `~${path.slice(home.length)}` : path;
}

export function foldersShown({ listing, query }: Model): ReadonlyArray<Folder> {
  if (listing === null) return [];
  const wanted = query.trim().toLowerCase();
  const starts = ({ name }: Folder) =>
    name.toLowerCase().startsWith(wanted) ? 0 : 1;
  return listing.folders
    .filter(({ name }) => name.toLowerCase().includes(wanted))
    .sort(
      (a, b) =>
        starts(a) - starts(b) ||
        Number(b.kind !== null) - Number(a.kind !== null) ||
        a.name.localeCompare(b.name),
    );
}

/*
 * SQLite's OPFS pool keeps each file under its path written as a URI, so
 * `replica/todos·mac` is kept, and listed, as `/replica/todos%C2%B7mac`.
 * The pool's files are named as their users name them, so a name is read
 * back from the kept path, and a file is removed by every kept path that
 * reads back as it or as its journal.
 */

const JOURNAL = /-(journal|wal)$/;

export const pathOf = (file: string) => `/${file}`;

const readBack = (kept: string) => {
  try {
    return decodeURIComponent(kept);
  } catch {
    return kept;
  }
};

export const filesIn = (kept: ReadonlyArray<string>): ReadonlyArray<string> =>
  kept
    .map(readBack)
    .filter((path) => !JOURNAL.test(path))
    .map((path) => path.replace(/^\//, ''));

export const keptFor = (
  file: string,
  kept: ReadonlyArray<string>,
): ReadonlyArray<string> => {
  const path = pathOf(file);
  return kept.filter((each) => {
    const read = readBack(each);
    return (
      read === path ||
      (JOURNAL.test(read) && read.replace(JOURNAL, '') === path)
    );
  });
};

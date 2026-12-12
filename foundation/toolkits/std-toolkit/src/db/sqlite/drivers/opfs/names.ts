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

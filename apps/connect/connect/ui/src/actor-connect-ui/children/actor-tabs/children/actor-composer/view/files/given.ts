export interface GivenFiles {
  readonly files: ReadonlyArray<File>;
  readonly hasFolders: boolean;
}

const PASTED = /^image\.(\w+)$/;

const two = (part: number) => `${part}`.padStart(2, '0');

export const pastedName = (name: string, now: Date) => {
  const ending = PASTED.exec(name)?.[1];
  if (ending === undefined) return name;
  const day = [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())];
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map(two);
  return `Pasted ${day.join('-')} at ${time.join('.')}.${ending}`;
};

export const droppedIn = (data: DataTransfer): GivenFiles => {
  const items = [...data.items].filter(({ kind }) => kind === 'file');
  const isFolder = (item: DataTransferItem) =>
    item.webkitGetAsEntry()?.isDirectory === true;
  return {
    files: items.flatMap((item) => {
      const file = isFolder(item) ? null : item.getAsFile();
      return file === null ? [] : [file];
    }),
    hasFolders: items.some(isFolder),
  };
};

const isOnlyNames = (text: string, files: ReadonlyArray<File>) => {
  const names = files.map(({ name }) => name.normalize());
  return text
    .split(/[\r\n]+/)
    .filter((line) => line !== '')
    .every((line) => names.includes(line.normalize()));
};

export const pastedIn = (data: DataTransfer, now: Date): GivenFiles | null => {
  const files = [...data.files];
  if (files.length === 0 || !isOnlyNames(data.getData('text/plain'), files))
    return null;
  return {
    files: files.map(
      (file) =>
        new File([file], pastedName(file.name, now), { type: file.type }),
    ),
    hasFolders: false,
  };
};

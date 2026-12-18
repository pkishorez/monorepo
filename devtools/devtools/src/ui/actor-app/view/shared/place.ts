const partsOf = (folder: string) =>
  folder.split('/').filter((part) => part !== '');

export const folderName = (folder: string) => partsOf(folder).at(-1) ?? folder;

export const shortFolder = (folder: string) => {
  const parts = partsOf(folder);
  return parts.length > 3 ? `…/${parts.slice(-3).join('/')}` : folder;
};

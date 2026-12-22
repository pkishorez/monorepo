export const isWholePath = (folder: string) =>
  /^[/~].*[^/]/.test(folder.trim());

export const folderName = (folder: string) =>
  folder
    .trim()
    .split('/')
    .findLast((part) => part !== '') ?? '';

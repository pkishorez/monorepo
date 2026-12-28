import type { Page } from 'playwright-core';

const DOWNLOAD = /^https?:.*\/[0-9a-f]{64}/;

export const downloadsOf = (page: Page) => {
  const files: Array<string> = [];
  page.on('request', (request) => {
    if (DOWNLOAD.test(request.url())) files.push(request.url());
  });
  return files;
};

export const keptIn = (
  page: Page,
  folder: string,
): Promise<ReadonlyArray<string>> =>
  page.evaluate(async (folder) => {
    const files: Array<string> = [];
    const walk = async (
      inside: FileSystemDirectoryHandle,
      path: string,
    ): Promise<void> => {
      for await (const [name, one] of inside.entries()) {
        files.push(`${path}${decodeURIComponent(name)}`);
        if (one instanceof FileSystemDirectoryHandle)
          await walk(one, `${path}${name}/`);
      }
    };
    await walk(await navigator.storage.getDirectory(), 'files/');
    const databases = (await indexedDB.databases()).map(
      ({ name }) => name ?? '',
    );
    return [...files, ...databases, ...Object.keys(localStorage)].filter(
      (name) => name.includes(folder),
    );
  }, folder);

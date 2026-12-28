import type { Page } from 'playwright-core';
import type { Started } from '@kestack/workbench/scenario';

const DOWNLOAD = /^https?:.*\/[0-9a-f]{64}/;

export const downloadsOf = (page: Page) => {
  const files: Array<string> = [];
  page.on('request', (request) => {
    if (DOWNLOAD.test(request.url())) files.push(request.url());
  });
  return files;
};

export const cutOff = async (page: Page, { address }: Started) => {
  const refused: Array<string> = [];
  const isCloud = (url: URL) =>
    url.host === new URL(address ?? '').host ||
    url.pathname.startsWith('/cloud/');
  await page.route(isCloud, (route) => {
    refused.push(route.request().url());
    return route.abort('internetdisconnected');
  });
  await page.routeWebSocket(isCloud, (socket) => {
    refused.push(socket.url());
    return socket.close();
  });
  return refused;
};

export const keptFor = (page: Page, account: string) =>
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
  }, `account/${account}`);

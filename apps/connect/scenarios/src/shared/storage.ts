import type { Page } from 'playwright-core';
import type { Person } from './person.ts';

const DOWNLOAD = /\/[0-9a-f]{64}(?:[/?.]|$)/;

export const downloadsOn = (page: Page): ReadonlyArray<string> => {
  const files: Array<string> = [];
  page.on('request', (request) => {
    if (DOWNLOAD.test(request.url())) files.push(request.url());
  });
  return files;
};

const everythingKept = (page: Page) =>
  page.evaluate(async () => {
    const names: Array<string> = Object.keys(localStorage);
    for (const { name } of await indexedDB.databases()) names.push(name ?? '');
    const folders = [await navigator.storage.getDirectory()];
    for (const folder of folders)
      for await (const [name, entry] of folder.entries()) {
        names.push(decodeURIComponent(name));
        if (entry instanceof FileSystemDirectoryHandle) folders.push(entry);
      }
    return names;
  });

export const keptFor = async (page: Page, { account }: Person) =>
  (await everythingKept(page)).filter((name) =>
    name.includes(`account/${account}/`),
  );

export const keptForAnyone = async (page: Page) =>
  (await everythingKept(page)).filter((name) => name.includes('account/'));

const changeSavedConnect = (page: Page, change: 'remove' | 'damage') =>
  page.evaluate(async (change) => {
    const folder = await (
      await navigator.storage.getDirectory()
    ).getDirectoryHandle('kestack-downloads');
    for await (const [name, entry] of folder.entries()) {
      if (!decodeURIComponent(name).includes('/connect-ui/')) continue;
      if (change === 'remove') return folder.removeEntry(name);
      if (!(entry instanceof FileSystemFileHandle)) continue;
      const file = await entry.createWritable();
      await file.write('damaged');
      return file.close();
    }
    throw new Error('Connect is not saved on this device.');
  }, change);

export const removeSavedConnect = (page: Page) =>
  changeSavedConnect(page, 'remove');

export const damageSavedConnect = (page: Page) =>
  changeSavedConnect(page, 'damage');

import { safeName } from './safe-name.ts';

const LONGEST_FOLDER = 200;

const FILE_ID = /^[A-Za-z0-9_-]{1,64}$/;

export const isFileId = (fileId: string) => FILE_ID.test(fileId);

export const folderNameFor = (chatId: string) =>
  encodeURIComponent(chatId.toWellFormed()).replaceAll('.', '%2E');

export const isChatId = (chatId: string) =>
  chatId !== '' && folderNameFor(chatId).length <= LONGEST_FOLDER;

export const aboutIn = (folder: string) => `${folder}/.about.json`;

export const fileIn = (folder: string, name: string) =>
  `${folder}/${safeName(name)}`;

import { Schema } from 'effect';
import { FileId } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { safeName } from './safe-name.ts';

const LONGEST_FOLDER = 200;

const PLAIN = /^[a-z0-9_-]$/;

export const isFileId = Schema.is(FileId);

export const folderNameFor = (chatId: string) =>
  Array.from(new TextEncoder().encode(chatId), (byte) => {
    const letter = String.fromCharCode(byte);
    return PLAIN.test(letter)
      ? letter
      : `%${byte.toString(16).padStart(2, '0')}`;
  }).join('');

export const isChatId = (chatId: string) =>
  chatId !== '' && folderNameFor(chatId).length <= LONGEST_FOLDER;

export const aboutIn = (folder: string) => `${folder}/.about.json`;

export const fileIn = (folder: string, name: string) =>
  `${folder}/${safeName(name)}`;

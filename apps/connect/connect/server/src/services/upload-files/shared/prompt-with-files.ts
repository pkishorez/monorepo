import { FILES_IN_PROMPT } from '../contract/index.ts';

export const promptWithFiles = (text: string, paths: ReadonlyArray<string>) =>
  paths.length === 0
    ? text
    : [text, [FILES_IN_PROMPT, ...paths.map((path) => `- ${path}`)].join('\n')]
        .filter((part) => part !== '')
        .join('\n\n');

const HEADER = 'Files I added to this message, on this computer:';

export const promptWithFiles = (text: string, paths: ReadonlyArray<string>) =>
  paths.length === 0
    ? text
    : [text, [HEADER, ...paths.map((path) => `- ${path}`)].join('\n')]
        .filter((part) => part !== '')
        .join('\n\n');

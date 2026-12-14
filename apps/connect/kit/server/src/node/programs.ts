import { accessSync, constants, statSync } from 'node:fs';
import { delimiter, join } from 'node:path';

const WINDOWS_ENDINGS = '.EXE;.CMD;.BAT;.COM';

const runs = (file: string) => {
  try {
    accessSync(file, constants.X_OK);
    return statSync(file).isFile();
  } catch {
    return false;
  }
};

export const isInstalled = (
  program: string,
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
): boolean => {
  const endings =
    platform === 'win32'
      ? ['', ...(env['PATHEXT'] ?? WINDOWS_ENDINGS).split(';')]
      : [''];
  return (env['PATH'] ?? env['Path'] ?? '')
    .split(delimiter)
    .filter((folder) => folder !== '')
    .some((folder) =>
      endings.some((ending) => runs(join(folder, `${program}${ending}`))),
    );
};

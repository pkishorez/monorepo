import { JOIN_PAGE } from '../../chromium/contract/index.js';

export const PROGRAM = `
import { pathToFileURL } from 'node:url';
const saying = (error) => error instanceof Error ? error.message : String(error);
const end = (problem) => process.send({ _tag: 'Ended', problem }, () => process.exit());
process.on('disconnect', () => process.exit());
const unwaited = (error) => end('A step that was not awaited failed: ' + saying(error));
process.on('unhandledRejection', unwaited).on('uncaughtException', unwaited);
${JOIN_PAGE}
const asks = new Map();
let last = 0;
const ask = (call) => new Promise((resolve, reject) => {
  const id = ++last;
  asks.set(id, { resolve, reject });
  process.send({ _tag: 'Asked', id, call });
});
const answered = ({ id, answer, problem }) => {
  const { resolve, reject } = asks.get(id);
  asks.delete(id);
  if (problem === undefined) resolve(answer);
  else reject(new Error(problem));
};
process.once('message', async ({ playwright, file, folder, pictures }) => {
  process.on('message', answered);
  try {
    const { chromium } = await import(playwright);
    const { default: scenario } = await import(pathToFileURL(file).href);
    await scenario.playOn({
      folder,
      pictures,
      ask,
      join: (browser) => joinPage(chromium, browser),
    });
    end(null);
  } catch (error) {
    end(saying(error));
  }
});
`;

export const LIST = `
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const [folder] = process.argv.slice(1);
const files = readdirSync(folder).filter((file) => file.endsWith('.ts')).toSorted();
const named = await Promise.all(
  files.map(async (file) => {
    const { default: scenario } = await import(pathToFileURL(join(folder, file)).href);
    if (typeof scenario?.playOn !== 'function')
      throw new Error(file + ' has no scenario() as its default export.');
    return { id: file.slice(0, -3), name: scenario.name };
  }),
).catch((error) => {
  const lines = (error?.stack ?? String(error)).split('\\n');
  process.stderr.write(lines.filter((line) => !line.includes('node:internal')).join('\\n'));
  process.exit(1);
});
process.stdout.write(JSON.stringify(named));
`;

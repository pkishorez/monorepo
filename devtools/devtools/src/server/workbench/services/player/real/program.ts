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
process.once('message', async ({ playwright, file, scenario: id, pictures }) => {
  process.on('message', answered);
  try {
    const { chromium } = await import(playwright);
    const { default: sections } = await import(pathToFileURL(file).href);
    const scenarios = Object.values(sections).map(({ scenarios }) => scenarios);
    await Object.assign({}, ...scenarios)[id].playOn({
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
import { pathToFileURL } from 'node:url';
const [file] = process.argv.slice(1);
const listed = async () => {
  const { default: sections } = await import(pathToFileURL(file).href);
  return Object.entries(sections).flatMap(([id, { name, about, scenarios }]) =>
    Object.entries(scenarios).map(([scenario, { name: title }]) => ({
      id: scenario,
      name: title,
      section: { id, name, about },
    })),
  );
};
await listed().then(
  (all) => process.stdout.write(JSON.stringify(all)),
  (error) => {
    const lines = (error?.stack ?? String(error)).split('\\n');
    process.stderr.write(lines.filter((line) => !line.includes('node:internal')).join('\\n'));
    process.exitCode = 1;
  },
);
`;

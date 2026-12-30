import { JOIN_PAGE } from '../../playwright/contract/index.js';

export const PROGRAM = `
import { pathToFileURL } from 'node:url';
const saying = (error) => error instanceof Error ? error.message : String(error);
const end = (problem, given = null) => process.send({ _tag: 'Ended', problem, given }, () => process.exit());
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
process.once('message', async ({ playwright, file, part, given, pictures }) => {
  process.on('message', answered);
  try {
    const engines = await import(playwright);
    const { default: sections } = await import(pathToFileURL(file).href);
    const scenarios = Object.assign({}, ...Object.values(sections).map(({ scenarios }) => scenarios));
    const played = part._tag === 'Scenario'
      ? scenarios[part.id]
      : Object.values(scenarios).flatMap(({ setups }) => setups).find(({ id }) => id === part.id);
    const answer = await played.playOn({
      pictures,
      ask,
      join: (browser) => joinPage(engines, browser),
    }, given);
    end(null, answer ?? null);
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
    Object.entries(scenarios).map(([scenario, { name: title, about: proves, setups, isAlone }]) => ({
      id: scenario,
      name: title,
      about: proves,
      section: { id, name, about },
      setups: setups.map(({ id, name }) => ({ id, name })),
      isAlone,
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

import { JOIN_PAGE } from '../contract/index.js';

export const RUNNER = `
const LONGEST_ANSWER = 20000;
const AsyncFunction = (async () => {}).constructor;
const written = (value) => {
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2) ?? 'undefined';
  return text.length > LONGEST_ANSWER
    ? text.slice(0, LONGEST_ANSWER) + '\\n[cut at ' + LONGEST_ANSWER + ' characters]'
    : text;
};
const saying = (error) => error instanceof Error ? error.message : String(error);
const unwaited = (error) =>
  process.send({ problem: 'A step that was not awaited failed: ' + saying(error) });
process.on('disconnect', () => process.exit());
process.on('unhandledRejection', unwaited).on('uncaughtException', unwaited);
${JOIN_PAGE}process.once('message', async ({ playwright, at, code }) => {
  try {
    const { chromium } = await import(playwright);
    const page = await joinPage(chromium, at);
    const answer = written(await new AsyncFunction('page', code)(page));
    setImmediate(() => process.send({ answer }));
  } catch (error) {
    process.send({ problem: saying(error) });
  }
});
`;

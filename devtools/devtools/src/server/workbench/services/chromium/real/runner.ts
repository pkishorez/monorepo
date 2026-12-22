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
const idOf = async (page) => {
  const session = await page.context().newCDPSession(page);
  const { targetInfo } = await session.send('Target.getTargetInfo');
  await session.detach();
  return targetInfo.targetId;
};
const pageNamed = async (browser, target) => {
  for (const page of browser.contexts().flatMap((context) => context.pages()))
    if ((await idOf(page)) === target) return page;
  throw new Error('Its page was closed.');
};
process.once('message', async ({ playwright, address, target, code }) => {
  try {
    const { chromium } = await import(playwright);
    const page = await pageNamed(await chromium.connectOverCDP(address), target);
    const answer = written(await new AsyncFunction('page', code)(page));
    setImmediate(() => process.send({ answer }));
  } catch (error) {
    process.send({ problem: saying(error) });
  }
});
`;

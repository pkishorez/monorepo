export const JOIN_PAGE = `
const idOf = async (page) => {
  const session = await page.context().newCDPSession(page);
  const { targetInfo } = await session.send('Target.getTargetInfo');
  await session.detach();
  return targetInfo.targetId;
};
const joinPage = async (chromium, { endpoint, target }) => {
  const browser = await chromium.connectOverCDP(endpoint);
  for (const page of browser.contexts().flatMap((context) => context.pages()))
    if ((await idOf(page)) === target) return page;
  throw new Error('Its page was closed.');
};
`;

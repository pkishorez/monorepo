export const JOIN_PAGE = `
const isWindow = async (context, window) => {
  const marks = await context.cookies(window).catch(() => []);
  return marks.length > 0;
};
const joinPage = async (playwright, { engine, endpoint, window }) => {
  const browser = await playwright[engine].connect(endpoint);
  for (const context of browser.contexts())
    if (await isWindow(context, window)) {
      const page = context.pages().at(-1);
      if (page !== undefined) return page;
    }
  throw new Error('It has no page open.');
};
`;

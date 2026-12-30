export const JOIN_PAGE = `
const joinPage = async (playwright, { engine, endpoint }) => {
  const browser = await playwright[engine].connect(endpoint);
  const page = browser.contexts().flatMap((context) => context.pages()).at(-1);
  if (page === undefined) throw new Error('It has no page open.');
  return page;
};
`;

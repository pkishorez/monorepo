export const messageOf = (cause: unknown): string => {
  if (!(cause instanceof Error)) return String(cause);
  return cause.cause === undefined
    ? cause.message
    : `${cause.message}: ${messageOf(cause.cause)}`;
};

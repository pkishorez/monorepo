const MINUTE = 60;

export const elapsed = (since: number, now: number) => {
  const seconds = Math.max(0, Math.floor((now - since) / 1000));
  return seconds < MINUTE
    ? `${seconds}s`
    : `${Math.floor(seconds / MINUTE)}m ${seconds % MINUTE}s`;
};

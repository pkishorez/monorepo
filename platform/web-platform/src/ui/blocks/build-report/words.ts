const SECOND = 1000;
const MINUTE = 60 * SECOND;
const KILOBYTE = 1000;
const MEGABYTE = 1000 * KILOBYTE;

export const duration = (millis: number) => {
  if (millis < MINUTE) return `${(millis / SECOND).toFixed(1)}s`;
  const seconds = Math.round(millis / SECOND);
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
};

export const fileSize = (bytes: number) =>
  bytes < MEGABYTE
    ? `${Math.round(bytes / KILOBYTE)} KB`
    : `${(bytes / MEGABYTE).toFixed(1)} MB`;

export const sizeChange = (now: number, before: number | undefined) => {
  if (before === undefined) return 'Size';
  const change = now - before;
  if (Math.abs(change) < KILOBYTE) return 'Same size';
  return `${change > 0 ? '+' : '−'}${fileSize(Math.abs(change))}`;
};

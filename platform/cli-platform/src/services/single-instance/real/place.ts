import { createHash } from 'node:crypto';

const LONGEST = 90;

export const socketPathOf = (path: string) =>
  Buffer.byteLength(path) <= LONGEST
    ? path
    : `/tmp/kestack-${createHash('sha256').update(path).digest('hex').slice(0, 32)}.sock`;

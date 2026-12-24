import type { DatabaseError } from '@kestack/std-toolkit/db';

export const because =
  (reason: DatabaseError['reason']['_tag']) => (error: DatabaseError) =>
    error.reason._tag === reason;

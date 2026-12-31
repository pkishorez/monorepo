import type { Topic } from '../../shared/story/index.ts';
import { accessPatterns } from './topics/access-patterns/index.ts';
import { anyDatabase } from './topics/any-database/index.ts';
import { breakingChanges } from './topics/breaking-changes/index.ts';
import { changes } from './topics/changes/index.ts';
import { entities } from './topics/entities/index.ts';
import { inShort } from './topics/in-short/index.ts';
import { mistakes } from './topics/mistakes/index.ts';
import { theCatch } from './topics/the-catch/index.ts';

export const bigPicture: readonly Topic[] = [
  entities,
  changes,
  accessPatterns,
  mistakes,
  breakingChanges,
  anyDatabase,
  theCatch,
  inShort,
];

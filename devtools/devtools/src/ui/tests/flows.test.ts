import { join } from 'node:path';
import { flowTests } from '@kestack/devtools-kabuki/fake-tests';
import { world } from '../world.js';

flowTests(join(import.meta.dirname, '../../../fake'), world, {
  sizes: ['desktop'],
});

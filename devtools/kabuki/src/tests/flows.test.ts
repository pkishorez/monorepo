import { join } from 'node:path';
import { flowTests } from '../fake-tests/index.ts';
import { world } from '../world.ts';

flowTests(join(import.meta.dirname, '../../fake'), world);

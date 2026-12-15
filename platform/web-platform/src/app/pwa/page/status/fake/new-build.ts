import { newBuildFake } from '@kestack/kabuki/pwa/fake';
import { outdatedOver } from './layer.ts';

/**
 * The New build fake.
 *
 * Its Layer gives std-toolkit's `OnOutdated`.
 */
export const newBuild = newBuildFake(outdatedOver);

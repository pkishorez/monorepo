import { describe, expect, it } from 'vitest';
import { checkAbout, compatibilityMessage } from '../index.ts';

describe('a caller built with revision 4', () => {
  it.each([
    [3, 'Cloud must be updated: it is at revision 3, and Launcher needs 4'],
    [4, 'Launcher is compatible with Cloud'],
    [9, 'Launcher is compatible with Cloud'],
  ])('and Cloud is at %s', (revision, message) => {
    const about = { name: 'Cloud', description: '', revision, minRevision: 1 };
    expect(compatibilityMessage('Launcher', checkAbout(4)(about))).toBe(
      message,
    );
  });
});

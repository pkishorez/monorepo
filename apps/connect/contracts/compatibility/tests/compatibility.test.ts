import { expect, it } from 'vitest';
import { checkAbout, compatibilityMessage } from '../index.ts';

const REVISIONS = [1, 2, 3];

const WORKS = 'Launcher is compatible with Cloud';

it('says that only a Cloud behind the Launcher must be updated', () => {
  for (const caller of REVISIONS)
    for (const provider of REVISIONS) {
      const about = {
        name: 'Cloud',
        description: '',
        revision: provider,
        minRevision: 1,
      };
      expect(
        compatibilityMessage('Launcher', checkAbout(caller)(about)),
        `a Launcher built with ${caller}, and Cloud at ${provider}`,
      ).toBe(
        provider >= caller
          ? WORKS
          : `Cloud must be updated: it is at revision ${provider}, and Launcher needs ${caller}`,
      );
    }
});

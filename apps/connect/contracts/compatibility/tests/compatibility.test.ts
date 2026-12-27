import { expect, it } from 'vitest';
import { checkAbout, compatibilityMessage } from '../index.ts';

const REVISIONS = [1, 2, 3];

const WORKS = 'Launcher is compatible with Cloud';

it.each(
  REVISIONS.flatMap((caller) =>
    REVISIONS.map((provider) => ({
      caller,
      provider,
      message:
        provider >= caller
          ? WORKS
          : `Cloud must be updated: it is at revision ${provider}, and Launcher needs ${caller}`,
    })),
  ),
)(
  'a Launcher built with $caller, and Cloud at $provider: only a Cloud behind it must be updated',
  ({ caller, provider, message }) => {
    const about = {
      name: 'Cloud',
      description: '',
      revision: provider,
      minRevision: 1,
    };
    expect(compatibilityMessage('Launcher', checkAbout(caller)(about))).toBe(
      message,
    );
  },
);

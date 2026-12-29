import { describe, expect, it } from 'vitest';
import { approving } from '../approving/approving.ts';

const ada = { id: 'a', email: 'ada@acme.dev', name: 'Ada', image: null };
const grace = { id: 'g', email: 'grace@acme.dev', name: 'Grace', image: null };
const both = { accounts: [ada, grace], active: 'g', chosen: null };

describe('approving', () => {
  it('is the Account picked, else the one hinted in any case, else the Active one', () => {
    expect(approving(both)).toEqual({ chosen: grace, missing: undefined });
    expect(approving(both, 'ADA@acme.dev').chosen).toBe(ada);
    expect(approving({ ...both, chosen: 'g' }, 'ada@acme.dev').chosen).toBe(
      grace,
    );
  });

  it('names a hinted Account that is not signed in here, until another is chosen instead', () => {
    expect(approving(both, 'linus@acme.dev')).toEqual({
      chosen: grace,
      missing: 'linus@acme.dev',
    });
    expect(
      approving({ ...both, overrode: true }, 'linus@acme.dev').missing,
    ).toBeUndefined();
  });
});

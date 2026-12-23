import { expect, it } from 'vitest';
import { computerName, ownFolder } from '../place.ts';

it('uses the usual folder and name unless a folder is given', () => {
  expect(ownFolder(undefined, 'staging')).toBeUndefined();
  expect(computerName(undefined)).not.toContain('(');
});

it('keeps a separate Connect for each environment in a given folder', () => {
  expect(ownFolder('/work-connect', 'staging')).toBe('/work-connect/staging');
  expect(computerName('/work-connect')).toMatch(/ \(work-connect\)$/);
});

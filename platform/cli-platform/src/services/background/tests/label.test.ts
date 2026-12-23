import { expect, it } from 'vitest';
import { labelFor } from '../real/index.ts';

it('gives a program in a folder of its own a name of its own', () => {
  const connect = { app: 'connect', environment: 'production' };
  const usual = labelFor({ ...connect, folder: undefined });
  const work = labelFor({ ...connect, folder: '/work' });
  expect(usual).toBe('kestack-connect-production');
  expect(work).toMatch(/^kestack-connect-production-[0-9a-f]{8}$/);
  expect(labelFor({ ...connect, folder: '/home' })).not.toBe(work);
  expect(labelFor({ ...connect, folder: '/work' })).toBe(work);
});

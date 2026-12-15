import { describe, expect, it } from 'vitest';
import { AUTH_API_PATH, PAGES_API_PATH } from '../../shared/index.ts';
import { WORKER_PATHS } from '../vite.ts';

describe('the pages plugin in vite dev', () => {
  it('leaves Better Auth and the Pages API to the Worker', () => {
    expect(WORKER_PATHS).toEqual(
      expect.arrayContaining([AUTH_API_PATH, PAGES_API_PATH]),
    );
  });
});

import { expect, it } from 'vitest';
import { DEVICE, HANDSHAKE } from '../index.ts';

it('never moves what a device keeps, nor the door the Cloud UI opens', () => {
  expect(DEVICE).toEqual({
    storage: 'connect',
    group: 'account',
    filesOfApps: 'wanted-files',
  });
  expect(HANDSHAKE).toBe('showConnectUi');
});

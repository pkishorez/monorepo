import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { showConnectUi } from '../connect-ui.tsx';

beforeAll(() =>
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  })),
);

let hide = () => {};

afterEach(() => hide());

it('tells the Cloud UI when it cannot start', async () => {
  const broken = vi.fn();
  const unusable = {} as MessagePort;
  hide = showConnectUi(document.createElement('div'), unusable, broken);
  await vi.waitFor(() => expect(broken).toHaveBeenCalled(), {
    timeout: 15_000,
  });
}, 20_000);

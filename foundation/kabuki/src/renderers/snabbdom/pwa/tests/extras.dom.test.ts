import { afterEach, describe, expect, it, vi } from 'vitest';
import { View, h, mount } from '../../view/public.ts';
import type { Mounted } from '../../view/types.ts';
import { pwaTags, readInstall, readStoragePersistence } from '../public.ts';

let mounted: Mounted | undefined;
const host = document.createElement('div');

afterEach(() => {
  mounted?.unmount();
  vi.unstubAllGlobals();
});

describe('in a browser', () => {
  it('asks whether storage is kept, and draws what `persist` answers', async () => {
    let kept = false;
    vi.stubGlobal('navigator', {
      storage: {
        persisted: async () => kept,
        persist: async () => (kept = true),
      },
    });
    mounted = mount(
      host,
      View.part((self) => {
        const { persisted, persist } = readStoragePersistence(self);
        return h('button', { on: { click: () => void persist() } }, [
          `${readInstall(self).state._tag} ${String(persisted)}`,
        ]);
      }),
    );
    expect(host.textContent).toBe('Unsupported null');
    await vi.waitFor(() => expect(host.textContent).toMatch(/ false$/));
    host.querySelector('button')!.click();
    await vi.waitFor(() => expect(host.textContent).toMatch(/ true$/));
  });

  it('writes the head tags as vnodes', () => {
    for (const tag of pwaTags()) expect(['meta', 'link']).toContain(tag.sel);
  });
});

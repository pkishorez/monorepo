import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({ ShareMenu: class {} }));

describe('the desktop Share plugin', () => {
  it('runs on macOS only, sharing the words and the link apart', async () => {
    const { default: plugin, sharingItem } = await import('../desktop.ts');
    expect(plugin.os).toEqual(['macos']);
    expect(
      sharingItem({ title: 'Hybrid', text: 'One app', url: 'https://x.app' }),
    ).toEqual({ texts: ['Hybrid\nOne app'], urls: ['https://x.app'] });
    expect(sharingItem({ url: 'https://x.app' })).toEqual({
      urls: ['https://x.app'],
    });
  });
});

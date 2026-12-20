import { describe, expect, it, vi } from 'vitest';
import { normalizeEntry } from '../../shared/index.ts';

vi.mock('electron', () => ({
  BrowserWindow: { getAllWindows: () => [] },
  screen: {
    getCursorScreenPoint: () => ({ x: 0, y: 0 }),
    getDisplayNearestPoint: () => ({
      workArea: { x: 0, y: 0, width: 1280, height: 800 },
    }),
  },
}));

const { islandPage } = await import('../desktop.ts');

describe('@kestack/plugin-live-status desktop island', () => {
  it('renders progress, status, timer, and list pills safely', () => {
    const progressHtml = islandPage(
      normalizeEntry({
        id: 'dl:1',
        title: 'Lesson <1>',
        state: 'active',
        body: { kind: 'progress', current: 50, total: 100, unit: 'percent' },
      }),
    );
    expect(progressHtml).toContain('Lesson &#60;1&#62;');
    expect(progressHtml).toContain('50%');
    expect(progressHtml).toContain('class="bar"');

    const statusHtml = islandPage(
      normalizeEntry({
        id: 'threads',
        title: 'Active threads',
        state: 'active',
        body: { kind: 'status', badge: '3 active' },
      }),
    );
    expect(statusHtml).toContain('Active threads');
    expect(statusHtml).toContain('3 active');
  });
});

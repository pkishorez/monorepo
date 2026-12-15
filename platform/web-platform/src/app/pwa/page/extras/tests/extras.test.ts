import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { InstallPrompt, OfflineIndicator } from '../index.js';

const ssr = (component: () => ReturnType<typeof createElement> | string) =>
  renderToString(createElement(component));

describe('extras during SSR', () => {
  it('InstallPrompt renders nothing while Unsupported', () => {
    expect(ssr(() => createElement(InstallPrompt))).toBe('');
  });

  it('OfflineIndicator renders an empty live region while online', () => {
    const html = ssr(() => createElement(OfflineIndicator));
    expect(html).toContain('role="status"');
    expect(html).not.toContain('offline');
    expect(html).toContain('z-60');
  });
});

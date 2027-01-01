import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTheme } from '../react.tsx';
import type { ThemeState } from '../react.tsx';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let host: HTMLDivElement;
let root: Root;

const start = (theme: ReturnType<typeof createTheme>) => {
  const html = renderToStaticMarkup(<theme.Script />);
  const source = /<script>([\s\S]*)<\/script>/.exec(html)![1]!;
  window.eval(source.replaceAll('&quot;', '"'));
};

const watch = (theme: ReturnType<typeof createTheme>) => {
  const seen: { current?: ThemeState } = {};
  function Probe() {
    seen.current = theme.useTheme();
    return null;
  }
  act(() => root.render(<Probe />));
  return seen;
};

beforeEach(() => {
  document.cookie = 'kui-theme=; Max-Age=0; Path=/';
  document.documentElement.removeAttribute('data-ui-theme');
  document.head.innerHTML = '';
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  window.dispatchEvent(new Event('ui-theme:stop'));
});

describe('Script', () => {
  it('draws the default theme color and the runtime', () => {
    const html = renderToStaticMarkup(
      <>{createTheme({ defaultTheme: 'dark' }).Script()}</>,
    );
    expect(html).toContain('<meta name="theme-color"');
    expect(html).toContain('<script>');
  });
});

describe('useTheme', () => {
  it('reads the theme the runtime put on <html>', () => {
    document.cookie = 'kui-theme=dark; Path=/';
    const theme = createTheme();
    start(theme);
    const seen = watch(theme);
    expect(seen.current?.theme).toBe('dark');
    expect(seen.current?.scheme).toBe('dark');
  });

  it('is the default until the runtime has run', () => {
    const seen = watch(createTheme({ defaultTheme: 'paper' }));
    expect(seen.current?.theme).toBe('paper');
  });

  it('switches through the runtime, which keeps the pick', async () => {
    const theme = createTheme({ defaultTheme: 'light' });
    start(theme);
    const seen = watch(theme);
    await act(async () => seen.current?.setTheme('paper'));
    expect(seen.current?.theme).toBe('paper');
    expect(document.cookie).toContain('kui-theme=paper');
  });

  it('shows the default for a kept theme the app does not offer', () => {
    document.cookie = 'kui-theme=paper; Path=/';
    const theme = createTheme({ themes: ['light', 'dark'] });
    start(theme);
    expect(watch(theme).current?.theme).toBe('light');
  });

  it('follows a pick made outside React', async () => {
    const theme = createTheme();
    start(theme);
    const seen = watch(theme);
    document.cookie = 'kui-theme=paper; Path=/';
    await act(async () => window.dispatchEvent(new Event('focus')));
    expect(seen.current?.theme).toBe('paper');
  });
});

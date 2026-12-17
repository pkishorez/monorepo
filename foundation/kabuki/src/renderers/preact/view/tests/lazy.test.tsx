/* @jsxImportSource preact */
import { Component, hydrate, render } from 'preact';
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { act } from 'preact/test-utils';
import { renderToString, renderToStringAsync } from 'preact-render-to-string';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { registry } from '../../../../shared/app/registry.ts';
import { Header, List } from '../../../tests/fixture/actors.ts';
import { drew, sendTo } from '../../../tests/fixture/seen.ts';
import { View } from '../public.ts';
import type { ViewOf } from '../types.ts';

let host: HTMLDivElement;

beforeEach(() => {
  registry.clear();
  host = document.createElement('div');
  document.body.append(host);
});

afterEach(async () => {
  await act(() => render(null, host));
  host.remove();
});

const settle = (work: () => unknown) =>
  act(async () => {
    work();
    await new Promise((done) => setTimeout(done, 0));
  });

let mounted = 0;
const Loaded = View.make(Header, (self) => {
  drew(self);
  const [first] = useState(() => ++mounted);
  return (
    <h1>
      {first}:{self.model.clicks}
    </h1>
  );
});

const gated = () => {
  const waiting: Array<{
    readonly open: () => void;
    readonly fail: () => void;
  }> = [];
  const load = vi.fn(
    () =>
      new Promise<{ readonly default: ViewOf<typeof Header> }>((open, fail) =>
        waiting.push({
          open: () => open({ default: Loaded }),
          fail: () => fail(new Error('offline')),
        }),
      ),
  );
  return { load, waiting };
};

const pageOf = (HeaderView: ViewOf<typeof Header>) =>
  View.make(List, (self) => {
    drew(self);
    return (
      <main>
        <p>{self.model.title}</p>
        <HeaderView instance={self.children.header} />
      </main>
    );
  });

describe('a lazy View', () => {
  it('keeps its DOM and its hook state when its parent is drawn again once it has loaded', async () => {
    const { load, waiting } = gated();
    const App = View.app(pageOf(View.lazy(Header, load)));
    await act(() => render(<App fallback="loading" />, host));
    expect(host.textContent).toBe('loading');
    await settle(() => waiting[0]!.open());
    const drawn = host.querySelector('h1')!;
    const text = drawn.textContent;
    await act(() => sendTo('List', { _tag: 'Retitled', title: 'Renamed' }));
    expect(host.querySelector('p')!.textContent).toBe('Renamed');
    expect(host.querySelector('h1')).toBe(drawn);
    expect(drawn.textContent).toBe(text);
  });

  it('hydrated before its code is there, keeps what the server drew and takes it over once loaded', async () => {
    const Served = View.app(pageOf(Loaded));
    host.innerHTML = renderToString(<Served />);
    const drawn = host.querySelector('h1')!;
    const { load, waiting } = gated();
    const App = View.app(pageOf(View.lazy(Header, load)), { name: 'late' });
    await act(() => hydrate(<App fallback="loading" />, host));
    expect(host.querySelector('h1')).toBe(drawn);
    expect(host.textContent).not.toContain('loading');
    await settle(() => waiting[0]!.open());
    await act(() => sendTo('List/header', { _tag: 'Clicked' }));
    expect(host.querySelector('h1')).toBe(drawn);
    expect(drawn.textContent).toMatch(/:1$/);
  });

  it('that fails to load throws to the nearest error boundary, and loads again when drawn again', async () => {
    class Caught extends Component<
      { readonly children: ComponentChildren },
      { readonly error?: Error }
    > {
      override state: { readonly error?: Error } = {};
      static override getDerivedStateFromError(error: Error) {
        return { error };
      }
      override render() {
        const { error } = this.state;
        return error ? (
          <button
            type="button"
            onClick={() => this.setState({ error: undefined! })}
          >
            {error.message}
          </button>
        ) : (
          this.props.children
        );
      }
    }
    const { load, waiting } = gated();
    const App = View.app(View.lazy(Header, load));
    await act(() =>
      render(
        <Caught>
          <App fallback="loading" />
        </Caught>,
        host,
      ),
    );
    expect(host.textContent).toBe('loading');
    await settle(() => waiting[0]!.fail());
    expect(host.textContent).toBe('offline');
    await act(() => host.querySelector('button')!.click());
    expect(host.textContent).toBe('loading');
    await settle(() => waiting[1]!.open());
    expect(host.querySelector('h1')).not.toBeNull();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('is waited for by `renderToStringAsync`, and told of', async () => {
    const App = View.app(
      pageOf(
        View.lazy(Header, async () => ({ default: Loaded }), { id: 'header' }),
      ),
    );
    const used = new Set<string | undefined>();
    const served = await renderToStringAsync(
      <App onLazyView={({ id }) => used.add(id)} />,
    );
    expect(served).toContain('<h1>');
    expect([...used]).toEqual(['header']);
  });
});

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Schema } from 'effect';
import { expect, it } from 'vitest';
import { Actor, Runtime } from '../../../../core/index.ts';
import { Greeting } from '../../../tests/fixture/actors.ts';
import { Kabuki, View, useChild } from '../public.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const Page = Actor.define('Page', { model: { title: Schema.String } }).build({
  init: () => ({ model: { title: 'page' } }),
  children: { greeting: Actor.child(Greeting) },
});

const PageView = View.make(Page, (self) => {
  const hello = useChild(self.children.greeting, (child) => child.data.hello);
  return <p>{`${hello?.status}:${String(hello?.value)}`}</p>;
});

it('a View reads a Child’s data with `useChild`', async () => {
  const runtime = Runtime.make(Page);
  const host = document.createElement('div');
  const root = createRoot(host);
  await act(async () => root.render(<Kabuki of={runtime} view={PageView} />));
  expect(host.textContent).toBe('ready:hello a');
  act(() => root.unmount());
  await runtime.dispose();
});

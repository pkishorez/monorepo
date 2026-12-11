// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root as ReactRoot } from 'react-dom/client';
import { Effect, Schema } from 'effect';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Actor, Runtime, Snapshot } from '../../core/index.ts';
import { Kabuki, View, useChild } from '../public.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/* A View draws its Instance's data beside its Model, State and Props. */

let host: HTMLDivElement;
let root: ReactRoot;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

/** Greets whoever the Model names, at once, but never `slow`. */
const Greeting = Actor.define('Greeting', {
  model: { name: Schema.String },
  message: { Named: { name: Schema.String } },
  data: { hello: { schema: Schema.String } },
}).build({
  init: () => ({ model: { name: 'a' } }),
  on: { Named: ({ name }) => ({ model: { name } }) },
  data: {
    hello: {
      args: ({ model }) => model.name,
      read: ({ args, set }) =>
        args === 'slow' ? Effect.never : set(`hello ${args}`),
    },
  },
});

let renders = 0;
const GreetingView = View.make(Greeting, (self) => {
  renders++;
  const { status, value } = self.data.hello;
  return (
    <p>
      {status}:{String(value)}
    </p>
  );
});

const Page = Actor.define('Page', {}).build({
  children: { greeting: Actor.child(Greeting) },
});

const PageView = View.make(Page, (self) => {
  const hello = useChild(self.children.greeting, (child) => child.data.hello);
  return <p>{`${hello?.status}:${String(hello?.value)}`}</p>;
});

describe('a View', () => {
  it('draws each data entry as its status and value, and a value set with the Message that asked for it in one render', async () => {
    renders = 0;
    const runtime = Runtime.make(Greeting);
    await act(async () =>
      root.render(<Kabuki of={runtime} view={GreetingView} />),
    );
    expect(host.textContent).toBe('ready:hello a');
    const before = renders;
    await act(async () => {
      runtime.root.send({ _tag: 'Named', name: 'b' });
    });
    expect(host.textContent).toBe('ready:hello b');
    expect(renders).toBe(before + 1);
    await act(async () => {
      runtime.root.send({ _tag: 'Named', name: 'slow' });
    });
    expect(host.textContent).toBe('changing:hello b');
    await runtime.dispose();
  });

  it('draws a Snapshot’s data as it is: before any read, initial', async () => {
    await act(async () =>
      root.render(<Kabuki of={Snapshot.init(Greeting)} view={GreetingView} />),
    );
    expect(host.textContent).toBe('initial:null');
  });

  it('reads a Child’s data with `useChild`', async () => {
    const runtime = Runtime.make(Page);
    await act(async () => root.render(<Kabuki of={runtime} view={PageView} />));
    expect(host.textContent).toBe('ready:hello a');
    await runtime.dispose();
  });
});

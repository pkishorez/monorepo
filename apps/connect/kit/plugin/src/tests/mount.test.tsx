import { Context, Effect, Layer, Schema } from 'effect';
import { expect, it, vi } from 'vitest';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Plugin, Transport, Transports } from '../ui.ts';
import { fakeHost } from '@kestack/connect-plugin-ui/testing';
import { NotesPlugin } from './fixture.ts';
import './media.ts';

class Greeting extends Context.Service<Greeting, string>()(
  'Test/service/Greeting',
) {}

const GreeterShape = Actor.define('Greeter', {
  requires: [Transport, Greeting],
  model: {},
  data: { said: { schema: Schema.NullOr(Schema.String), initial: null } },
  message: {},
});

const Greeter = GreeterShape.build({
  init: () => ({ model: {} }),
  on: {},
  data: { said: { read: ({ set }) => Effect.flatMap(Greeting, set) } },
});

const GreeterView = View.make(Greeter, (self) => (
  <p>{self.data.said.value ?? 'nothing yet'}</p>
));

it('mounts a UI that needs its own services beside the Transport', async () => {
  const page = Plugin.ui(NotesPlugin, GreeterView, {
    shows: 'one',
    layer: Layer.succeed(Greeting, 'hello from the page'),
  });
  const root = document.createElement('div');
  document.body.append(root);
  const unmount = page.mount(root, {
    host: fakeHost({ storage: 'persistent' }).layer,
    transport: Transports.fake({
      computers: [{ id: 'mac', name: 'Mac', online: true }],
      protocol: () => Layer.empty as never,
    }),
  });
  await vi.waitFor(() =>
    expect(root.textContent).toContain('hello from the page'),
  );
  unmount();
});

it('asks for the services a UI needs beside the Transport', () => {
  // @ts-expect-error a UI that needs Greeting is given no Layer with it
  Plugin.ui(NotesPlugin, GreeterView, { shows: 'one' });
});

it('refuses an app whose props its page never hands it', () => {
  const Wrong = Actor.define('Wrong', {
    props: { computer: Schema.Finite },
  }).build({});
  const WrongView = View.make(Wrong, () => null);
  // @ts-expect-error an app that shows one Computer is handed which, not a number
  Plugin.ui(NotesPlugin, WrongView, { shows: 'one' });
});

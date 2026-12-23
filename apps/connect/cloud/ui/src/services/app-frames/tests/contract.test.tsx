import { Effect, Exit, Fiber, Layer, Scope } from 'effect';
import { Socket } from 'effect/socket';
import { describe, expect, it } from 'vitest';
import { THEME_ATTRIBUTE } from '@kestack/web-platform/ui/foundations';
import { AppFrames } from '../contract/index.ts';
import { inPageAppFramesLayer } from '../in-page/index.tsx';
import { sandboxedAppFramesLayer } from '../real/index.ts';

const todos = { id: 'todos', name: 'Todos', code: new Blob(['todos']) };

const aTurn = Effect.promise(() => new Promise((done) => setTimeout(done, 0)));

const shownWhileOpen = (
  layer: Layer.Layer<AppFrames>,
  arrives: (into: HTMLElement) => void = () => {},
) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const into = document.body.appendChild(document.createElement('div'));
      const scope = yield* Scope.make();
      const { port2 } = new MessageChannel();
      const showing = yield* Effect.forkChild(
        (yield* AppFrames).show(todos, into, port2).pipe(Scope.provide(scope)),
      );
      yield* aTurn;
      arrives(into);
      yield* Fiber.join(showing);
      yield* aTurn;
      const open = into.innerHTML;
      yield* Scope.close(scope, Exit.void);
      yield* aTurn;
      return { open, closed: into.innerHTML };
    }).pipe(Effect.provide(layer)),
  );

describe('real', () => {
  it('gives the frame the page’s own theme', async () => {
    const page = document.documentElement;
    page.setAttribute(THEME_ATTRIBUTE, 'light');
    const { open } = await shownWhileOpen(sandboxedAppFramesLayer, (into) =>
      into.querySelector('iframe')?.dispatchEvent(new Event('load')),
    );
    page.removeAttribute(THEME_ATTRIBUTE);
    const frame = new DOMParser()
      .parseFromString(open, 'text/html')
      .querySelector('iframe');
    expect(frame?.getAttribute('srcdoc')).toContain(
      `${THEME_ATTRIBUTE}="light"`,
    );
  });

  it('shows the App in a frame that may run scripts and nothing more, and takes it away', async () => {
    const { open, closed } = await shownWhileOpen(
      sandboxedAppFramesLayer,
      (into) => into.querySelector('iframe')?.dispatchEvent(new Event('load')),
    );
    const frame = new DOMParser()
      .parseFromString(open, 'text/html')
      .querySelector('iframe');
    expect(frame?.getAttribute('sandbox')).toBe('allow-scripts allow-forms');
    expect(frame?.getAttribute('title')).toBe('Todos');
    expect(closed).toBe('');
  });
});

describe('in page', () => {
  const sockets = Layer.succeed(Socket.WebSocketConstructor)(
    (url) => new WebSocket(url),
  );

  it('draws the App in the page, and takes it away', async () => {
    const { open, closed } = await shownWhileOpen(
      inPageAppFramesLayer({ todos: () => <p>Todos drawn</p> }).pipe(
        Layer.provide(sockets),
      ),
    );
    expect(open).toBe('<p>Todos drawn</p>');
    expect(closed).toBe('');
  });

  it('refuses an App it has no UI for', async () => {
    await expect(
      shownWhileOpen(inPageAppFramesLayer({}).pipe(Layer.provide(sockets))),
    ).rejects.toThrow('No UI for todos in this page');
  });
});

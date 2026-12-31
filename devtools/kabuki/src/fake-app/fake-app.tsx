import { StrictMode, useEffect, useState } from 'react';
import type { ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { connect, makeLink } from '../app.tsx';
import { Over } from '../over.tsx';
import { ANSWER, FLOW, MOVE, SCENE } from './address.ts';
import type { Answer } from './address.ts';
import { flowPlayed } from './flow-played.ts';
import { played } from './played.ts';

type App = ComponentType & { readonly useRuntime: () => AppRuntime };

type Play = (app: AppRuntime, world: FakeWorld) => Promise<Answer>;

const asked = (): Play | null => {
  const address = new URLSearchParams(location.search);
  const flow = address.get(FLOW);
  if (flow !== null) return (app, world) => flowPlayed(app, world, flow);
  const scene = address.get(SCENE);
  if (scene === null) return null;
  const move = address.get(MOVE);
  return (app, world) => played(app, world, { scene, move });
};

export const fakeApp = <Out, E, R>(world: FakeWorld<Out, E, R, any>) => {
  const link = makeLink();
  const given = world as unknown as FakeWorld;

  const Watched = ({ App }: { readonly App: App }) => {
    const runtime = App.useRuntime();
    return (
      <>
        <App />
        <Over
          runtime={runtime}
          world={given}
          storageKey={`${runtime.name}:devtools`}
          shortcut="ctrl+/"
          link={link}
        />
      </>
    );
  };

  const Played = ({ App, ask }: { readonly App: App; readonly ask: Play }) => {
    const runtime = App.useRuntime();
    const [answer, setAnswer] = useState<Answer | null>(null);
    useEffect(() => {
      void ask(runtime, given).then(setAnswer);
    }, [runtime]);
    return (
      <>
        <App />
        {answer !== null && (
          <output id={ANSWER} hidden>
            {JSON.stringify(answer)}
          </output>
        )}
      </>
    );
  };

  return {
    attach: connect({ world: given, link }),
    draw: (App: App) => {
      const root = document.getElementById('root');
      if (root === null) throw new Error('The root element is missing.');
      const ask = asked();
      createRoot(root).render(
        ask === null ? (
          <StrictMode>
            <Watched App={App} />
          </StrictMode>
        ) : (
          <Played App={App} ask={ask} />
        ),
      );
    },
  };
};

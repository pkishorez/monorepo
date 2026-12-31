import { StrictMode, useEffect, useState } from 'react';
import type { ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { connect, makeLink } from '../app.tsx';
import { Over } from '../over.tsx';
import { ANSWER, FLOW } from './address.ts';
import type { Answer } from './address.ts';
import { flowPlayed } from './flow-played.ts';

type App = ComponentType & { readonly useRuntime: () => AppRuntime };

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

  const Played = ({
    App,
    flow,
  }: {
    readonly App: App;
    readonly flow: string;
  }) => {
    const runtime = App.useRuntime();
    const [answer, setAnswer] = useState<Answer | null>(null);
    useEffect(() => {
      void flowPlayed(runtime, given, flow).then(setAnswer);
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
      const flow = new URLSearchParams(location.search).get(FLOW);
      createRoot(root).render(
        flow === null ? (
          <StrictMode>
            <Watched App={App} />
          </StrictMode>
        ) : (
          <Played App={App} flow={flow} />
        ),
      );
    },
  };
};

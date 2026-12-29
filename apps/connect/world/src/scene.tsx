import { useEffect } from 'react';
import { Effect } from 'effect';
import { Scene } from '@kestack/kabuki/fake';
import { Connect, draw } from './app.tsx';
import { world } from './world.ts';

const PATIENCE = 8_000;

const asked = new URLSearchParams(location.search).get('id');

function Played({ id }: { readonly id: string }) {
  const runtime = Connect.useRuntime();
  useEffect(() => {
    const playing = Effect.runPromise(
      Scene.play(Scene.stage(runtime, world), id, { timeout: PATIENCE }),
    );
    void playing.then(({ failure }) => {
      document.title =
        failure === null
          ? 'Passed'
          : `Failed in ${failure.scene}: ${failure.reason}`;
    });
  }, [id, runtime]);
  return <Connect />;
}

const scenes = new Map(Scene.list(world).map((one) => [one.id, one]));

const pathTo = (id: string | null): ReadonlyArray<string> => {
  const found = id === null ? undefined : scenes.get(id);
  return found === undefined ? [] : [...pathTo(found.parent), found.name];
};

function EveryScene() {
  return (
    <ul className="h-full overflow-y-auto p-4">
      {[...scenes.keys()].map((id) => (
        <li key={id}>
          <a href={`?id=${encodeURIComponent(id)}`}>
            {pathTo(id).join(', then ')}
          </a>
        </li>
      ))}
    </ul>
  );
}

draw(asked === null ? <EveryScene /> : <Played id={asked} />);

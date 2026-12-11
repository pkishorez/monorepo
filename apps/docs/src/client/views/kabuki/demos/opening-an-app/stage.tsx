import { View } from '@kestack/kabuki/react';
import { Stage } from '../shared/stage/index.ts';
import { AppView, PastContext } from './screens/index.ts';

const Demo = View.app(AppView, { name: 'opening-an-app-stage' });

export function OpeningAnAppStage() {
  const runtime = Demo.useRuntime();
  const past = runtime.seeking !== null;
  return (
    <Stage runtime={runtime} past={past}>
      <div className="h-full">
        <PastContext value={past}>
          <Demo />
        </PastContext>
      </div>
    </Stage>
  );
}

import { View } from '@kestack/kabuki/react';
import { Stage } from '../shared/stage/index.ts';
import { TodosView } from './views.tsx';

const Demo = View.app(TodosView, { name: 'todos-stage' });

export function TodosStage() {
  const runtime = Demo.useRuntime();
  return (
    <Stage runtime={runtime} past={runtime.seeking !== null}>
      <div className="h-full overflow-auto">
        <Demo />
      </div>
    </Stage>
  );
}

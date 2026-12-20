import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Dock } from '@kestack/web-platform/ui/blocks/page';
import { Button } from '@kestack/web-platform/ui/components/button';
import { readOf } from '../shared/index.js';
import type { ProjectsShape } from '../shape.js';

export function AddProject(self: ViewPropsOf<typeof ProjectsShape>) {
  const { root, send } = self;
  const reason =
    readOf(self)._tag === 'Failure' ? 'Can’t reach DevTools' : null;
  return (
    <Dock bar shortcut="n" reason={reason}>
      <Button
        {...root}
        disabled={reason !== null}
        onClick={() => send({ _tag: 'AddAsked' })}
      >
        Add a project
      </Button>
    </Dock>
  );
}

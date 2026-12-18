import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Dock } from '@kestack/web-platform/ui/blocks/page';
import { Button } from '@kestack/web-platform/ui/components/button';
import { readOf } from '../logic/shared/index.js';
import type { FakeAppsShape } from '../logic/shared/index.js';

export function Start(self: ViewPropsOf<typeof FakeAppsShape>) {
  const { root, state, send } = self;
  const reason =
    readOf(self)._tag === 'Failure'
      ? 'Can’t reach DevTools'
      : state._tag === 'Building'
        ? 'One build at a time'
        : null;
  return (
    <Dock bar shortcut="n" reason={reason}>
      <Button
        {...root}
        disabled={reason !== null}
        onClick={() => send({ _tag: 'StartAsked' })}
      >
        Start an app
      </Button>
    </Dock>
  );
}

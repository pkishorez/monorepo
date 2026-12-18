import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { FakeAppsShape } from '../logic/shared/index.js';

export function Start({
  root,
  state,
  send,
}: ViewPropsOf<typeof FakeAppsShape>) {
  return (
    <Button
      {...root}
      size="sm"
      disabled={state._tag === 'Building'}
      onClick={() => send({ _tag: 'StartAsked' })}
    >
      Start an app…
    </Button>
  );
}

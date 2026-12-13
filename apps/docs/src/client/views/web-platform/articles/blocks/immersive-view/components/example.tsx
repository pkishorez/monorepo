import {
  DismissRegion,
  ImmersiveView,
} from '@kestack/web-platform/ui/blocks/immersive-view';
import { Button } from '@kestack/web-platform/ui/components/button';
import { useState } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

export function Sample() {
  const [source, open] = useState<HTMLElement | null>(null);
  return (
    <Panel>
      <div className="grid min-h-36 place-items-center rounded-xl bg-muted">
        <Button onClick={(event) => open(event.currentTarget)}>
          Open picture
        </Button>
      </div>
      {source && (
        <ImmersiveView
          title="First light"
          source={source}
          onClose={() => open(null)}
        >
          {(close) => (
            <>
              <DismissRegion>
                <img
                  src="/first-light.jpg"
                  alt="Sunrise over a ridge"
                  className="max-h-[70dvh] w-full object-cover"
                />
              </DismissRegion>
              <div className="flex flex-1 items-start justify-between gap-3 p-4">
                <h2 className="text-xl font-semibold">First light</h2>
                <Button variant="secondary" onClick={close}>
                  Close
                </Button>
              </div>
            </>
          )}
        </ImmersiveView>
      )}
    </Panel>
  );
}

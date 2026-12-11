import type { MouseEvent, ReactNode } from 'react';
import { MetadataWriter, RouterContext, SendsContext } from './context.tsx';
import type { Drawing, Sends } from './context.tsx';

export function Frame({
  sends,
  drawing,
  attached,
  root,
  onClick,
  children,
}: {
  readonly sends: Sends;
  readonly drawing: Drawing;
  readonly attached: boolean;
  readonly root: object;
  readonly onClick: (event: MouseEvent) => void;
  readonly children: ReactNode;
}) {
  return (
    <SendsContext value={sends}>
      <RouterContext value={drawing}>
        {attached && <MetadataWriter metadata={drawing.metadata} />}
        <div {...root} style={{ display: 'contents' }} onClick={onClick}>
          {children}
        </div>
      </RouterContext>
    </SendsContext>
  );
}

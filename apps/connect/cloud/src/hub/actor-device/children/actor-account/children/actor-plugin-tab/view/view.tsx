import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { IFrame } from '@kestack/web-platform/ui/components/iframe';
import {
  type PluginTabShape,
  closedOf,
  frameKey,
  urlOf,
} from '../logic/shared/index.ts';
import { Closed } from './closed.tsx';
import { useFrameInsets } from './insets.ts';

export function Body(self: ViewPropsOf<typeof PluginTabShape>) {
  const { title } = self.props;
  const closed = closedOf(self);
  const url = urlOf(self);
  const frame = useFrameInsets(url);
  if (closed !== null)
    return (
      <Closed
        plugin={self.model.plugin}
        title={title}
        closed={closed}
        places={self.props.places}
        onComputers={() => self.send({ _tag: 'ComputersChosen' })}
      />
    );
  if (self._tag === 'Unreachable')
    return (
      <Empty className="flex-1 px-6 pt-[env(safe-area-inset-top)]">
        <EmptyTitle>{title} can’t be reached from here</EmptyTitle>
        <EmptyDescription>
          Each app is served from its own address beside Connect, and this copy
          of Connect has none set up.
        </EmptyDescription>
      </Empty>
    );
  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-background pt-[env(safe-area-inset-top)]">
      {url === null ? (
        <Opening title={title} />
      ) : (
        <IFrame
          key={url}
          ref={frame}
          src={url}
          title={title}
          data-app={frameKey(self.model)}
          allow="clipboard-read; clipboard-write; fullscreen"
          fallback={<Opening title={title} />}
          onLoad={() => self.send({ _tag: 'Loaded' })}
          className="min-h-0 w-full flex-1"
        />
      )}
    </div>
  );
}

function Opening({ title }: { readonly title: string }) {
  return (
    <div
      role="status"
      className="pointer-events-none absolute inset-0 grid place-items-center"
    >
      <p className="flex animate-arrive items-center gap-2 text-caption text-muted-foreground motion-reduce:animate-none">
        <Spinner aria-hidden />
        Opening {title}…
      </p>
    </div>
  );
}

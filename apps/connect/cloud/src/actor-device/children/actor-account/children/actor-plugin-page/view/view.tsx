import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { PluginPageShape } from '../logic/shared/index.ts';

const urlOf = (self: ViewPropsOf<typeof PluginPageShape>) =>
  self._tag === 'Loading' || self._tag === 'Shown' ? self.state.url : null;

export function Body(self: ViewPropsOf<typeof PluginPageShape>) {
  const { title } = self.props;
  const url = urlOf(self);
  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-background pt-[env(safe-area-inset-top)]">
      {url !== null && (
        <iframe
          key={url}
          src={url}
          title={title}
          allow="clipboard-read; clipboard-write; fullscreen"
          onLoad={() => self.send({ _tag: 'Loaded' })}
          className={cn(
            'min-h-0 w-full flex-1 border-0 bg-background transition-opacity duration-200 ease-out motion-reduce:transition-none',
            self._tag === 'Shown' ? 'opacity-100' : 'opacity-0',
          )}
        />
      )}
      {self._tag === 'Unreachable' ? (
        <Empty className="absolute inset-0 px-6">
          <EmptyTitle>{title}’s page can’t be reached from here</EmptyTitle>
          <EmptyDescription>
            Each Plugin’s page is served from its own address beside Connect,
            and this copy of Connect has none set up.
          </EmptyDescription>
        </Empty>
      ) : self._tag !== 'Shown' ? (
        <div
          role="status"
          className="pointer-events-none absolute inset-0 grid place-items-center"
        >
          <p className="flex animate-arrive items-center gap-2 text-caption text-muted-foreground motion-reduce:animate-none">
            <Spinner aria-hidden />
            Opening {title}…
          </p>
        </div>
      ) : null}
    </div>
  );
}

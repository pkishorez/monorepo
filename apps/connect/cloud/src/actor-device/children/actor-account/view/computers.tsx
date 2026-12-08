import { cn } from '@kestack/web-platform/ui/foundations';
import type { Computer } from '../logic/shared/index.ts';
import { Frame } from '../../../view/shared/index.ts';

export function Computers({
  computers,
}: {
  readonly computers: ReadonlyArray<Computer>;
}) {
  return (
    <Frame>
      <section aria-label="Your Computers" className="flex flex-col gap-2">
        {computers.map((computer) => (
          <div
            key={computer.id}
            className="flex min-h-11 items-center gap-3 rounded-md border px-3"
          >
            <span
              aria-hidden
              className={cn(
                'size-2 rounded-full',
                computer.online
                  ? 'bg-status-ready'
                  : 'border border-status-idle',
              )}
            />
            <span className="min-w-0 flex-1 truncate text-body">
              {computer.name}
            </span>
            {!computer.online && (
              <span className="text-body text-muted-foreground">Offline</span>
            )}
          </div>
        ))}
      </section>
    </Frame>
  );
}

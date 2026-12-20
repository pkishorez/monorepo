import { CircleAlertIcon, RefreshCwIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@kestack/web-platform/ui/components/popover';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { cn } from '@kestack/web-platform/ui/foundations';
import { BuildFailure } from '../../../view/shared/index.js';
import { keptAppOf } from '../shared/index.js';
import type { Self } from './self.js';

const LABELS = ['Rebuild', 'Building', 'Try again'] as const;

export function RebuildButton(self: Self & { readonly className?: string }) {
  const { state, send, className } = self;
  const building = state._tag === 'Rebuilding';
  const label =
    state._tag === 'Rebuilding'
      ? 'Building'
      : state._tag === 'Failed'
        ? 'Try again'
        : 'Rebuild';
  return (
    <Button
      size="xs"
      variant="secondary"
      aria-label={label}
      disabled={
        state._tag === 'Opening' || keptAppOf(self)?.where.found === false
      }
      aria-disabled={building || undefined}
      onClick={() => {
        if (!building) send({ _tag: 'RebuildAsked' });
      }}
      className={cn('shrink-0', className)}
    >
      {building ? (
        <Spinner aria-hidden className="size-3.5" />
      ) : (
        <RefreshCwIcon aria-hidden />
      )}
      <span aria-hidden className="grid @max-lg:hidden">
        {LABELS.map((one) => (
          <span
            key={one}
            className={cn(
              'col-start-1 row-start-1',
              one !== label && 'invisible',
            )}
          >
            {one}
          </span>
        ))}
      </span>
    </Button>
  );
}

export function BuildLine({ state }: Self) {
  if (state._tag === 'Rebuilding')
    return (
      <div
        role="status"
        aria-label={state.line || 'Building'}
        className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-primary motion-safe:animate-pulse"
      />
    );
  if (state._tag === 'Failed')
    return (
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-destructive"
      />
    );
  return null;
}

export function BuildReason(self: Self) {
  const { state, send } = self;
  if (state._tag !== 'Failed') return null;
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            size="icon-sm"
            variant="quiet"
            aria-label="Why the build failed"
            className="shrink-0 text-destructive"
          />
        }
      >
        <CircleAlertIcon aria-hidden />
      </PopoverTrigger>
      <PopoverContent className="w-[min(32rem,calc(100vw-2rem))] p-0">
        <BuildFailure
          title={`Couldn’t build ${keptAppOf(self)?.name ?? 'it'}`}
          message={state.message}
          onRetry={() => send({ _tag: 'RebuildAsked' })}
          onDismiss={() => send({ _tag: 'Dismissed' })}
        />
      </PopoverContent>
    </Popover>
  );
}

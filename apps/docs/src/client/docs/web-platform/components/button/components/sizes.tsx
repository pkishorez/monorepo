import { ChevronDownIcon, CopyIcon, PlusIcon } from 'lucide-react';
import {
  BUTTON_SIZES,
  Button,
  ButtonTitle,
} from '@kestack/web-platform/ui/components/button';
import type { ButtonSize } from '@kestack/web-platform/ui/components/button';
import { SIZES } from '@kestack/web-platform/ui/foundations';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * Every size, drawn, beside its height under a thumb and under a mouse,
 * read from the density list the button's classes come from. Resize
 * nothing: switch between a phone and a mouse and the same classes
 * change.
 */

/** Which density size each button size stands on; `title` holds 44px. */
const HEIGHT: Record<ButtonSize, string> = {
  default: 'control',
  sm: 'control-sm',
  xs: 'control-xs',
  icon: 'control',
  'icon-sm': 'control-sm',
  title: 'title',
};

const heightOf = (size: ButtonSize): string => {
  const density = SIZES.find((each) => each.name === HEIGHT[size]);
  return density === undefined
    ? '44px at both'
    : density.touch === density.mouse
      ? `${density.touch}px at both`
      : `${density.touch}px touch · ${density.mouse}px mouse`;
};

const sample = (size: ButtonSize) => {
  if (size === 'icon' || size === 'icon-sm')
    return (
      <Button variant="secondary" size={size} aria-label="Add">
        <PlusIcon />
      </Button>
    );
  if (size === 'title')
    return (
      <Button variant="ghost" size="title">
        <ButtonTitle
          subtitle="Ada-MacBook"
          icon={<ChevronDownIcon aria-hidden />}
        >
          Home server
        </ButtonTitle>
      </Button>
    );
  return (
    <Button variant="secondary" size={size}>
      {size === 'xs' ? 'Show more' : 'Save changes'}
    </Button>
  );
};

export function Sizes() {
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        {BUTTON_SIZES.map((size) => (
          <article
            key={size.name}
            className="flex flex-col gap-3 rounded-xl border border-border p-4"
          >
            <div className="flex h-20 items-center justify-center rounded-lg bg-muted/50">
              {sample(size.name)}
            </div>
            <div className="space-y-1">
              <h4 className="text-label">
                {size.title}
                <span className="ms-2 font-mono text-caption font-normal text-muted-foreground">
                  {`size="${size.name}"`}
                </span>
              </h4>
              <p className="text-caption text-muted-foreground tabular-nums">
                {heightOf(size.name)}
              </p>
              <p className="text-caption text-muted-foreground">{size.what}</p>
            </div>
          </article>
        ))}
      </div>
    </Panel>
  );
}

/**
 * Quiet icon buttons under a message, flush with its text, as a chat
 * shows Copy and Retry; and a `surface` button on a muted card.
 */
export function InPlace() {
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        <article className="flex flex-col gap-2 rounded-xl border border-border p-4">
          <p className="text-body">
            The build passed. Three tests were slower than last week.
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="quiet"
              size="icon-sm"
              flush="start"
              aria-label="Copy"
            >
              <CopyIcon />
            </Button>
            <Button variant="quiet" size="sm">
              Retry
            </Button>
          </div>
          <Button variant="ghost" flush="start" className="self-start">
            Details
          </Button>
        </article>
        <article className="flex flex-col items-start gap-3 rounded-xl bg-muted p-4">
          <p className="text-caption text-muted-foreground">
            On a muted surface, Surface shows where Secondary would not.
          </p>
          <div className="flex gap-2">
            <Button variant="secondary">Secondary</Button>
            <Button variant="surface">Surface</Button>
          </div>
        </article>
      </div>
    </Panel>
  );
}

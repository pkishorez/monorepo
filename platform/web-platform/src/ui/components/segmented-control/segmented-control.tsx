import {
  SegmentedControlIndicator,
  SegmentedControlItem as ItemPrimitive,
  SegmentedControl as Primitive,
} from '@ui-sdk/react/segmented-control';
import { createContext, useContext } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { cn, feedback } from '../../foundations/index.ts';
import { INDICATOR_CLASS, ITEM_CLASSES, ROOT_CLASS } from './styles.ts';
import type { SegmentedControlSize } from './styles.ts';

const Size = createContext<SegmentedControlSize>('default');

export type SegmentedControlProps<T extends string = string> = Omit<
  ComponentProps<typeof Primitive<T>>,
  'className' | 'children'
> & {
  /** Its options: `SegmentedControlItem`s. */
  readonly children?: ReactNode;
  /** `default`, as tall as a field; `sm` for a small setting under something larger. */
  readonly size?: SegmentedControlSize;
  /** Added last, so it wins over the track's own classes. */
  readonly className?: string;
};

/** The track and its options; name it with `aria-label` or a Field's label. */
export function SegmentedControl<T extends string = string>({
  size = 'default',
  className,
  children,
  ...props
}: SegmentedControlProps<T>) {
  return (
    <Size value={size}>
      <Primitive<T>
        {...props}
        onValueChange={(value, details) => {
          feedback('change');
          props.onValueChange?.(value, details);
        }}
        className={cn(ROOT_CLASS, className)}
      >
        <SegmentedControlIndicator className={INDICATOR_CLASS} />
        {children}
      </Primitive>
    </Size>
  );
}

export type SegmentedControlItemProps = Omit<
  ComponentProps<typeof ItemPrimitive>,
  'className'
> & {
  /** Added last, so it wins over the option's own classes. */
  readonly className?: string;
};

/** One option: its `value`, and a word or an icon with an `aria-label`. */
export function SegmentedControlItem({
  className,
  ...props
}: SegmentedControlItemProps) {
  const size = useContext(Size);
  return (
    <ItemPrimitive {...props} className={cn(ITEM_CLASSES[size], className)} />
  );
}

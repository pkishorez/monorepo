import {
  MenuCheckboxItem as CheckboxItemPrimitive,
  MenuContent as ContentPrimitive,
  MenuGroupLabel as GroupLabelPrimitive,
  MenuItemIndicator as IndicatorPrimitive,
  MenuItem as ItemPrimitive,
  Menu as Primitive,
  MenuRadioItem as RadioItemPrimitive,
  MenuSeparator as SeparatorPrimitive,
  MenuSub as SubPrimitive,
  MenuSubContent as SubContentPrimitive,
  MenuSubTrigger as SubTriggerPrimitive,
  MenuTrigger as TriggerPrimitive,
} from '@ui-sdk/react/menu';
import { mergeProps } from '@ui-sdk/react/primitive';
import type { MenuProps as PrimitiveProps } from '@ui-sdk/react/menu';
import { CheckIcon, ChevronRightIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn, feedback } from '../../foundations/index.ts';
import {
  Dimmed,
  OpenerScope,
  useDimSource,
  useLayer,
  useOpener,
  useOpenerAnchor,
} from '../shared/index.ts';
import {
  CHECK_ITEM_CLASS,
  CONTENT_CLASS,
  DOT_CLASS,
  GROUP_LABEL_CLASS,
  INDICATOR_CLASS,
  ITEM_CLASS,
  SEPARATOR_CLASS,
  SUB_ARROW_CLASS,
  SUB_TRIGGER_CLASS,
} from './styles.ts';

export type MenuProps = Omit<PrimitiveProps, 'presentation'>;

/**
 * Holds the trigger and the menu, which opens beside it and holds the page still.
 *
 * The page is dimmed all but the trigger. `modal={false}` leaves it usable
 * and undimmed.
 */
export function Menu({ modal = true, ...props }: MenuProps) {
  const layer = useLayer(props);
  return (
    <OpenerScope>
      <Dimmed open={layer.open} dims={modal === true}>
        <Primitive
          {...props}
          modal={modal}
          presentation="popover"
          onOpenChange={layer.onOpenChange}
          onCheckedChange={(checked, details) => {
            feedback('change');
            props.onCheckedChange?.(checked, details);
          }}
          onValueChange={(value, details) => {
            feedback('change');
            props.onValueChange?.(value, details);
          }}
        />
      </Dimmed>
    </OpenerScope>
  );
}

export type MenuTriggerProps = Omit<
  ComponentProps<typeof TriggerPrimitive>,
  'className'
> & {
  /** Goes on the button it is drawn as. */
  readonly className?: string;
};

/**
 * The button that opens the menu, undrawn: render it as a Button.
 *
 * While the menu is open, it stays bright in a gap in the dim.
 */
export function MenuTrigger(props: MenuTriggerProps) {
  const refs = mergeProps({ ref: useDimSource() }, { ref: useOpener() });
  return <TriggerPrimitive {...mergeProps(refs, props)} />;
}

export type MenuContentProps = Omit<
  ComponentProps<typeof ContentPrimitive>,
  'className'
> & {
  /** Added last, so it wins over the menu's own classes. */
  readonly className?: string;
};

/** The menu, beside its trigger. */
export function MenuContent({ className, ...props }: MenuContentProps) {
  return (
    <ContentPrimitive
      anchor={useOpenerAnchor()}
      {...props}
      className={cn(CONTENT_CLASS, className)}
    />
  );
}

export type MenuItemProps = Omit<
  ComponentProps<typeof ItemPrimitive>,
  'className'
> & {
  /** Added last, so it wins over the item's own classes. */
  readonly className?: string;
};

/**
 * An action.
 *
 * `destructive` draws it in the destructive color, and `shortcut`, like
 * `"mod+d"`, shows its keys where a keyboard is likely.
 */
export function MenuItem({ className, ...props }: MenuItemProps) {
  return (
    <ItemPrimitive
      {...props}
      onSelect={(event, details) => {
        feedback('change');
        return props.onSelect?.(event, details);
      }}
      className={cn(ITEM_CLASS, className)}
    />
  );
}

export type MenuCheckboxItemProps = Omit<
  ComponentProps<typeof CheckboxItemPrimitive>,
  'className' | 'children'
> & {
  /** Added last, so it wins over the item's own classes. */
  readonly className?: string;
  /** The item's label, the check drawn after it. */
  readonly children?: ReactNode;
};

/** A setting that turns on and off, checked while it is on. */
export function MenuCheckboxItem({
  className,
  children,
  ...props
}: MenuCheckboxItemProps) {
  return (
    <CheckboxItemPrimitive
      {...props}
      className={cn(CHECK_ITEM_CLASS, className)}
    >
      {children}
      <IndicatorPrimitive className={INDICATOR_CLASS}>
        <CheckIcon aria-hidden="true" />
      </IndicatorPrimitive>
    </CheckboxItemPrimitive>
  );
}

export type MenuRadioItemProps = Omit<
  ComponentProps<typeof RadioItemPrimitive>,
  'className' | 'children'
> & {
  /** Added last, so it wins over the item's own classes. */
  readonly className?: string;
  /** The item's label, the dot drawn after it. */
  readonly children?: ReactNode;
};

/** One choice in a `MenuRadioGroup`, with a dot while it is chosen. */
export function MenuRadioItem({
  className,
  children,
  ...props
}: MenuRadioItemProps) {
  return (
    <RadioItemPrimitive {...props} className={cn(CHECK_ITEM_CLASS, className)}>
      {children}
      <IndicatorPrimitive className={INDICATOR_CLASS}>
        <span aria-hidden="true" className={DOT_CLASS} />
      </IndicatorPrimitive>
    </RadioItemPrimitive>
  );
}

export type MenuSubProps = ComponentProps<typeof SubPrimitive>;

/** Holds an item and the submenu it opens. */
export function MenuSub(props: MenuSubProps) {
  return (
    <OpenerScope>
      <SubPrimitive {...props} />
    </OpenerScope>
  );
}

export type MenuSubTriggerProps = Omit<
  ComponentProps<typeof SubTriggerPrimitive>,
  'className' | 'children'
> & {
  /** Added last, so it wins over the item's own classes. */
  readonly className?: string;
  /** The item's label, the arrow drawn after it. */
  readonly children?: ReactNode;
};

/** The item that opens a `MenuSub`'s submenu. */
export function MenuSubTrigger({
  className,
  children,
  ...props
}: MenuSubTriggerProps) {
  return (
    <SubTriggerPrimitive
      {...mergeProps({ ref: useOpener() }, props)}
      className={cn(SUB_TRIGGER_CLASS, className)}
    >
      {children}
      <ChevronRightIcon aria-hidden="true" className={SUB_ARROW_CLASS} />
    </SubTriggerPrimitive>
  );
}

export type MenuSubContentProps = MenuContentProps;

/** A submenu, beside the item that opens it. */
export function MenuSubContent({ className, ...props }: MenuSubContentProps) {
  return (
    <SubContentPrimitive
      anchor={useOpenerAnchor()}
      {...props}
      className={cn(CONTENT_CLASS, className)}
    />
  );
}

export type MenuGroupLabelProps = Omit<
  ComponentProps<typeof GroupLabelPrimitive>,
  'className'
> & {
  /** Added last, so it wins over the label's own classes. */
  readonly className?: string;
};

/** The name over a `MenuGroup` or a `MenuRadioGroup`. */
export function MenuGroupLabel({ className, ...props }: MenuGroupLabelProps) {
  return (
    <GroupLabelPrimitive
      {...props}
      className={cn(GROUP_LABEL_CLASS, className)}
    />
  );
}

export type MenuSeparatorProps = Omit<
  ComponentProps<typeof SeparatorPrimitive>,
  'className'
> & {
  /** Added last, so it wins over the line's own classes. */
  readonly className?: string;
};

/** A line between items or groups. */
export function MenuSeparator({ className, ...props }: MenuSeparatorProps) {
  return (
    <SeparatorPrimitive {...props} className={cn(SEPARATOR_CLASS, className)} />
  );
}

export { MenuGroup, MenuRadioGroup } from '@ui-sdk/react/menu';

/*
 * Every class Field draws with. A field stacks its parts 8px apart, the
 * gap between parts of one thing; a group stacks its fields 16px apart,
 * the gap between items. The control draws itself: an Input brings its
 * own box, so nothing here touches it. A disabled field fades its label
 * and description, and its control fades on its own.
 */

/** A label, its control, a description and an error, stacked. */
export const FIELD_CLASS = 'flex min-w-0 flex-col gap-2';

/** What names a field's control. */
export const FIELD_LABEL_CLASS =
  'w-fit text-label text-foreground data-disabled:cursor-not-allowed data-disabled:opacity-50';

/** A line under the control saying what it is for. */
export const FIELD_DESCRIPTION_CLASS =
  'text-caption text-muted-foreground data-disabled:opacity-50';

/** What is wrong with the value, shown once there is something wrong. */
export const FIELD_ERROR_CLASS = 'text-caption text-destructive';

/**
 * A native fieldset holding related fields. `min-w-0` undoes a
 * fieldset's habit of growing to fit its widest child.
 */
export const FIELD_SET_CLASS = 'flex min-w-0 flex-col gap-4';

/**
 * What names a field set. A browser draws a fieldset's legend outside
 * its flex layout, so the gap under it is the legend's own.
 */
export const FIELD_LEGEND_CLASS =
  'mb-2 text-body font-medium text-foreground data-disabled:opacity-50';

/** The fields of a set, stacked. */
export const FIELD_GROUP_CLASS = 'flex flex-col gap-4';

/**
 * A label outside a field, such as the text beside a checkbox. When it
 * wraps a control, a press anywhere on it reaches the control. It dims
 * with a disabled control inside it by color, not opacity, so the
 * control is not faded twice.
 */
export const LABEL_CLASS =
  'inline-flex items-center gap-2 text-label text-foreground has-data-disabled:cursor-not-allowed has-data-disabled:text-muted-foreground';

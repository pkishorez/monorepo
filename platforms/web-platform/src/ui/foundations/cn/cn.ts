import { createCn } from 'cn/config';
import { TEXT_ROLES } from '../type/index.ts';

/*
 * Joins class names, and where two set the same thing, the later one
 * wins: a component's own classes first, then the `className` an app
 * passes. It is told the text roles, so `text-body` counts as a size;
 * otherwise it takes any `text-*` it doesn't know for a color, and a
 * `text-primary-foreground` after it would silently drop it.
 */
export const cn = createCn({
  extend: { theme: { text: TEXT_ROLES.map((role) => role.name) } },
});

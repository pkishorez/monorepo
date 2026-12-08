import type { Section, Who } from './shape.ts';

export const sectionOf = (route: {
  readonly page?: { readonly _tag: string } | undefined;
}): Section => (route.page?._tag === 'People' ? 'People' : 'Letters');

export const initialOf = (who: Who) =>
  (who.name || who.email).slice(0, 1).toUpperCase();

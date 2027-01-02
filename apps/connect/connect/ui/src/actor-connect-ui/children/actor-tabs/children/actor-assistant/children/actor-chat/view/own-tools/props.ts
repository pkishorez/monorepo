import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { ChatShape } from '../../shape.ts';
import type { OwnCard } from '../../shared/index.ts';

export interface InChat {
  readonly self: Pick<ViewPropsOf<typeof ChatShape>, 'props' | 'send'>;
}

export interface CardProps<Kind extends OwnCard['kind']> extends InChat {
  readonly card: Extract<OwnCard, { readonly kind: Kind }>;
}

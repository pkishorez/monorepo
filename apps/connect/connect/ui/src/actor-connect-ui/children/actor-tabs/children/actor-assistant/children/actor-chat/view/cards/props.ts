import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { When } from '../../../../../../../../../replica/index.ts';
import type { ChatShape } from '../../shape.ts';
import type { Line, OwnCard } from '../../shared/index.ts';

type Asked = Extract<Line, { readonly kind: 'Ask' }>['ask'];

export interface InChat {
  readonly self: Pick<ViewPropsOf<typeof ChatShape>, 'props' | 'send'>;
  readonly isOff: boolean;
}

export interface CardProps<Kind extends OwnCard['kind']> extends InChat {
  readonly card: Extract<OwnCard, { readonly kind: Kind }>;
}

export interface AskProps<
  Tag extends Asked['_tag'] = Asked['_tag'],
> extends InChat {
  readonly ask: Extract<Asked, { readonly _tag: Tag }>;
  readonly onDecide: (isYes: boolean, when?: When) => void;
}

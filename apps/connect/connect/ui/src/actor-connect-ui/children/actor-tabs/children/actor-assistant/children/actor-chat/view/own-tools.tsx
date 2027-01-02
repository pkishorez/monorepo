import type { ReactElement } from 'react';
import type { OwnCard } from '../shared/index.ts';
import { Remembered } from './own-tools/memories.tsx';
import type { InChat } from './own-tools/props.ts';

export function OwnToolCard({
  card,
  ...inChat
}: InChat & { readonly card: OwnCard }): ReactElement {
  switch (card.kind) {
    case 'Remembered':
      return <Remembered {...inChat} card={card} />;
  }
}

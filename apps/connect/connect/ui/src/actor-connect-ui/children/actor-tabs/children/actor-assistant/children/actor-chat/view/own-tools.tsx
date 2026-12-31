import type { ReactElement } from 'react';
import type { OwnCard } from '../shared/index.ts';
import { AskToDelete } from './cards/ask-to-delete.tsx';
import { AskToAdd } from './own-tools/local-apps.tsx';
import { Remembered } from './own-tools/memories.tsx';
import type { AskProps, InChat } from './cards/props.ts';
import { AskToSchedule, Planned } from './own-tools/schedules.tsx';

export function OwnToolCard({
  card,
  ...inChat
}: InChat & { readonly card: OwnCard }): ReactElement {
  switch (card.kind) {
    case 'Planned':
      return <Planned {...inChat} card={card} />;
    case 'Remembered':
      return <Remembered {...inChat} card={card} />;
  }
}

export function Ask({ ask, ...asking }: AskProps): ReactElement {
  switch (ask._tag) {
    case 'Delete':
      return <AskToDelete {...asking} ask={ask} />;
    case 'AddApp':
      return <AskToAdd {...asking} ask={ask} />;
    case 'Schedule':
      return <AskToSchedule {...asking} ask={ask} />;
  }
}

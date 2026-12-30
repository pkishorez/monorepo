import { FlaskConicalIcon, UserRoundIcon } from 'lucide-react';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import type { Owner } from '../../shared/index.js';

const SAYS = {
  You: { text: 'You', Icon: UserRoundIcon },
  YouInUse: { text: 'You, tests use it', Icon: FlaskConicalIcon },
  Tests: { text: 'Test', Icon: FlaskConicalIcon },
} as const satisfies Record<Owner, unknown>;

export const ownerText = (owner: Owner) =>
  ({
    You: null,
    YouInUse: 'in use by tests',
    Tests: 'started by a test',
  })[owner];

export function OwnerMark({ owner }: { readonly owner: Owner }) {
  const { text, Icon } = SAYS[owner];
  return (
    <Badge
      variant={owner === 'You' ? 'outline' : 'secondary'}
      className={owner === 'You' ? 'border-transparent' : undefined}
    >
      <Icon aria-hidden />
      {text}
    </Badge>
  );
}

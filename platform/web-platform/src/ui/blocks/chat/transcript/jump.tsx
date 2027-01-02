import { ArrowDownIcon } from 'lucide-react';
import { Button } from '../../../components/button/index.ts';
import { cn } from '../../../foundations/index.ts';
import type { Away } from './keeper.ts';
import {
  JUMP_AWAY_CLASS,
  JUMP_BUTTON_CLASS,
  JUMP_CLASS,
  JUMP_NEW_CLASS,
} from './styles.ts';

export function Jump({
  isAway,
  hasNew,
  onPress,
}: Away & { readonly onPress: () => void }) {
  return (
    <div inert={!isAway} className={cn(JUMP_CLASS, !isAway && JUMP_AWAY_CLASS)}>
      <Button
        variant="surface"
        size="icon"
        className={JUMP_BUTTON_CLASS}
        aria-label={hasNew ? 'Go to the new reply' : 'Go to the latest message'}
        onClick={onPress}
      >
        <ArrowDownIcon aria-hidden />
      </Button>
      {hasNew && <span aria-hidden className={JUMP_NEW_CLASS} />}
    </div>
  );
}

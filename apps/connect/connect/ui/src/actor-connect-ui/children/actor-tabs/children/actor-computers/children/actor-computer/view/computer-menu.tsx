import { useState } from 'react';
import { EllipsisIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import type { leftData } from '../shared/index.ts';

interface Question {
  readonly title: string;
  readonly line: string;
  readonly verb: string;
  readonly onAnswer: () => void;
}

export function ComputerMenu({
  computer,
  isStopped,
  left,
  onStop,
  onRemove,
  onDelete,
}: {
  readonly computer: string;
  readonly isStopped: boolean;
  readonly left: ReturnType<typeof leftData>;
  readonly onStop: () => void;
  readonly onRemove: () => void;
  readonly onDelete: (app: string) => void;
}) {
  const [question, setQuestion] = useState<Question | null>(null);
  const [isAsking, setAsking] = useState(false);
  const ask = (asked: Question) => () => {
    setQuestion(asked);
    setAsking(true);
  };
  return (
    <>
      <Menu>
        <MenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              className="-mr-2"
              aria-label={`More for ${computer}`}
            />
          }
        >
          <EllipsisIcon aria-hidden />
        </MenuTrigger>
        <MenuContent align="end">
          {left.map(({ app, name, isDeleting }) => (
            <MenuItem
              key={app}
              destructive
              disabled={isDeleting}
              onClick={ask({
                title: `Delete ${name}’s data?`,
                line: `Everything ${name} kept on ${computer} goes for good.`,
                verb: 'Delete',
                onAnswer: () => onDelete(app),
              })}
            >
              {isDeleting
                ? `Deleting ${name}’s data…`
                : `Delete ${name}’s data…`}
            </MenuItem>
          ))}
          {isStopped ? (
            <MenuItem
              destructive
              onClick={ask({
                title: `Remove ${computer}?`,
                line: 'It leaves this list. Everything its Apps kept stays on the Computer.',
                verb: 'Remove',
                onAnswer: onRemove,
              })}
            >
              Remove {computer}…
            </MenuItem>
          ) : (
            <MenuItem onClick={onStop}>Stop this Computer</MenuItem>
          )}
        </MenuContent>
      </Menu>
      <Drawer open={isAsking} onOpenChange={setAsking}>
        {question !== null && (
          <DrawerContent>
            <DrawerTitle>{question.title}</DrawerTitle>
            <DrawerDescription>{question.line}</DrawerDescription>
            <DrawerActions>
              <DrawerClose
                render={<Button variant="destructive" />}
                onClick={question.onAnswer}
              >
                {question.verb}
              </DrawerClose>
            </DrawerActions>
          </DrawerContent>
        )}
      </Drawer>
    </>
  );
}

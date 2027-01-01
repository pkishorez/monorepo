import { CheckIcon, type LucideIcon, XIcon } from 'lucide-react';
import {
  List,
  ListCheck,
  ListItem,
  ListText,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import type { Pitch } from './pitch.ts';
import { Rise } from './rise.tsx';

function Side({
  title,
  Icon,
  all,
}: {
  readonly title: string;
  readonly Icon: LucideIcon;
  readonly all: readonly string[];
}) {
  return (
    <div className="flex flex-col gap-3">
      <h4 className="text-body font-semibold">{title}</h4>
      <List card>
        {all.map((one) => (
          <ListItem key={one} divider="check">
            <div className={rowClass({ press: false })}>
              <ListCheck>
                <Icon aria-hidden className="size-4 text-muted-foreground" />
              </ListCheck>
              <ListText>
                <span className="text-control">{one}</span>
              </ListText>
            </div>
          </ListItem>
        ))}
      </List>
    </div>
  );
}

export function Fits({ goodFor, notFor }: Pick<Pitch, 'goodFor' | 'notFor'>) {
  return (
    <section className="flex flex-col gap-8">
      <h3 className="text-screen">Is it for you?</h3>
      <Rise className="grid gap-8 @2xl/page:grid-cols-2 @2xl/page:gap-4">
        <Side title="A good fit" Icon={CheckIcon} all={goodFor} />
        <Side title="Not a fit" Icon={XIcon} all={notFor} />
      </Rise>
    </section>
  );
}

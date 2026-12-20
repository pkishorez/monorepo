import { compatibilityMessage } from '@kestack/connect-contracts/compatibility';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListCaption,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { about } from '../../about.ts';
import type { AppShape } from '../shape.ts';
import { partsOf } from '../shared/index.ts';
import type { Part } from '../shared/index.ts';

const captionOf = ({ name, status, description, provider }: Part) => {
  if (status === 'Failure') return `Can’t reach ${name}. Trying again.`;
  return provider === null || provider.compatibility === 'compatible'
    ? description
    : compatibilityMessage(about.name, provider);
};

function PartRow({ part }: { readonly part: Part }) {
  return (
    <ListItem>
      <div className={rowClass({ lines: 2, press: false })}>
        <ListText>
          <ListTitle>{part.name}</ListTitle>
          <ListCaption>
            {part.status === 'Pending' ? (
              <Skeleton className="my-0.5 h-3.5 w-40" />
            ) : (
              captionOf(part)
            )}
          </ListCaption>
        </ListText>
        {part.provider !== null && (
          <span className="shrink-0 text-caption text-muted-foreground tabular-nums">
            {part.provider.version}
          </span>
        )}
      </div>
    </ListItem>
  );
}

export function Body({ root, data }: ViewPropsOf<typeof AppShape>) {
  return (
    <main
      {...root}
      className="mx-auto flex min-h-full max-w-3xl flex-col px-[max(1rem,env(safe-area-inset-left))] pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]"
    >
      <header>
        <h1 className="text-screen">{about.name}</h1>
        <p className="text-body text-muted-foreground">{about.description}.</p>
      </header>
      <ListSection title="Talks to">
        <List aria-label="Talks to">
          {partsOf({ data }).map((part) => (
            <PartRow key={part.name} part={part} />
          ))}
        </List>
      </ListSection>
    </main>
  );
}

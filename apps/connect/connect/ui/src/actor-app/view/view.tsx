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

const captionOf = ({ name, status, about: provider }: Part) => {
  if (status === 'Failure') return `Can’t reach ${name}. Trying again.`;
  return provider !== null && provider.compatibility !== 'compatible'
    ? compatibilityMessage(about.name, provider)
    : provider?.description;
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
        {part.about !== null && (
          <span className="shrink-0 text-caption text-muted-foreground tabular-nums">
            {part.about.version}
          </span>
        )}
      </div>
    </ListItem>
  );
}

export function Body({ root, data, model }: ViewPropsOf<typeof AppShape>) {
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
      {model.app !== null && (
        <iframe
          title="App"
          src={model.app}
          className="mt-7 min-h-96 flex-1 rounded-card ring-1 ring-border"
        />
      )}
    </main>
  );
}

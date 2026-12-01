import { PlusIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Nested,
  NestedGroup,
  NestedNote,
} from '@kestack/web-platform/ui/blocks/app-shell';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  dockReasonOf,
  isListing,
  isLoadingOf,
  type Part,
  type Section,
  sectionsOf,
  type VideoListShape,
} from '../logic/shared/index.ts';
import { Row } from './row.tsx';

type Self = ViewPropsOf<typeof VideoListShape>;

function Videos({
  part,
  many,
  listing,
}: {
  readonly part: Part;
  readonly many: boolean;
  readonly listing: boolean;
}) {
  const notRunning = part.block === 'NotRunning';
  return (
    <>
      {many && <NestedNote>{part.name}</NestedNote>}
      {notRunning && <NestedNote>Video isn’t running here.</NestedNote>}
      {!notRunning && !listing && part.videos.length === 0 && (
        <NestedNote>No videos yet.</NestedNote>
      )}
      {part.videos.map((row) => (
        <Row key={row.id} row={row} />
      ))}
    </>
  );
}

function Seen({ section }: { readonly section: Section }) {
  const at = section.offline?.at ?? null;
  return (
    <NestedNote>
      Offline
      {at !== null && (
        <>
          {' · seen '}
          <Freshness at={at} />
        </>
      )}
    </NestedNote>
  );
}

export function NestedBody(self: Self) {
  const { props, send } = self;
  const reason = dockReasonOf(self);
  const listing = isListing(self);
  return (
    <Nested
      title="Videos"
      loading={isLoadingOf(self)}
      end={
        props.instances.length > 0 && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="New video"
            title={reason ?? undefined}
            disabled={reason !== null}
            onClick={() => send({ _tag: 'NewVideoOpened' })}
          >
            <PlusIcon aria-hidden />
          </Button>
        )
      }
    >
      {props.instances.length === 0 ? (
        <NestedNote>No Computer runs Video yet.</NestedNote>
      ) : (
        sectionsOf(self).map((section) => (
          <NestedGroup key={section.computer} title={section.computerName}>
            {(section.offline !== null || section.away) && (
              <Seen section={section} />
            )}
            {section.instances.map((part) => (
              <Videos
                key={part.key}
                part={part}
                many={section.instances.length > 1}
                listing={listing}
              />
            ))}
          </NestedGroup>
        ))
      )}
    </Nested>
  );
}

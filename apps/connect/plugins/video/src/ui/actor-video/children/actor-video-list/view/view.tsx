import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { List } from '@kestack/web-platform/ui/blocks/list';
import {
  Dock,
  StackBack,
  StackScreen,
} from '@kestack/web-platform/ui/blocks/stack';
import { Button } from '@kestack/web-platform/ui/components/button';
import { type OneVideo, statusLineOf } from '../../../logic/shared/index.ts';
import { NotRunning } from '../../../view/shared/index.ts';
import {
  dockReasonOf,
  isEmpty,
  isListing,
  type Part,
  refreshFailedOf,
  sectionsOf,
  type VideoListShape,
} from '../logic/shared/index.ts';
import { NoVideo } from './empty.tsx';
import { Row, RowSkeletons } from './row.tsx';
import { Section, SubHeader } from './section.tsx';

type BodyProps = ViewPropsOf<typeof VideoListShape> & {
  readonly setups: Readonly<Record<string, ReactNode>>;
  readonly newVideo: ReactNode;
  readonly sheet: boolean;
  readonly current: OneVideo | null;
  readonly replace: boolean;
};

function Videos({
  self,
  part,
  computerName,
  many,
  replace,
}: {
  readonly self: BodyProps;
  readonly part: Part;
  readonly computerName: string;
  readonly many: boolean;
  readonly replace: boolean;
}) {
  const { send } = self;
  const status = () =>
    send({
      _tag: 'StatusAsked',
      computer: part.computer,
      instance: part.name,
    });
  const notRunning = part.block === 'NotRunning';
  return (
    <div>
      {many && <SubHeader name={part.name} />}
      {!notRunning && self.setups[part.key]}
      {notRunning && part.videos.length === 0 && (
        <NotRunning
          computer={computerName}
          status={part.instance.status}
          onStatus={status}
        />
      )}
      {notRunning && part.videos.length > 0 && (
        <StaleBanner
          variant={part.instance.status?._tag === 'Failed' ? 'failed' : 'stale'}
          action={{ label: 'See what’s wrong', onClick: status }}
          className="mb-2"
        >
          Video isn’t running on {computerName}.{' '}
          {statusLineOf(part.instance.status)}. These are the videos it had.
        </StaleBanner>
      )}
      {!notRunning && part.videos.length === 0 && isListing(self) && (
        <RowSkeletons />
      )}
      {part.videos.length > 0 && (
        <List navigable aria-label={`Videos on ${computerName}`}>
          {part.videos.map((row) => (
            <Row
              key={row.id}
              row={row}
              onOpen={() =>
                send({ _tag: 'Picked', key: row.key, id: row.id, replace })
              }
            />
          ))}
        </List>
      )}
    </div>
  );
}

export function Body(self: BodyProps) {
  const { model, props, send } = self;
  const { current, replace } = self;
  const sections = sectionsOf(self, current);
  const reason = dockReasonOf(self);
  return (
    <StackScreen
      swipe={!model.adding && !self.sheet}
      start={
        <StackBack
          aria-label="Back to Connect"
          onUp={() => send({ _tag: 'UpAsked' })}
        >
          Connect
        </StackBack>
      }
      column
      title="Videos"
      largeTitle="Videos"
      dock={
        props.instances.length > 0 && (
          <Dock reason={reason} shortcut="n">
            <Button
              disabled={reason !== null}
              onClick={() => send({ _tag: 'NewVideoOpened', replace })}
            >
              New video
            </Button>
          </Dock>
        )
      }
    >
      {!props.online && (
        <StaleBanner className="mb-2">
          You’re offline. Showing what this phone saved
          {props.savedAt === null ? null : (
            <>
              {' '}
              <b>
                <Freshness at={props.savedAt} />
              </b>
            </>
          )}
          .
        </StaleBanner>
      )}
      {refreshFailedOf(self) && (
        <StaleBanner variant="failed" className="mb-2">
          Couldn’t refresh your videos. Showing what this phone saved.
        </StaleBanner>
      )}
      {!props.heard ? (
        <div className="pt-2">
          <RowSkeletons count={3} />
        </div>
      ) : sections.length === 0 ? (
        <NoVideo none />
      ) : (
        sections.map((section) => (
          <Section key={section.computer} section={section}>
            {section.instances.map((part) => (
              <Videos
                key={part.key}
                self={self}
                part={part}
                computerName={section.computerName}
                many={section.instances.length > 1}
                replace={replace}
              />
            ))}
          </Section>
        ))
      )}
      {isEmpty(self) && <NoVideo none={false} />}
      {self.newVideo}
    </StackScreen>
  );
}

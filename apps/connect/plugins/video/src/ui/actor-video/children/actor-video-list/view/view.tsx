import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Dock, Page } from '@kestack/web-platform/ui/blocks/app-shell';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { Button } from '@kestack/web-platform/ui/components/button';
import { statusLineOf } from '../../../logic/shared/index.ts';
import { NotRunning } from '../../../view/shared/index.ts';
import {
  dockReasonOf,
  isOpenOf,
  type Part,
  placeholderOf,
  refreshFailedOf,
  sectionsOf,
  type VideoListShape,
} from '../logic/shared/index.ts';
import { NoVideo } from './empty.tsx';

type BodyProps = ViewPropsOf<typeof VideoListShape> & {
  readonly setups: Readonly<Record<string, ReactNode>>;
  readonly newVideo: ReactNode;
};

function Instance({
  self,
  part,
  computerName,
}: {
  readonly self: BodyProps;
  readonly part: Part;
  readonly computerName: string;
}) {
  const status = () =>
    self.send({
      _tag: 'StatusAsked',
      computer: part.computer,
      instance: part.name,
    });
  if (part.block !== 'NotRunning') return self.setups[part.key];
  if (part.videos.length === 0)
    return (
      <NotRunning
        computer={computerName}
        status={part.instance.status}
        onStatus={status}
      />
    );
  return (
    <StaleBanner
      variant={part.instance.status?._tag === 'Failed' ? 'failed' : 'stale'}
      action={{ label: 'See what’s wrong', onClick: status }}
      className="mb-2"
    >
      Video isn’t running on {computerName}.{' '}
      {statusLineOf(part.instance.status)}. These are the videos it had.
    </StaleBanner>
  );
}

function Placeholder(self: BodyProps) {
  const { props, send } = self;
  const reason = dockReasonOf(self);
  const placeholder = placeholderOf(self);
  return (
    <Page
      title="Video"
      contentClassName="flex flex-col"
      dock={
        props.instances.length > 0 && (
          <Dock reason={reason} shortcut="n" bar>
            <Button
              disabled={reason !== null}
              onClick={() => send({ _tag: 'NewVideoOpened' })}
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
      {sectionsOf(self).map((section) =>
        section.instances.map((part) => (
          <Instance
            key={part.key}
            self={self}
            part={part}
            computerName={section.computerName}
          />
        )),
      )}
      {placeholder !== null && <NoVideo placeholder={placeholder} />}
    </Page>
  );
}

export function Body(self: BodyProps) {
  return (
    <>
      {!isOpenOf(self) && <Placeholder {...self} />}
      {self.newVideo}
    </>
  );
}

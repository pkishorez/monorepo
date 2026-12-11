import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import {
  brokenOf,
  closedOf,
  framedUrlOf,
  type PluginTabShape,
} from '../logic/shared/index.ts';
import { Closed } from './closed.tsx';
import { Failed } from './failed.tsx';
import { Framed, Opening } from './framed.tsx';
import { Notice } from './notice.tsx';

export function Body(self: ViewPropsOf<typeof PluginTabShape>) {
  const { title, places } = self.props;
  const { plugin } = self.model;
  const closed = closedOf(self);
  const url = framedUrlOf(self);
  const toComputers = () => self.send({ _tag: 'ComputersChosen' });
  if (url !== null)
    return (
      <div className="relative flex min-h-0 flex-1 flex-col bg-background pt-[env(safe-area-inset-top)]">
        <Framed
          url={url}
          title={title}
          at={self.model}
          ready={self._tag === 'Shown'}
          onLoad={() => self.send({ _tag: 'Loaded' })}
        />
        {closed !== null && (
          <Notice
            headline={closed.headline}
            tone={closed.tone}
            onComputers={toComputers}
          />
        )}
      </div>
    );
  if (closed !== null)
    return (
      <Closed
        plugin={plugin}
        title={title}
        closed={closed}
        places={places}
        reload={{
          offered: brokenOf(self).length > 0,
          busy: self.model.reloading,
          refused: self.model.refused,
          onReload: () => self.send({ _tag: 'ReloadChosen' }),
        }}
        onComputers={toComputers}
      />
    );
  switch (self._tag) {
    case 'Failed':
      return (
        <Failed
          plugin={plugin}
          title={title}
          why={self.state.why}
          onRetry={() => self.send({ _tag: 'Retried' })}
        />
      );
    case 'Unreachable':
      return (
        <Empty className="flex-1 px-6 pt-[env(safe-area-inset-top)]">
          <EmptyTitle>{title} can’t be reached from here</EmptyTitle>
          <EmptyDescription>
            Each app is served from its own address beside Connect, and this
            copy of Connect has none set up.
          </EmptyDescription>
        </Empty>
      );
    default:
      return (
        <div className="grid min-h-0 flex-1 place-items-center">
          <Opening title={title} />
        </div>
      );
  }
}

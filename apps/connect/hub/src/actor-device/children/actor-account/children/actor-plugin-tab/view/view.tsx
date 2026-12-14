import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  framedUrlOf,
  messageOf,
  noteOf,
  type PluginTabShape,
} from '../logic/shared/index.ts';
import { Framed, Opening } from './framed.tsx';
import { Telling } from './telling.tsx';

export function Body(self: ViewPropsOf<typeof PluginTabShape>) {
  const { model, props, send } = self;
  const url = framedUrlOf(self);
  const message = messageOf(self);
  if (url !== null)
    return (
      <div className="flex min-h-0 flex-1 flex-col bg-background pt-[env(safe-area-inset-top)]">
        <Framed
          url={url}
          title={props.title}
          at={model}
          sandboxed={!model.local}
          ready={self._tag === 'Shown'}
          onLoad={() => send({ _tag: 'Loaded' })}
        />
      </div>
    );
  if (message !== null)
    return (
      <div className="flex min-h-0 flex-1 flex-col pb-(--tab-bar-room)">
        <Telling
          message={message}
          reloading={model.reloading}
          note={noteOf(self)}
          onReload={() => send({ _tag: 'ReloadChosen' })}
          onRetry={() => send({ _tag: 'Retried' })}
          onComputers={() => send({ _tag: 'ComputersChosen' })}
        />
      </div>
    );
  return (
    <div className="grid min-h-0 flex-1 place-items-center pb-(--tab-bar-room)">
      <Opening
        title={props.title}
        doing={self._tag === 'Installing' ? 'Downloading' : 'Opening'}
      />
    </div>
  );
}

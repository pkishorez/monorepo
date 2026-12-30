import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { TrailNext } from '@kestack/web-platform/ui/blocks/trail';
import type { SettingsShape } from '../shape.ts';
import { SettingsButton } from './settings-button.tsx';
import { SettingsPage } from './settings-page.tsx';

export function Body(self: ViewPropsOf<typeof SettingsShape>) {
  const { root, props, send } = self;
  return (
    <div {...root} className="contents">
      <SettingsButton
        account={props.account}
        accounts={props.accounts}
        hasUpdate={props.release.update !== null}
        onOpen={() => send({ _tag: 'Went', to: { _tag: 'Settings' } })}
        onAsk={(ask) => send({ _tag: 'AccountAsked', ask })}
      />
      <TrailNext
        onOpenChange={() => send({ _tag: 'Went', to: { _tag: 'Computers' } })}
      >
        {props.isOpen && <SettingsPage {...self} />}
      </TrailNext>
    </div>
  );
}

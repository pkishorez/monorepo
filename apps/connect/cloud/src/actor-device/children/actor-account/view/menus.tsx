import { cn } from '@kestack/web-platform/ui/foundations';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { AccountShape } from '../logic/shared/index.ts';
import { AccountMenu, ThemeMenu } from '../../../view/shared/index.ts';

type Self = ViewPropsOf<typeof AccountShape>;

export function Menus({
  self,
  opens = 'below',
}: {
  readonly self: Self;
  readonly opens?: 'below' | 'beside';
}) {
  const { props, send } = self;
  return (
    <div
      className={cn(
        'flex items-center',
        opens === 'beside' ? 'flex-col gap-2' : 'gap-1',
      )}
    >
      <ThemeMenu opens={opens} />
      <AccountMenu
        opens={opens}
        active={props.active}
        others={props.others}
        busy={props.busy}
        switching={props.switching}
        failed={props.failed}
        onSwitch={(id) => send({ _tag: 'AccountChosen', id })}
        onAdd={() => send({ _tag: 'GoogleChosen' })}
        onSignOut={() => send({ _tag: 'SignOutChosen' })}
        onSignOutAll={() => send({ _tag: 'SignOutAllChosen' })}
      />
    </div>
  );
}

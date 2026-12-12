import { type ReactNode, useId, useState } from 'react';
import {
  Drawer,
  DrawerActions,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '../../../../ui/components/drawer/index.ts';
import { InstallActions, IosSteps } from './install-content.js';
import { useInstall } from './install.js';
import { useMediaQuery } from './media-query.js';

/**
 * A Drawer from the bottom on small screens, a corner card on larger ones;
 * manual steps on iOS Safari. Closing it any way, a swipe down and a tap
 * outside included, counts as a dismissal (30 days).
 */
export const InstallPrompt = (props: {
  readonly title?: string;
  readonly description?: string;
}): ReactNode => {
  const { state, prompt, dismiss } = useInstall();
  const compact = useMediaQuery('(max-width: 40rem)');
  const titleId = useId();
  // The Drawer shuts first and is dismissed once it has slid away.
  const [open, setOpen] = useState(true);
  if (state._tag !== 'Available' && state._tag !== 'ManualIos') return null;

  const manual = state._tag === 'ManualIos';
  const title = props.title ?? 'Install this app';
  const description =
    props.description ??
    'Add it to your home screen for quick access, even offline.';
  const actions = (
    <InstallActions
      manual={manual}
      onInstall={() => void prompt()}
      onDismiss={compact ? () => setOpen(false) : dismiss}
    />
  );

  if (compact) {
    return (
      <Drawer
        open={open}
        onOpenChange={setOpen}
        onOpenChangeComplete={(shown) => !shown && dismiss()}
      >
        <DrawerContent>
          <DrawerTitle>{title}</DrawerTitle>
          <DrawerDescription>{description}</DrawerDescription>
          {manual && <IosSteps />}
          <DrawerActions>{actions}</DrawerActions>
        </DrawerContent>
      </Drawer>
    );
  }

  // Not modal: an unasked-for invitation must not take focus from the page.
  return (
    <aside
      aria-labelledby={titleId}
      className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 flex w-full max-w-sm flex-col gap-4 rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-lg transition-[opacity,translate] duration-200 ease-out starting:translate-y-2 starting:opacity-0 motion-reduce:starting:translate-y-0"
    >
      <div className="flex flex-col gap-1">
        <h2 id={titleId} className="text-label">
          {title}
        </h2>
        <p className="text-caption text-muted-foreground">{description}</p>
      </div>
      {manual && <IosSteps />}
      <div className="flex justify-end gap-2">{actions}</div>
    </aside>
  );
};

import { claimUpdate, pwaIncluded, pwaName } from '@kestack/kabuki/pwa';
import { PwaProvider, useInstall, usePwa } from '@kestack/kabuki/react/pwa';
import { type ReactNode, useEffect } from 'react';
import { platform } from '../../../native/plugins/index.ts';
import { InstallPrompt } from './extras/index.js';
import { UpdatePrompt } from './status/index.js';

/** What the PWA asks of the reader: whether to take a new version, whether to install. */
export type PwaPrompts = {
  /**
   * What happens when a new version is ready.
   *
   * `off`, the default, draws nothing: the app says it where it chooses, as
   * a settings screen over `Updates` does. `prompt` asks in a toast before
   * reloading; `reload` reloads as soon as it is ready.
   */
  readonly update?: 'off' | 'prompt' | 'reload';
  /** `prompt`, the default, offers install once; `off` never does. */
  readonly install?: 'prompt' | 'off';
};

const inBrowser = () => {
  const { _tag } = platform();
  return _tag === 'Browser' || _tag === 'Pwa';
};

/**
 * Around the app: the worker, the Update Prompt and the Install Prompt, titled with the manifest's name.
 *
 * Only in a browser: a native app carries its website and updates it itself,
 * so no service worker is registered there.
 */
export function Pwa(props: {
  readonly children: ReactNode;
  readonly prompts?: PwaPrompts;
}) {
  if (!pwaIncluded() || !inBrowser()) return props.children;
  return <PwaOn prompts={props.prompts ?? {}}>{props.children}</PwaOn>;
}

function PwaOn(props: {
  readonly children: ReactNode;
  readonly prompts: PwaPrompts;
}) {
  useInstall();
  return (
    <PwaProvider>
      {props.children}
      {props.prompts.update === 'reload' && <ReloadOnUpdate />}
      {props.prompts.update === 'prompt' && <UpdatePrompt />}
      {props.prompts.install !== 'off' && (
        <InstallPrompt title={`Install ${pwaName()}`} />
      )}
    </PwaProvider>
  );
}

function ReloadOnUpdate() {
  const { status, version, applyUpdate } = usePwa();
  useEffect(() => {
    if (status._tag !== 'UpdateReady') return;
    if (claimUpdate(version.buildId)) void applyUpdate();
    else
      console.warn(
        'web-platform/pwa: a new version is still waiting after one try to take it; this page keeps running',
      );
  }, [status._tag, version.buildId, applyUpdate]);
  return null;
}

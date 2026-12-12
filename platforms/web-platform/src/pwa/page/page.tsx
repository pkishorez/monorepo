import { type ReactNode, useEffect } from 'react';
import { InstallPrompt, useInstall } from './extras/index.js';
import { pwaHead, pwaIncluded, pwaName } from './head/index.js';
import {
  claimUpdate,
  PwaProvider,
  UpdatePrompt,
  usePwa,
} from './status/index.js';

/** What the PWA asks of the reader: whether to take a new version, whether to install. */
export type PwaPrompts = {
  /** `prompt`, the default, asks before reloading; `reload` reloads as soon as a new version is ready. */
  readonly update?: 'prompt' | 'reload';
  /** `prompt`, the default, offers install once; `off` never does. */
  readonly install?: 'prompt' | 'off';
};

/** The manifest link, the Apple icon and title, the Splash if on, and the Build ID tags, for the Document's `head`. */
export function PwaHead() {
  if (!pwaIncluded()) return null;
  const { meta, links } = pwaHead();
  return (
    <>
      {meta.map((tag) => (
        <meta key={tag.name} {...tag} />
      ))}
      {links.map((link) => (
        <link key={link.href} {...link} />
      ))}
    </>
  );
}

/** Around the app: the worker, the Update Prompt and the Install Prompt, titled with the manifest's name. */
export function Pwa(props: {
  readonly children: ReactNode;
  readonly prompts?: PwaPrompts;
}) {
  if (!pwaIncluded()) return props.children;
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
      {props.prompts.update === 'reload' ? (
        <ReloadOnUpdate />
      ) : (
        <UpdatePrompt />
      )}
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

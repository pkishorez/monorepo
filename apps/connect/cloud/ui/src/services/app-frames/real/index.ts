import { Effect, Layer } from 'effect';
import { appUiPath } from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import { HANDSHAKE } from '@kestack/connect-contracts/cloud-ui/for-app-ui';
import { AppFrames } from '../contract/index.ts';
import type { Frame } from '../contract/index.ts';

const attribute = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

const pageFor = (script: string) =>
  `<!doctype html><html style="height:100%"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0;height:100%"><script type="module" src="${attribute(script)}"></script></body></html>`;

const loaded = (frame: HTMLIFrameElement) =>
  Effect.callback<void>((resume) => {
    const done = () => resume(Effect.void);
    frame.addEventListener('load', done, { once: true });
    return Effect.sync(() => frame.removeEventListener('load', done));
  });

const sandboxed = (
  cloud: string,
  { id, name, version }: Frame,
  into: HTMLElement,
) =>
  Effect.gen(function* () {
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts allow-forms');
    frame.title = name;
    frame.className = 'size-full border-0';
    frame.srcdoc = pageFor(`${cloud}${appUiPath(id, version)}`);
    const arrived = loaded(frame);
    yield* Effect.acquireRelease(
      Effect.sync(() => into.append(frame)),
      () => Effect.sync(() => frame.remove()),
    );
    yield* arrived;
    return frame;
  });

export const sandboxedAppFramesLayer = (cloud: string) =>
  Layer.succeed(AppFrames)({
    show: (shown, into, port) =>
      Effect.flatMap(sandboxed(cloud, shown, into), (frame) =>
        Effect.sync(() =>
          frame.contentWindow?.postMessage({ _tag: HANDSHAKE }, '*', [port]),
        ),
      ),
  });

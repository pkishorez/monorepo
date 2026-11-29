import type { ComponentType, ReactNode } from 'react';
import { Start } from '@kestack/kabuki/start';
import type { DocumentProps } from '@kestack/kabuki/start/types';
import { Pwa, PwaHead, type PwaPrompts } from '../../pwa/page/index.ts';
import { DEVICE_SCRIPT } from '../../ui-deprecated/input/device/index.ts';
import { FontPreload } from '../../ui-deprecated/theme/index.ts';

// Drawn under the notch and home bar, which the App Shell pads for; the
// on-screen keyboard shrinks the page rather than covering it; and never
// zoomed, as an app is not.
const VIEWPORT =
  'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover, interactive-widget=resizes-content';

// iOS Safari zooms on a pinch whatever the viewport says: its gesture
// events, which only Safari sends, are stopped.
const NO_ZOOM_SCRIPT = `for(const t of['gesturestart','gesturechange'])addEventListener(t,e=>e.preventDefault(),{passive:false})`;

/*
 * The Document for an app on Kabuki Start, with the Web Platform's look
 * ready before the first paint:
 *
 * 1. Font    Inter preloaded, with a fallback sized to match it, so text
 *            never moves when Inter arrives; see `theme/font.tsx`.
 * 2. Theme   the Theme's script, which puts the kept theme on `<html>`
 *            before the body paints, and which React is told to expect.
 * 3. Device  the script that marks `<html>` with `data-keyboard` and
 *            `data-touch`, for the `keyboard:` and `touch:` variants.
 * 4. Screen  the viewport drawn under the notch and home bar, which the
 *            App Shell pads for, and never zoomed: no pinch, no double
 *            tap, no zoom into a field it focuses, iOS's included.
 * 5. PWA     the manifest and the Build ID in the head, and around the
 *            app the worker, the Update Prompt and the Install Prompt,
 *            unless `prompts` turns them off; nothing in a build
 *            `app({ pwa: false })` made.
 *
 * Start's own parts sit where Start wants them: `<Start.Head />` first in
 * the head, `<Start.Scripts />` last in the body.
 */

export interface DocumentOptions {
  /**
   * The app's Theme, from `createTheme` in `ui/foundations`, or the
   * deprecated UI's for an app not yet moved: only its `Script` is used.
   */
  readonly theme: { readonly Script: ComponentType };
  /** More for the head, after the Web Platform's, such as the favicon. */
  readonly head?: ReactNode;
  /** Default: `en`. */
  readonly lang?: string;
  /** What sits around every page, inside the PWA, such as devtools. */
  readonly around?: (app: ReactNode) => ReactNode;
  /** Whether the PWA asks before reloading into a new version, and offers install. Both by default. */
  readonly prompts?: PwaPrompts;
}

/**
 * The HTML around a Kabuki Start app, for `Start.app({ document })`:
 * `document({ theme: Theme })`.
 */
export const document = ({
  theme,
  head,
  lang = 'en',
  around = (app) => app,
  prompts,
}: DocumentOptions): ComponentType<DocumentProps> =>
  function Document({ children }) {
    return (
      <html lang={lang} suppressHydrationWarning>
        <head>
          <Start.Head viewport={VIEWPORT} />
          <FontPreload />
          <theme.Script />
          <script dangerouslySetInnerHTML={{ __html: DEVICE_SCRIPT }} />
          <script dangerouslySetInnerHTML={{ __html: NO_ZOOM_SCRIPT }} />
          <PwaHead />
          {head}
        </head>
        <body>
          <Pwa {...(prompts ? { prompts } : {})}>{around(children)}</Pwa>
          <Start.Scripts />
        </body>
      </html>
    );
  };

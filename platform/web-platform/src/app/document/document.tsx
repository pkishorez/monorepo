import { useEffect, type ComponentType, type ReactNode } from 'react';
import { Start } from '@kestack/kabuki/react/start';
import type { DocumentProps } from '@kestack/kabuki/react/start/types';
import { Pwa, PwaHead, type PwaPrompts } from '../pwa/page/index.ts';
import { DEVICE_SCRIPT } from '../../ui/foundations/device/index.ts';
import { watchKeyboard } from '../../ui/foundations/keyboard/index.ts';
import { FontPreload } from '../../ui/foundations/theme/index.ts';

const VIEWPORT =
  'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover, interactive-widget=resizes-content';

const NO_ZOOM_SCRIPT = `for(const t of['gesturestart','gesturechange'])addEventListener(t,e=>e.preventDefault(),{passive:false})`;

export interface DocumentOptions {
  /** The app's Theme, from `createTheme` in `theme`: only its `Script` is used. */
  readonly theme: { readonly Script: ComponentType };
  /** More for the head, after the Web Platform's, such as the favicon. */
  readonly head?: ReactNode;
  /** Default: `en`. */
  readonly lang?: string;
  /** What sits around the app, inside the PWA, such as devtools. */
  readonly around?: (app: ReactNode) => ReactNode;
  /** Whether the PWA asks before reloading into a new version and offers install, both by default. */
  readonly prompts?: PwaPrompts;
}

/** What `document()` gives, to spread into `Start.app`. */
export interface DocumentParts {
  /** The HTML around `#root`: the head the Web Platform needs. */
  readonly document: ComponentType<DocumentProps>;
  /** The PWA and its prompts around the app, inside `#root`. */
  readonly around: (app: ReactNode) => ReactNode;
}

function Keyboard() {
  useEffect(watchKeyboard, []);
  return null;
}

/**
 * The Web Platform's HTML and PWA around a Kabuki Start app.
 *
 * Spread it into the app: `Start.app({ routed, ...document({ theme: Theme }) })`.
 */
export const document = ({
  theme,
  head,
  lang = 'en',
  around = (app) => app,
  prompts,
}: DocumentOptions): DocumentParts => ({
  document: function Document({ children }) {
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
          {children}
          <Start.Scripts />
        </body>
      </html>
    );
  },
  around: (app) => (
    <Pwa {...(prompts ? { prompts } : {})}>
      <Keyboard />
      {around(app)}
    </Pwa>
  ),
});

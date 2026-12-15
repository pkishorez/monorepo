import { PwaHead } from '@kestack/kabuki/pwa';
import { Start } from '@kestack/kabuki/start';
import type { DocumentProps } from '@kestack/kabuki/start/types';
import { EARLY_READ_SCRIPT } from '../pages/index.ts';

const RELOAD_WHEN_BACK_RESTORES_IT = `addEventListener('pageshow',function(e){if(e.persisted)location.reload()})`;

const SET_THEME_BEFORE_PAINT = `var t=/(?:^|;\\s*)theme=(light|dark)(?:;|$)/.exec(document.cookie);document.documentElement.dataset.theme=t?t[1]:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'`;

export default function Document({ children }: DocumentProps) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <meta name="referrer" content="strict-origin-when-cross-origin" />
        <script dangerouslySetInnerHTML={{ __html: EARLY_READ_SCRIPT }} />
        <Start.Head />
        <PwaHead />
        <script dangerouslySetInnerHTML={{ __html: SET_THEME_BEFORE_PAINT }} />
        <script
          dangerouslySetInnerHTML={{ __html: RELOAD_WHEN_BACK_RESTORES_IT }}
        />
      </head>
      <body>
        {children}
        <Start.Scripts />
      </body>
    </html>
  );
}

import { Start } from '@kestack/kabuki/next/start';
import type { DocumentProps } from '@kestack/kabuki/next/start/types';
import { oauthInOneParam } from '../pages/api/index.ts';

const RELOAD_WHEN_BACK_RESTORES_IT = `addEventListener('pageshow',function(e){if(e.persisted)location.reload()})`;

const SET_THEME_BEFORE_PAINT = `var t=/(?:^|;\\s*)theme=(light|dark)(?:;|$)/.exec(document.cookie);document.documentElement.dataset.theme=t?t[1]:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'`;

const OAUTH_QUERY_IN_ONE_PARAM = `var s=(${String(oauthInOneParam)})(location.search);if(s!==null)history.replaceState(history.state,'',location.pathname+s+location.hash)`;

export default function Document({ children }: DocumentProps) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <meta name="referrer" content="strict-origin-when-cross-origin" />
        <Start.Head />
        <script dangerouslySetInnerHTML={{ __html: SET_THEME_BEFORE_PAINT }} />
        <script
          dangerouslySetInnerHTML={{ __html: OAUTH_QUERY_IN_ONE_PARAM }}
        />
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

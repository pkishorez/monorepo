import {
  StrictMode,
  useEffect,
  useLayoutEffect,
  useSyncExternalStore,
} from 'react';
import { createRoot } from 'react-dom/client';
import { themeScript } from '@kestack/web-platform/theme/script';
import {
  DEVICE_SCRIPT,
  schemeOf,
  setReduceMotion,
  THEME_ATTRIBUTE,
  THEMES,
} from '@kestack/web-platform/ui/foundations';
import { ASKED, CARDS_PROTOCOL, openCardLine, TOLD } from '../connect/index.ts';
import type { AppCardsDefinition } from './define.ts';
import { cardRows } from './rows.ts';
import type { CardRows, Seen } from './rows.ts';

interface HostContext {
  readonly theme?: 'light' | 'dark';
  readonly reduceMotion?: 'on' | 'off';
}

const page = document.documentElement;

const SEE_THROUGH = 'html,body{margin:0;background:transparent!important}';

const run = (code: string) => {
  const script = document.createElement('script');
  script.textContent = code;
  document.head.append(script);
};

const lookLike = ({ theme, reduceMotion }: HostContext) => {
  const now = THEMES.find((one) => one === page.getAttribute(THEME_ATTRIBUTE));
  const like = THEMES.find((one) => schemeOf(one) === theme);
  if (like !== undefined && (now === undefined || schemeOf(now) !== theme)) {
    page.setAttribute(THEME_ATTRIBUTE, like);
    page.style.colorScheme = schemeOf(like);
  }
  if (reduceMotion !== undefined) setReduceMotion(reduceMotion);
};

function Cards({
  definition,
  rows,
  onDrawn,
}: {
  readonly definition: AppCardsDefinition;
  readonly rows: CardRows;
  readonly onDrawn: () => void;
}) {
  const seen = useSyncExternalStore(rows.watch, rows.seen);
  useLayoutEffect(onDrawn, [seen, onDrawn]);
  return seen === null ? null : (
    <Shown definition={definition} rows={rows} seen={seen} />
  );
}

function Shown({
  definition,
  rows,
  seen,
}: {
  readonly definition: AppCardsDefinition;
  readonly rows: CardRows;
  readonly seen: Seen;
}) {
  useEffect(() => onSeen(document.body, rows.refresh), [rows]);
  const Card = definition.cards[seen.collection]!;
  return (
    <>
      {seen.rows.length === 0 ? (
        <p style={QUIET}>Nothing here any more.</p>
      ) : (
        <Card rows={seen.rows} change={rows.change as never} />
      )}
      {seen.problem !== null && (
        <p role="alert" style={PROBLEM}>
          {seen.problem}
        </p>
      )}
    </>
  );
}

const LINE = {
  margin: 0,
  padding: '0.75rem 0',
  fontSize: '0.875rem',
  textWrap: 'pretty',
} as const;

const QUIET = { ...LINE, color: 'var(--muted-foreground)' };

const PROBLEM = { ...LINE, color: 'var(--destructive)' };

const onSeen = (element: HTMLElement, isSeen: () => void) => {
  const watch = new IntersectionObserver((entries) => {
    if (entries.some(({ isIntersecting }) => isIntersecting)) isSeen();
  });
  watch.observe(element);
  return () => watch.disconnect();
};

export const mountAppCards = (definition: AppCardsDefinition): void => {
  run(themeScript());
  run(DEVICE_SCRIPT);
  const look = document.createElement('style');
  look.textContent = SEE_THROUGH;
  document.head.append(look);
  const root = document.createElement('div');
  root.style.cssText = 'display:flow-root;padding-inline:1rem';
  document.body.append(root);

  const rows = cardRows(definition.contract, (name, args) =>
    chat.ask(ASKED.tool, { name, arguments: args }),
  );
  const chat = openCardLine(window.parent, {
    ping: () => ({}),
    [ASKED.end]: () => ({}),
    [TOLD.context]: lookLike,
    [TOLD.input]: ({ arguments: args = {} }) => rows.ask(args),
    [TOLD.result]: rows.show,
  });
  const tellSize = () => {
    const { width, height } = root.getBoundingClientRect();
    if (height > 0)
      chat.tell(TOLD.size, {
        width: Math.ceil(width),
        height: Math.ceil(height),
      });
  };
  createRoot(root).render(
    <StrictMode>
      <Cards definition={definition} rows={rows} onDrawn={tellSize} />
    </StrictMode>,
  );
  new ResizeObserver(tellSize).observe(root);
  void chat
    .ask(ASKED.begin, {
      protocolVersion: CARDS_PROTOCOL,
      appInfo: { name: 'cards', version: '1.0.0' },
      appCapabilities: {},
    })
    .then((answer) => {
      const { hostContext = {} } = (answer ?? {}) as {
        readonly hostContext?: HostContext;
      };
      lookLike(hostContext);
      chat.tell(TOLD.ready, {});
    });
};

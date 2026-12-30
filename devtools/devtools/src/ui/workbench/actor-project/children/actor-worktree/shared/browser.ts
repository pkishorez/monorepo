import type { WorkbenchBrowser } from '../../../../replica/index.js';
import type { Summary } from '../../../shared/index.js';

const NAMES_KABUKI_ADDS = ['kabuki-session', 'devtools'];

export const browserTitle = ({
  number,
  kind,
}: Pick<WorkbenchBrowser, 'number' | 'kind'>) =>
  kind === 'Safari' ? `Safari ${number}` : `Browser ${number}`;

export const pageShown = (url: string) => {
  if (!URL.canParse(url)) return url;
  const page = new URL(url);
  NAMES_KABUKI_ADDS.forEach((name) => page.searchParams.delete(name));
  return `${page.host}${page.pathname}${page.search}${page.hash}`;
};

const pathShown = (url: string) => {
  const shown = pageShown(url);
  return shown.includes('/') ? shown.slice(shown.indexOf('/')) : shown;
};

export const browserStatus = ({
  kind,
  status,
  url,
  problem,
}: WorkbenchBrowser): Pick<Summary, 'tone' | 'text'> => {
  if (status === 'Open') return { tone: 'ready', text: `At ${pathShown(url)}` };
  if (status === 'Failed')
    return { tone: 'failed', text: problem ?? 'It closed by itself.' };
  if (status === 'Downloading')
    return { tone: 'busy', text: `Downloading ${kind}, once…` };
  return {
    tone: 'busy',
    text: status === 'Opening' ? 'Opening…' : 'Stopping…',
  };
};

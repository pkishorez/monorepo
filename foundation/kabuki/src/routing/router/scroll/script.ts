import { STORAGE } from './session.ts';

function restore(storage: string, state: string, key?: string) {
  let byKey: Record<
    string,
    Record<string, { scrollX: number; scrollY: number }>
  >;
  try {
    byKey = JSON.parse(sessionStorage.getItem(storage) || '{}');
  } catch {
    return;
  }
  const entries =
    byKey?.[
      key || (history.state as Record<string, string> | null)?.[state] || ''
    ];
  let windowRestored = false;
  for (const selector in entries) {
    const { scrollX, scrollY } = entries[selector] ?? {};
    if (!Number.isFinite(scrollX) || !Number.isFinite(scrollY)) continue;
    if (selector === 'window') {
      scrollTo(scrollX!, scrollY!);
      windowRestored = true;
    } else {
      try {
        const element = document.querySelector(selector);
        if (element) {
          element.scrollLeft = scrollX!;
          element.scrollTop = scrollY!;
        }
      } catch {}
    }
  }
  if (windowRestored) return;
  const hash = location.hash.slice(1);
  if (hash) {
    document.getElementById(decodeURIComponent(hash))?.scrollIntoView();
    return;
  }
  scrollTo(0, 0);
}

const safe = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');

export const scriptFor = (state: string, key?: string) =>
  `(${restore.toString()})(${safe(STORAGE)},${safe(state)}${key === undefined ? '' : `,${safe(key)}`})`;

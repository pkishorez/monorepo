import { useEffect, useMemo, useState } from 'react';
import type { RefObject } from 'react';
import {
  highlightLines,
  languageOf,
  MOST,
  parserOf,
  plainLines,
} from './highlight.ts';
import type { Line, Parser } from './highlight.ts';

const HIGHLIGHT_BEFORE_ON_SCREEN = '400px';

const leavePlain = () => undefined;

/** Whether the element has come near the screen; once it has, it stays true. */
export function useSeen(element: RefObject<Element | null>): boolean {
  const [seen, setSeen] = useState(
    () => typeof IntersectionObserver === 'undefined',
  );
  useEffect(() => {
    const target = element.current;
    if (seen || target === null) return;
    const watch = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
      },
      { rootMargin: HIGHLIGHT_BEFORE_ON_SCREEN },
    );
    watch.observe(target);
    return () => watch.disconnect();
  }, [element, seen]);
  return seen;
}

/**
 * The lines of `code` in `language`, highlighted once `ready`, or plain
 * while not, while its parser loads, or where no language is known.
 */
export function useHighlight(
  code: string,
  language: string | undefined,
  ready: boolean,
): ReadonlyArray<Line> {
  const found = useMemo(() => languageOf(language), [language]);
  const [loaded, setLoaded] = useState<{
    readonly language: typeof found;
    readonly parser: Parser;
  } | null>(null);
  const wanted = ready && found !== null && code.length <= MOST;
  useEffect(() => {
    if (!wanted || found === null || loaded?.language === found) return;
    let live = true;
    void Promise.resolve(parserOf(found)).then(
      (parser) => live && setLoaded({ language: found, parser }),
      leavePlain,
    );
    return () => {
      live = false;
    };
  }, [wanted, found, loaded]);
  const parser = loaded?.language === found ? loaded.parser : null;
  return useMemo(
    () =>
      wanted && parser !== null
        ? highlightLines(code, parser)
        : plainLines(code),
    [wanted, parser, code],
  );
}

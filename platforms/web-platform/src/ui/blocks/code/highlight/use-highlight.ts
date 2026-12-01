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

/*
 * Source as lines to draw: plain at first, and highlighted only once it
 * is near the screen and has finished arriving, so code scrolled past is
 * never parsed, and code still streaming is parsed once, at its end.
 * Once highlighted, it stays so while its text stays the same.
 */

/** How far off the screen code starts to be highlighted, so it is done as it scrolls in. */
const NEAR = '400px';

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
      { rootMargin: NEAR },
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
      // A language that fails to load leaves its code plain.
      () => undefined,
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

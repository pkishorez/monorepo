import { ChevronDownIcon } from 'lucide-react';
import {
  THEMES,
  THEME_ATTRIBUTE,
  THEME_DEFINITIONS,
} from '@kestack/web-platform/ui/foundations';
import type { Theme } from '@kestack/web-platform/ui/foundations';
import { showTheme, useShownTheme } from './shown-theme.ts';

/*
 * Which of the new UI's themes the demos are shown in. It sits at the top
 * of the page and stays pinned under the header while the page scrolls,
 * so a demo can be compared across themes without going back. The
 * dropdown is a native select under a drawn button: a phone opens its
 * own picker, and the select's 16px text keeps iOS from zooming in.
 */

export function ThemeSwitch() {
  const theme = useShownTheme();
  const about = THEME_DEFINITIONS.find((entry) => entry.name === theme)?.about;
  return (
    <div
      data-sticky-theme-switch
      className="sticky top-14 z-sticky -mx-2 mb-6 flex items-center gap-3 bg-background/85 px-2 py-2 backdrop-blur"
    >
      <p
        title={about}
        className="min-w-0 flex-1 truncate text-sm text-muted-foreground"
      >
        {about}
      </p>
      <div className="relative inline-flex h-9 shrink-0 items-center gap-2 rounded-full border border-border ps-3 pe-8 text-sm font-medium capitalize has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
        <span
          aria-hidden
          {...{ [THEME_ATTRIBUTE]: theme }}
          className="size-2.5 rounded-full border border-current/30"
          style={{ background: 'var(--background)' }}
        />
        {theme}
        <ChevronDownIcon
          aria-hidden
          className="pointer-events-none absolute end-2.5 size-4 text-muted-foreground"
        />
        <select
          aria-label="Theme"
          value={theme}
          onChange={(event) => showTheme(event.target.value as Theme)}
          className="absolute inset-0 cursor-pointer appearance-none text-base opacity-0"
        >
          {THEMES.map((option) => (
            <option key={option} value={option}>
              {option.charAt(0).toUpperCase() + option.slice(1)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

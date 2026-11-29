import {
  THEMES,
  THEME_ATTRIBUTE,
  THEME_DEFINITIONS,
} from '@kestack/web-platform/ui/foundations';
import { showTheme, useShownTheme } from './shown-theme.ts';

/*
 * Which of the new UI's themes the colors below are shown in, each with a dot
 * of its own page color. It stays at the top while the page scrolls, so a
 * group can be compared across themes without going back.
 */

export function ThemeSwitch() {
  const theme = useShownTheme();
  const about = THEME_DEFINITIONS.find((entry) => entry.name === theme)?.about;
  return (
    <div
      data-sticky-theme-switch
      className="sticky top-14 z-10 -mx-2 flex flex-wrap items-center justify-between gap-2 bg-background/85 px-2 py-2.5 backdrop-blur"
    >
      <p
        title={about}
        className="min-w-0 flex-1 basis-60 truncate text-sm text-muted-foreground"
      >
        <span className="font-medium text-foreground capitalize">{theme}</span>
        {' · '}
        {about}
      </p>
      <div
        role="group"
        aria-label="Theme"
        className="inline-flex flex-wrap rounded-full border border-border p-0.5"
      >
        {THEMES.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === theme}
            onClick={() => showTheme(option)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium capitalize transition-colors duration-150 ${
              option === theme
                ? 'bg-foreground text-background'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <span
              aria-hidden
              {...{ [THEME_ATTRIBUTE]: option }}
              className="size-2.5 rounded-full border border-current/30"
              style={{ background: 'var(--background)' }}
            />
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

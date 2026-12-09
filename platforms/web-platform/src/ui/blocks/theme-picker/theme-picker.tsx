import { CheckIcon } from 'lucide-react';
import { useState } from 'react';
import { cn, THEMES, THEME_DEFINITIONS } from '../../foundations/index.ts';
import type { Theme } from '../../foundations/index.ts';
import { Button } from '../../components/button/index.ts';
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '../../components/popover/index.ts';
import {
  CHECK_CLASS,
  NAME_CLASS,
  NAME_SCHEME_CLASS,
  NAME_TITLE_CLASS,
  OPTION_CLASS,
  PANEL_CLASS,
  PREVIEW_ACCENT_CLASS,
  PREVIEW_BODY_CLASS,
  PREVIEW_CLASS,
  PREVIEW_EDGE,
  PREVIEW_LINE_CLASS,
  PREVIEW_SIDEBAR_CLASS,
  SWATCH_CLASS,
  TITLE_CLASS,
} from './styles.ts';

/*
 * A button that opens the themes to pick from, each a row with a small
 * window of the app in that theme, its name, and whether it is light or
 * dark, the one shown ticked. A pick shows at once and shuts the panel. It holds no theme
 * itself: give it the one shown and what to do with a pick, such as an
 * app's `useTheme().setTheme`.
 */

export interface ThemePickerProps<Picked extends Theme> {
  /** The theme shown now, which may be one not on offer. */
  readonly value: Theme;
  /** Called with the theme picked, one of `themes`. */
  readonly onValueChange: (theme: Picked) => void;
  /** The themes on offer, in this order. Default: every theme. */
  readonly themes?: ReadonlyArray<Picked>;
  /** The button's name for screen readers. Default: "Theme". */
  readonly label?: string;
  /** Added last to the button's classes. */
  readonly className?: string;
}

const definitionOf = (theme: Theme) =>
  THEME_DEFINITIONS.find((entry) => entry.name === theme)!;

const titleOf = (theme: Theme) => theme[0]!.toUpperCase() + theme.slice(1);

export function ThemePicker<Picked extends Theme = Theme>({
  value,
  onValueChange,
  themes = THEMES as ReadonlyArray<Picked>,
  label = 'Theme',
  className,
}: ThemePickerProps<Picked>) {
  const [open, setOpen] = useState(false);
  const shown = definitionOf(value).values;
  return (
    <Popover open={open} onOpenChange={setOpen} modal={false}>
      <PopoverTrigger
        aria-label={label}
        render={
          <Button
            variant="ghost"
            size="icon"
            className={cn('shrink-0', className)}
          />
        }
      >
        <span
          aria-hidden
          className={SWATCH_CLASS}
          style={{
            background: `linear-gradient(135deg, ${shown.background} 50%, ${shown.foreground} 50%)`,
          }}
        />
      </PopoverTrigger>
      <PopoverContent align="end" className={PANEL_CLASS}>
        <PopoverTitle className={TITLE_CLASS}>{label}</PopoverTitle>
        {themes.map((theme) => {
          const { scheme } = definitionOf(theme);
          const current = theme === value;
          return (
            <button
              key={theme}
              type="button"
              aria-pressed={current}
              onClick={() => {
                onValueChange(theme);
                setOpen(false);
              }}
              className={OPTION_CLASS}
            >
              <Preview theme={theme} />
              <span className={NAME_CLASS}>
                <span className={NAME_TITLE_CLASS}>{titleOf(theme)}</span>
                <span className={NAME_SCHEME_CLASS}>
                  {scheme === 'dark' ? 'Dark' : 'Light'}
                </span>
              </span>
              {current && <CheckIcon aria-hidden className={CHECK_CLASS} />}
            </button>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}

/** A small window of the app in `theme`: its background, sidebar, color and ink. */
function Preview({ theme }: { readonly theme: Theme }) {
  const { scheme, values } = definitionOf(theme);
  return (
    <span
      aria-hidden
      className={cn(PREVIEW_CLASS, PREVIEW_EDGE[scheme])}
      style={{ background: values.background }}
    >
      <span
        className={PREVIEW_SIDEBAR_CLASS}
        style={{ background: values.sidebar }}
      >
        <span
          className={PREVIEW_ACCENT_CLASS}
          style={{ background: values['sidebar-primary'] }}
        />
      </span>
      <span className={PREVIEW_BODY_CLASS}>
        <span
          className={cn(PREVIEW_LINE_CLASS, 'w-4')}
          style={{ background: values.foreground }}
        />
        <span
          className={cn(PREVIEW_LINE_CLASS, 'w-5.5')}
          style={{ background: values['muted-foreground'] }}
        />
        <span
          className={cn(PREVIEW_LINE_CLASS, 'w-3')}
          style={{ background: values['muted-foreground'] }}
        />
      </span>
    </span>
  );
}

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
  ACCENT_CLASS,
  CHECK_CLASS,
  EDGE,
  OPTION_CLASS,
  PANEL_CLASS,
  SWATCH_CLASS,
  TITLE_CLASS,
} from './styles.ts';

/*
 * A button that opens the themes to pick from, each a row painted in its
 * own background and ink with its accent at the start, the one shown
 * ringed. A pick shows at once and shuts the panel. It holds no theme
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
          const { scheme, values } = definitionOf(theme);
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
              className={cn(OPTION_CLASS, EDGE[scheme])}
              style={{
                background: values.background,
                color: values.foreground,
                colorScheme: scheme,
              }}
            >
              <span
                aria-hidden
                className={ACCENT_CLASS}
                style={{
                  background: values.primary,
                  color: values['primary-foreground'],
                }}
              >
                Aa
              </span>
              {titleOf(theme)}
              {current && <CheckIcon aria-hidden className={CHECK_CLASS} />}
            </button>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}

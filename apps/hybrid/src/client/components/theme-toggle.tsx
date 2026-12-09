import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { THEME_DEFINITIONS } from '@kestack/web-platform/ui/foundations';
import { MoonIcon, SunIcon } from 'lucide-react';
import { Theme } from './theme.ts';

type ThemeName = (typeof THEME_DEFINITIONS)[number]['name'];

/**
 * Picks any of the site's themes from a menu, each shown by its name and a
 * swatch of its own background and ink. The button's icon follows
 * `<html>`, so it is right from the first paint.
 */
export function ThemeToggle() {
  const { theme, setTheme } = Theme.useTheme();
  return (
    <Menu>
      <MenuTrigger
        aria-label="Theme"
        render={
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 text-muted-foreground"
          />
        }
      >
        <MoonIcon className="dark:hidden" />
        <SunIcon className="hidden dark:block" />
      </MenuTrigger>
      <MenuContent align="end">
        <MenuRadioGroup
          value={theme}
          onValueChange={(next) => setTheme(next as ThemeName)}
        >
          {THEME_DEFINITIONS.map(({ name, values }) => (
            <MenuRadioItem key={name} value={name}>
              <span
                aria-hidden
                className="grid size-4 shrink-0 place-items-center rounded-full outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10"
                style={{ background: values.background }}
              >
                <span
                  className="size-1.5 rounded-full"
                  style={{ background: values.foreground }}
                />
              </span>
              {name[0]!.toUpperCase() + name.slice(1)}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

import { MoonIcon, SunIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { schemeOf, THEMES } from '@kestack/web-platform/ui/foundations';
import { Theme } from './theme.ts';

const named = (theme: string) => theme.charAt(0).toUpperCase() + theme.slice(1);

export function ThemeMenu({
  opens = 'below',
}: {
  readonly opens?: 'below' | 'beside';
}) {
  const { theme, scheme, setTheme } = Theme.useTheme();
  const Icon = scheme === 'dark' ? MoonIcon : SunIcon;
  return (
    <Menu>
      <MenuTrigger
        render={<Button variant="ghost" size="icon" />}
        aria-label={`Appearance: ${named(theme)}`}
      >
        <Icon aria-hidden />
      </MenuTrigger>
      <MenuContent
        side={opens === 'below' ? 'bottom' : 'right'}
        align="end"
        className="w-48"
      >
        <MenuRadioGroup
          value={theme}
          onValueChange={(picked: unknown) => {
            const chosen = THEMES.find((name) => name === picked);
            if (chosen !== undefined) setTheme(chosen);
          }}
        >
          <MenuGroupLabel>Appearance on this device</MenuGroupLabel>
          {THEMES.map((name) => (
            <MenuRadioItem key={name} value={name} closeOnSelect>
              <span className="flex flex-1 items-center justify-between gap-3">
                {named(name)}
                {name !== schemeOf(name) && (
                  <span className="text-caption text-muted-foreground">
                    {named(schemeOf(name))}
                  </span>
                )}
              </span>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

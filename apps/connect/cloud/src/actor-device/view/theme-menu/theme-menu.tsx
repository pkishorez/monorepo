import { Palette } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { THEMES } from '@kestack/web-platform/ui/foundations';
import { Theme } from '../shared/index.ts';

export function ThemeMenu() {
  const { theme, setTheme } = Theme.useTheme();
  return (
    <Menu>
      <MenuTrigger
        render={<Button variant="ghost" size="icon" />}
        aria-label={`Theme: ${theme}`}
      >
        <Palette aria-hidden="true" />
      </MenuTrigger>
      <MenuContent align="end" className="w-44">
        <MenuRadioGroup
          value={theme}
          onValueChange={(picked: unknown) => {
            const chosen = THEMES.find((name) => name === picked);
            if (chosen !== undefined) setTheme(chosen);
          }}
        >
          <MenuGroupLabel>Theme</MenuGroupLabel>
          {THEMES.map((name) => (
            <MenuRadioItem key={name} value={name} className="capitalize">
              {name}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

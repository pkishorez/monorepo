import { ThemePicker } from '@kestack/web-platform/ui/blocks/theme-picker';
import { Theme } from './theme.ts';

export function ThemeToggle() {
  const { theme, setTheme } = Theme.useTheme();
  return (
    <ThemePicker label="Website theme" value={theme} onValueChange={setTheme} />
  );
}

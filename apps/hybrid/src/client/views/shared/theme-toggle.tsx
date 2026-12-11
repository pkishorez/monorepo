import { ThemePicker } from '@kestack/web-platform/ui/blocks/theme-picker';
import { Theme } from './theme.ts';

export function ThemeToggle() {
  const { theme, setTheme } = Theme.useTheme();
  return <ThemePicker value={theme} onValueChange={setTheme} />;
}

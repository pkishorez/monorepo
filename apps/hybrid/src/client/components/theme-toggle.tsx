import { ThemePicker } from '@kestack/web-platform/ui/blocks/theme-picker';
import { Theme } from './theme.ts';

/** Picks any of the site's themes, from web-platform's Theme Picker. */
export function ThemeToggle() {
  const { theme, setTheme } = Theme.useTheme();
  return <ThemePicker value={theme} onValueChange={setTheme} />;
}

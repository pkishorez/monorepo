import { createTheme } from '@kestack/web-platform/theme';
import { ThemePicker } from '@kestack/web-platform/ui/blocks/theme-picker';

const Theme = createTheme({ defaultTheme: 'dark' });

export function ThemeToggle() {
  const { theme, setTheme } = Theme.useTheme();
  return <ThemePicker value={theme} onValueChange={setTheme} />;
}

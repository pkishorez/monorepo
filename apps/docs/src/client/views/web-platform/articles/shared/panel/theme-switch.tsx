import { ThemePicker } from '@kestack/web-platform/ui/blocks/theme-picker';
import { showTheme, useShownTheme } from '../../../shared/index.ts';

export function ThemeSwitch() {
  const theme = useShownTheme();
  return (
    <div
      data-sticky-theme-switch
      className="sticky top-14 z-sticky mb-5 flex items-center justify-between gap-2 border-b border-border bg-background/95 py-1 backdrop-blur"
    >
      <span className="text-control font-medium">Playground theme</span>
      <ThemePicker
        label="Playground theme"
        value={theme}
        onValueChange={showTheme}
        showName
      />
    </div>
  );
}

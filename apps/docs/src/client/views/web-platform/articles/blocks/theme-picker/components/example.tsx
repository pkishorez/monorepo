import { ThemePicker } from '@kestack/web-platform/ui/blocks/theme-picker';
import {
  THEME_ATTRIBUTE,
  type Theme,
} from '@kestack/web-platform/ui/foundations';
import { useState } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

export function Sample() {
  const [value, pick] = useState<Theme>('paper');
  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-3 p-2">
        <div
          {...{ [THEME_ATTRIBUTE]: value }}
          className="flex-1 rounded-xl border border-border bg-background p-4 text-foreground"
        >
          <p className="text-label">Field notes</p>
          <p className="text-caption text-muted-foreground">
            Friday · 3 photos
          </p>
        </div>
        <ThemePicker
          label="Card theme"
          value={value}
          onValueChange={pick}
          showName
        />
      </div>
    </Panel>
  );
}

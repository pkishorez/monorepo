import { describe, expect, it } from 'vitest';
import { mainSource } from '../bundle.ts';

describe('the main script', () => {
  it("starts the shell with the app's config, URL and every desktop half", () => {
    const source = mainSource(
      '/app/shell.config.ts',
      'https://notes.example.app',
      ['@x/download/desktop', '@x/tray/desktop'],
    );
    expect(source).toContain('import shell from "/app/shell.config.ts";');
    expect(source).toContain('import plugin0 from "@x/download/desktop";');
    expect(source).toContain('import plugin1 from "@x/tray/desktop";');
    expect(source).toContain('plugins: [plugin0, plugin1]');
    expect(source).toContain('url: "https://notes.example.app"');
  });
});

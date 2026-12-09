import type { PageOf } from '../contract/index.ts';

const titleOf = (plugin: string) =>
  plugin.charAt(0).toUpperCase() + plugin.slice(1);

const escaped = (text: string) =>
  text.replace(/[&<>"]/g, (found) => `&#${found.charCodeAt(0)};`);

export const placeholderOf = ({ plugin, computer }: PageOf) => {
  const title = escaped(titleOf(plugin));
  const where = escaped(
    computer === null
      ? `${plugin}-plugin.<your domain>`
      : `${plugin}--<computer>-plugin.<your domain>`,
  );
  const html = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
  :root { color-scheme: light dark; --ink: oklch(0.145 0 0); --muted: oklch(0.5 0 0); --line: oklch(0.922 0 0); --paper: oklch(1 0 0); }
  @media (prefers-color-scheme: dark) { :root { --ink: oklch(0.985 0 0); --muted: oklch(0.708 0 0); --line: oklch(1 0 0 / 10%); --paper: oklch(0.145 0 0); } }
  * { box-sizing: border-box; }
  html, body { height: 100%; margin: 0; }
  body { display: grid; place-items: center; padding: 24px; background: var(--paper); color: var(--ink); font: 16px/1.5 Inter, ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
  main { max-width: 22rem; display: grid; gap: 8px; text-align: center; }
  h1 { margin: 0; font-size: 20px; line-height: 28px; font-weight: 600; text-wrap: balance; }
  p { margin: 0; color: var(--muted); font-size: 14px; line-height: 20px; text-wrap: pretty; }
  code { font: 13px/18px ui-monospace, monospace; padding: 2px 6px; border-radius: 6px; box-shadow: inset 0 0 0 1px var(--line); }
</style>
<main>
  <h1>${title}’s own page</h1>
  <p>In fake mode no Plugin runs. A real one draws here, from <code>${where}</code>, and talks to its Instances itself.</p>
</main>
</html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
};

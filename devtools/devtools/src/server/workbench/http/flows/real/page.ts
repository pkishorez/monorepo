import type { FlowSite } from '../../../services/flow-sites/contract/index.js';

const escaped = (text: string) =>
  text.replaceAll(/[&<>"']/g, (character) => `&#${character.codePointAt(0)};`);

const STYLE = `
  :root { color-scheme: light dark; font: 16px/1.5 system-ui, sans-serif; }
  body { max-width: 40rem; margin: 0 auto; padding: max(2rem, env(safe-area-inset-top)) 1rem; }
  h1 { font-size: 1.375rem; margin: 0 0 1.5rem; }
  h2 { font-size: .875rem; font-weight: 500; opacity: .65; margin: 1.5rem 0 .25rem; }
  ul { list-style: none; margin: 0; padding: 0; }
  a { display: flex; align-items: center; min-height: 2.75rem; color: inherit; }
`;

export const listPage = (sites: ReadonlyArray<FlowSite>) => {
  const worktrees = [...new Set(sites.map(({ worktree }) => worktree))];
  const listed = worktrees.map(
    (worktree) =>
      `<h2>${escaped(worktree)}</h2><ul>${sites
        .filter((site) => site.worktree === worktree)
        .map(
          ({ app, path }) =>
            `<li><a href="${escaped(path)}">${escaped(app)}</a></li>`,
        )
        .join('')}</ul>`,
  );
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Flows</title><style>${STYLE}</style><h1>Flows</h1>${listed.join('') || '<p>Nothing is built yet. Ask your agent to show you the flows.</p>'}</html>`;
};

import type { Api } from './connection.ts';

export interface Shown {
  readonly api: Api;
  readonly name: string;
  readonly problem: string | null;
  readonly connected: {
    readonly allowed: string;
    readonly items: ReadonlyArray<string>;
    readonly tools: ReadonlyArray<string> | null;
  } | null;
}

const escaped = (text: string) =>
  text.replace(/[&<>"']/g, (letter) => `&#${letter.charCodeAt(0)};`);

const press = (action: string, label: string) =>
  `<form method="post" action="/${action}"><button>${label}</button></form>`;

const inside = ({ api, name, connected }: Shown) => {
  if (connected === null) return press(`connect/${api}`, `Connect ${name}`);
  const { allowed, items, tools } = connected;
  return `
    <p>Allowed: ${escaped(allowed)}</p>
    ${tools === null ? '' : `<p>Tools: ${escaped(tools.join(', '))}</p>`}
    <ul aria-label="${name}">${items.map((item) => `<li>${escaped(item)}</li>`).join('')}</ul>
    <form method="post" action="/add/${api}">
      <label>Add to ${name} <input name="text" required></label>
      <button>Add</button>
    </form>
    <div class="row">
      ${press(`renew/${api}`, `Renew access to ${name}`)}
      ${api === 'todos' ? press('remove-all', 'Remove every todo') : ''}
    </div>`;
};

const section = (shown: Shown) => `
  <section aria-label="${shown.name}">
    <h2>${shown.name}</h2>
    ${shown.problem === null ? '' : `<p role="alert">${escaped(shown.problem)}</p>`}
    ${inside(shown)}
  </section>`;

export const page = (all: ReadonlyArray<Shown>) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="icon" href="data:,">
    <title>Partner</title>
    <style>
      :root { color-scheme: light dark; font: 16px/1.5 Georgia, serif; }
      body { max-width: 40rem; margin: 0 auto; padding: 2rem 1rem; }
      section { border-top: 1px solid; padding: 1rem 0; }
      button, input { font: inherit; min-height: 44px; padding: 0 1rem; }
      form { margin: 0.5rem 0; }
      .row { display: flex; flex-wrap: wrap; gap: 0.5rem; }
      [role='alert'] { border-left: 4px solid; padding-left: 0.75rem; }
    </style>
  </head>
  <body>
    <h1>Partner</h1>
    <p>An app somebody else made. It can do only what you allow.</p>
    ${all.map(section).join('')}
  </body>
</html>
`;

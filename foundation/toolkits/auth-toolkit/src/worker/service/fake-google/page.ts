import { NAME_LENGTH, type Person } from './people.js';

const escaped = (text: string) =>
  text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

const css = `
:root { color-scheme: light dark; --page: #f4f5f7; --card: #fff; --text: #16181d; --quiet: #5c6370; --line: #dfe2e7; --main: #16181d; --on-main: #fff; }
@media (prefers-color-scheme: dark) { :root { --page: #0e0f12; --card: #17191e; --text: #f1f2f4; --quiet: #a0a7b4; --line: #2c3038; --main: #f1f2f4; --on-main: #16181d; } }
* { box-sizing: border-box; }
body { margin: 0; min-height: 100dvh; display: grid; place-items: start center; padding: max(24px, 12vh) 16px 24px; background: var(--page); color: var(--text); font: 16px/1.5 system-ui, sans-serif; }
main { width: 100%; max-width: 400px; display: grid; gap: 24px; padding: 24px; border: 1px solid var(--line); border-radius: 16px; background: var(--card); }
h1 { margin: 0; font-size: 20px; line-height: 1.3; }
p { margin: 4px 0 0; color: var(--quiet); font-size: 14px; }
form, label { display: grid; gap: 8px; }
label { font-size: 14px; }
button, a { min-height: 44px; border-radius: 10px; font: inherit; color: inherit; cursor: pointer; }
.person { display: grid; padding: 8px 16px; border: 1px solid var(--line); background: none; text-align: start; }
.person span { overflow: hidden; text-overflow: ellipsis; color: var(--quiet); font-size: 14px; }
@media (hover: hover) { .person:hover { background: var(--page); } }
.field { display: flex; align-items: center; min-width: 0; border: 1px solid var(--line); border-radius: 10px; }
.field span { padding-inline-end: 16px; color: var(--quiet); }
input { flex: 1; min-width: 0; height: 44px; padding: 0 0 0 16px; border: 0; outline: 0; background: none; color: inherit; font: inherit; }
.main { border: 0; background: var(--main); color: var(--on-main); }
a { display: grid; place-items: center; color: var(--quiet); text-decoration: none; }
:focus-visible, .field:focus-within { outline: 2px solid #3b82f6; outline-offset: 2px; }
input:focus-visible { outline: 0; }
`;

export const choosePage = (given: {
  readonly callback: string;
  readonly state: string;
  readonly people: ReadonlyArray<Person>;
  readonly hinted: Person | undefined;
}) => {
  const callback = escaped(given.callback);
  const state = `<input type="hidden" name="state" value="${escaped(given.state)}">`;
  const cancelled = new URL(given.callback);
  cancelled.searchParams.set('state', given.state);
  cancelled.searchParams.set('error', 'access_denied');
  const people = given.people
    .map(
      ({ key, name, email }) =>
        `<button class="person" name="code" value="${escaped(key)}">${escaped(name)}<span>${escaped(email)}</span></button>`,
    )
    .join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>Local sign-in</title>
<style>${css}</style>
</head>
<body>
<main>
<header><h1>Local sign-in</h1><p>This stands in for Google while you develop. Pick anyone.</p></header>
<form action="${callback}">${state}
${people}
</form>
<form action="${callback}">${state}
<label for="name">Someone else</label>
<div class="field"><input id="name" name="code" value="${escaped(given.hinted?.key ?? '')}" placeholder="name" required maxlength="${NAME_LENGTH}" pattern="[A-Za-z0-9]+([._ \\-][A-Za-z0-9]+)*" title="Letters and numbers, such as ada or ada.lovelace" autocapitalize="none" autocomplete="off" spellcheck="false"><span>@kestack.test</span></div>
<button class="main">Sign in</button>
</form>
<a href="${escaped(cancelled.href)}">Cancel</a>
</main>
</body>
</html>`;
};

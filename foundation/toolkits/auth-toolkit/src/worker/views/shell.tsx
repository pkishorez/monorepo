import type { ComponentType } from 'react';
import { AUTH_PAGES, SHELL_BRAND_ID } from '../pages/api/index.ts';
import { ConsentUnready } from './approving/consent.tsx';
import { DeviceUnready } from './approving/device.tsx';
import { ErrorUnready } from './error.tsx';
import { HomeUnready } from './home/home.tsx';
import { LoginUnready } from './login.tsx';
import { LOGO_CLASS } from './shared/frame/frame.tsx';
import type { UnreadyProps } from './shared/frame/unready.tsx';
import { RootContext, type Root } from './shared/root.ts';

const still = () => {};

const shellRoot: Root = {
  busy: null,
  known: null,
  switching: null,
  last: { current: null },
  switchTo: still,
  signOut: still,
  signOutAll: still,
};

const PAGES: ReadonlyArray<readonly [string, ComponentType<UnreadyProps>]> = [
  ['/', HomeUnready],
  [AUTH_PAGES.login, LoginUnready],
  [AUTH_PAGES.consent, ConsentUnready],
  [AUTH_PAGES.device, DeviceUnready],
  [AUTH_PAGES.error, ErrorUnready],
];

const SHOW_PAGE_AND_BRAND = `(function(r,id,logo){var p=location.pathname,pages=r.querySelectorAll('[data-shell-page]'),titles=r.querySelectorAll('title');pages.forEach(function(e,n){var at=e.getAttribute('data-shell-page')===p;if(at)e.hidden=false;else e.remove();if(titles.length===pages.length&&!at)titles[n].remove()});if(titles.length!==pages.length)titles.forEach(function(e){e.remove()});var t=document.getElementById(id),b=null;try{b=t&&JSON.parse(t.textContent)}catch(_){}if(!b||typeof b.name!=='string')return;r.querySelectorAll('[data-brand-name]').forEach(function(e){e.textContent=b.name});r.querySelectorAll('[data-brand-mark]').forEach(function(e){if(typeof b.logo==='string'){var i=new Image(24,24);i.alt='';i.className=logo;i.src=b.logo;e.replaceWith(i)}else e.textContent=b.name.trim().charAt(0).toUpperCase()});r.querySelectorAll('[data-brand]').forEach(function(e){e.classList.remove('invisible')});if(typeof b.accent==='string')document.documentElement.style.setProperty('--brand-accent',b.accent);r.querySelectorAll('title').forEach(function(e){e.textContent+=' · '+b.name})})(document.currentScript.parentNode,${JSON.stringify(SHELL_BRAND_ID)},${JSON.stringify(LOGO_CLASS)})`;

export function Shell() {
  return (
    <RootContext.Provider value={shellRoot}>
      {PAGES.map(([path, Page]) => (
        <div key={path} data-shell-page={path} hidden>
          <Page result={{ _tag: 'Pending' }} retry={still} />
        </div>
      ))}
      <script dangerouslySetInnerHTML={{ __html: SHOW_PAGE_AND_BRAND }} />
    </RootContext.Provider>
  );
}

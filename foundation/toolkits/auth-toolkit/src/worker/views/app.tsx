import { useMemo, useRef } from 'react';
import { Router } from '@kestack/kabuki/react/routing';
import { View } from '@kestack/kabuki/react';
import type { PageData } from '../pages/api/index.ts';
import { AppLive, routes } from '../pages/index.ts';
import { ConsentView } from './approving/consent.tsx';
import { DeviceView } from './approving/device.tsx';
import { ErrorView } from './error.tsx';
import { HomeView } from './home/home.tsx';
import { LoginView } from './login.tsx';
import { NotFound } from './not-found.tsx';
import { RootContext, type Root } from './shared/root.ts';

export const AppView = View.make(AppLive, ({ model, send }) => {
  const last = useRef<PageData | null>(null);
  const switchingTo = model.switching?.userId ?? null;
  const shown = model.switching?.shownAt != null;
  const root = useMemo(
    (): Root => ({
      busy: model.busy,
      known: model.known,
      switching: switchingTo === null ? null : { userId: switchingTo, shown },
      last,
      switchTo: ({ id, email }) =>
        send({ _tag: 'SwitchChosen', userId: id, email }),
      signOut: ({ id, email }) =>
        send({ _tag: 'SignOutChosen', userId: id, email }),
      signOutAll: () => send({ _tag: 'SignOutAllChosen' }),
    }),
    [model.busy, model.known, switchingTo, shown, send],
  );
  return (
    <RootContext.Provider value={root}>
      <Router.Outlet />
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-center gap-2 px-4 pb-[max(24px,env(safe-area-inset-bottom))]"
      >
        {model.toasts.map((toast) => (
          <p
            key={toast.id}
            className="max-w-sm rounded-xl bg-fg px-4 py-2.5 text-center text-sm font-medium text-page shadow-[0_8px_24px_-8px_rgb(0_0_0/0.35)] motion-safe:animate-toast-in"
          >
            {toast.text}
          </p>
        ))}
      </div>
    </RootContext.Provider>
  );
});

export const App = Router.mount(routes, {
  view: AppView,
  notFound: NotFound,
  routes: {
    Home: { view: HomeView, props: ({ query }) => ({ query }) },
    Login: {
      view: LoginView,
      props: ({ query, search }) => ({ query, search }),
    },
    Device: { view: DeviceView, props: ({ query }) => ({ query }) },
    Consent: { view: ConsentView, props: ({ search }) => ({ search }) },
    Error: { view: ErrorView, props: ({ query }) => ({ query }) },
  },
});

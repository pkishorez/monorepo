import type { Page } from 'playwright-core';
import type { Started } from '@kestack/workbench/scenario';

export type Network = Awaited<ReturnType<typeof breakableNetwork>>;

export const breakableNetwork = async (page: Page) => {
  const ends = new Set<() => void>();
  let isCut = false;
  await page.routeWebSocket(/.*/, (socket) => {
    if (isCut) return void socket.close();
    const server = socket.connectToServer();
    const end = () => {
      ends.delete(end);
      void socket.close();
      void server.close();
    };
    ends.add(end);
    socket.onClose(end);
    server.onClose(end);
  });
  return {
    cut: async () => {
      isCut = true;
      await page.context().setOffline(true);
      for (const end of ends) end();
    },
    mend: async () => {
      isCut = false;
      await page.context().setOffline(false);
    },
  };
};

export const cutOff = async (page: Page, { address }: Started) => {
  const refused: Array<string> = [];
  const isCloud = (url: URL) =>
    url.host === new URL(address ?? '').host ||
    url.pathname.startsWith('/cloud/');
  await page.route(isCloud, (route) => {
    refused.push(route.request().url());
    return route.abort('internetdisconnected');
  });
  return { refused, mend: () => page.unroute(isCloud) };
};

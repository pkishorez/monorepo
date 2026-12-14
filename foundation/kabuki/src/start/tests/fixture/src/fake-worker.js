import info from 'virtual:kabuki/pwa/build';

export const runServiceWorker = () => {
  self.info = info;
};

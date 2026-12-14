export const LOCAL_PAGE_SCHEME = 'kestack-page:';

export const LOCAL_PAGE_HOST_SUFFIX = '.kestack-page.invalid';

export const isLocalPage = (href: string) => {
  const url = URL.parse(href);
  return (
    url !== null &&
    (url.protocol === LOCAL_PAGE_SCHEME ||
      (url.protocol === 'https:' &&
        url.hostname.endsWith(LOCAL_PAGE_HOST_SUFFIX)))
  );
};

export const HUB_ORIGINS_ON_PHONE = [
  'capacitor://localhost',
  'https://localhost',
] as const;

export const isHubOnPhone = (origin: string) =>
  HUB_ORIGINS_ON_PHONE.some((each) => each === origin);

export const HUB_PAGE = 'connect';

export const HUB_BUNDLE_PATH = '/connect/hub-bundle.json';

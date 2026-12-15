export const HUB_ORIGINS_ON_PHONE = [
  'capacitor://kestack-page.invalid',
  'https://kestack-page.invalid',
] as const;

export const isHubOnPhone = (origin: string) =>
  HUB_ORIGINS_ON_PHONE.some((each) => each === origin);

export const HUB_PAGE = 'connect';

export const HUB_BUNDLE_PATH = '/connect/hub-bundle.json';

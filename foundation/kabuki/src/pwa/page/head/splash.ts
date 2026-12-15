const PHONES = [
  { width: 440, height: 956, scale: 3, models: '16 Pro Max, 17 Pro Max' },
  {
    width: 430,
    height: 932,
    scale: 3,
    models: '14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus',
  },
  {
    width: 428,
    height: 926,
    scale: 3,
    models: '12 Pro Max, 13 Pro Max, 14 Plus',
  },
  { width: 420, height: 912, scale: 3, models: 'Air' },
  { width: 414, height: 896, scale: 3, models: 'XS Max, 11 Pro Max' },
  { width: 414, height: 896, scale: 2, models: 'XR, 11' },
  { width: 402, height: 874, scale: 3, models: '16 Pro, 17, 17 Pro' },
  { width: 393, height: 852, scale: 3, models: '14 Pro, 15, 15 Pro, 16' },
  { width: 390, height: 844, scale: 3, models: '12, 13, 14, 16e' },
  {
    width: 375,
    height: 812,
    scale: 3,
    models: 'X, XS, 11 Pro, 12 mini, 13 mini',
  },
  { width: 375, height: 667, scale: 2, models: 'SE (2nd and 3rd), 8' },
] as const;

const TABLETS = [
  { width: 1032, height: 1376, scale: 2, models: 'Pro 13" (M4)' },
  { width: 1024, height: 1366, scale: 2, models: 'Pro 12.9"' },
  { width: 834, height: 1210, scale: 2, models: 'Pro 11" (M4)' },
  { width: 834, height: 1194, scale: 2, models: 'Pro 11", Air 11"' },
  { width: 834, height: 1112, scale: 2, models: 'Air 10.5"' },
  {
    width: 820,
    height: 1180,
    scale: 2,
    models: 'Air 10.9", 10th and 11th gen',
  },
  { width: 810, height: 1080, scale: 2, models: '7th to 9th gen' },
  { width: 768, height: 1024, scale: 2, models: 'mini 5th gen' },
  { width: 744, height: 1133, scale: 2, models: 'mini 6th gen and later' },
] as const;

type Device = (typeof PHONES)[number] | (typeof TABLETS)[number];
type Orientation = 'portrait' | 'landscape';

const screen = (device: Device, tablet: boolean, orientation: Orientation) => {
  const portrait = orientation === 'portrait';
  const width = (portrait ? device.width : device.height) * device.scale;
  const height = (portrait ? device.height : device.width) * device.scale;
  return {
    tablet,
    scale: device.scale,
    width,
    height,
    href: `/splash/${width}x${height}.png`,
    media: `(device-width: ${device.width}px) and (device-height: ${device.height}px) and (-webkit-device-pixel-ratio: ${device.scale}) and (orientation: ${orientation})`,
  };
};

/** Each Splash image: its size in pixels, where it is served, and the iOS screen it is for. */
export const splashScreens = [
  ...PHONES.map((device) => screen(device, false, 'portrait')),
  ...TABLETS.flatMap((device) => [
    screen(device, true, 'portrait'),
    screen(device, true, 'landscape'),
  ]),
];

/**
 * The tags that give iOS the Splash, which `pwa({ splash: true })` puts in the
 * head.
 *
 * iOS shows a startup image only with `apple-mobile-web-app-capable`, whose
 * legacy mode ignores an in-place `theme-color` switch; the status bar should
 * still follow the Theme, as the Status Bar Surface paints the top edge it is
 * tinted from. Android draws its own Splash from the manifest's name, icon and
 * background colour.
 */
export const splashHead = () => ({
  meta: [{ name: 'apple-mobile-web-app-capable', content: 'yes' }],
  links: splashScreens.map((each) => ({
    rel: 'apple-touch-startup-image',
    href: each.href,
    media: each.media,
  })),
});

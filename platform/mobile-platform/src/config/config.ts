import type { AppConfig } from '@kestack/web-platform/config';

export interface MobileConfig {
  readonly build: number;
  readonly minBuild: number;
  readonly updateUrl?: string;
  readonly pages?: string;
  readonly allowNavigation?: ReadonlyArray<string>;
}

export type MobileAppConfig = AppConfig & { readonly mobile: MobileConfig };

const MADE = Symbol.for('@kestack/mobile-platform/config');

const HOST = /^(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)*$/;

export const defineMobile = (config: MobileConfig): MobileConfig => {
  if (!Number.isInteger(config.build) || config.build < 1)
    throw new Error('defineMobile: build must be a whole number from 1.');
  if (
    !Number.isInteger(config.minBuild) ||
    config.minBuild < 1 ||
    config.minBuild > config.build
  )
    throw new Error(
      'defineMobile: minBuild must be a whole number from 1 up to build.',
    );
  if (
    config.updateUrl !== undefined &&
    !config.updateUrl.startsWith('https://')
  )
    throw new Error(
      `defineMobile: updateUrl "${config.updateUrl}" must be https.`,
    );
  const pages = config.pages;
  if (
    pages !== undefined &&
    (pages === '' ||
      pages.startsWith('/') ||
      pages.split(/[\\/]/).includes('..'))
  )
    throw new Error(
      `defineMobile: pages "${pages}" must be a folder inside the app, such as "web".`,
    );
  for (const host of config.allowNavigation ?? [])
    if (!HOST.test(host))
      throw new Error(
        `defineMobile: allowNavigation "${host}" must be a host, such as auth.example.app or *.example.app.`,
      );
  return Object.defineProperty({ ...config }, MADE, { value: true });
};

const isMobileConfig = (value: unknown): value is MobileConfig =>
  typeof value === 'object' && value !== null && MADE in value;

export const mobileAppOf = (app: AppConfig): MobileAppConfig => {
  if (!isMobileConfig(app.mobile))
    throw new Error(
      'app.config.ts has no mobile app. Add `mobile: defineMobile({ build: 1, minBuild: 1 })` to its defineApp.',
    );
  return { ...app, mobile: app.mobile };
};

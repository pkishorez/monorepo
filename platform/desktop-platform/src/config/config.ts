import type { AppConfig } from '@kestack/web-platform/config';

export interface DesktopConfig {
  readonly build: number;
  readonly minBuild: number;
  readonly updateUrl?: string;
  readonly icon?: string;
  readonly width?: number;
  readonly height?: number;
  readonly minWidth?: number;
  readonly minHeight?: number;
  readonly permissions?: ReadonlyArray<string>;
  readonly category?: string;
}

export type DesktopAppConfig = AppConfig & { readonly desktop: DesktopConfig };

const MADE = Symbol.for('@kestack/desktop-platform/config');

const wholeFromOne = (name: string, value: number | undefined) => {
  if (value !== undefined && (!Number.isInteger(value) || value < 1))
    throw new Error(`defineDesktop: ${name} must be a whole number from 1.`);
};

export const defineDesktop = (config: DesktopConfig): DesktopConfig => {
  if (!Number.isInteger(config.build) || config.build < 1)
    throw new Error('defineDesktop: build must be a whole number from 1.');
  if (
    !Number.isInteger(config.minBuild) ||
    config.minBuild < 1 ||
    config.minBuild > config.build
  )
    throw new Error(
      'defineDesktop: minBuild must be a whole number from 1 up to build.',
    );
  if (
    config.updateUrl !== undefined &&
    !config.updateUrl.startsWith('https://')
  )
    throw new Error(
      `defineDesktop: updateUrl "${config.updateUrl}" must be https.`,
    );
  wholeFromOne('width', config.width);
  wholeFromOne('height', config.height);
  wholeFromOne('minWidth', config.minWidth);
  wholeFromOne('minHeight', config.minHeight);
  return Object.defineProperty({ ...config }, MADE, { value: true });
};

const isDesktopConfig = (value: unknown): value is DesktopConfig =>
  typeof value === 'object' && value !== null && MADE in value;

export const desktopAppOf = (app: AppConfig): DesktopAppConfig => {
  if (!isDesktopConfig(app.desktop))
    throw new Error(
      'app.config.ts has no desktop app. Add `desktop: defineDesktop({ build: 1, minBuild: 1 })` to its defineApp.',
    );
  return { ...app, desktop: app.desktop };
};

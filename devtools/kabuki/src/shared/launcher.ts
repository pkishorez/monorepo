export const CLEAR_OF_LAUNCHER = [
  '[body:has([data-slot=launcher-button])_&]:right-auto [body:has([data-slot=launcher-button])_&]:left-3',
  'max-md:[body:has([data-slot=launcher-button][data-open])_&]:hidden',
].join(' ');

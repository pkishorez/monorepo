import type { SharedLoaders } from '@kestack/connect-plugin/page-runtime';

export const SHARED: SharedLoaders = {
  react: () => import('react'),
  'react/jsx-runtime': () => import('react/jsx-runtime'),
  'react-dom': () => import('react-dom'),
  'react-dom/client': () => import('react-dom/client'),
  effect: () =>
    import.meta.env.DEV ? import('effect') : import('effect?connect-shared'),
  'effect/ai': () =>
    import.meta.env.DEV
      ? import('effect/ai')
      : import('effect/ai?connect-shared'),
  'effect/rpc': () =>
    import.meta.env.DEV
      ? import('effect/rpc')
      : import('effect/rpc?connect-shared'),
  'lucide-react': () =>
    import.meta.env.DEV
      ? import('lucide-react')
      : import('lucide-react?connect-shared'),
  '@tanstack/db': () =>
    import.meta.env.DEV
      ? import('@tanstack/db')
      : import('@tanstack/db?connect-shared'),
  '@kestack/connect-plugin': () =>
    import.meta.env.DEV
      ? import('@kestack/connect-plugin')
      : import('@kestack/connect-plugin?connect-shared'),
  '@kestack/connect-plugin/ui': () => import('@kestack/connect-plugin/ui'),
  '@kestack/kabuki': () =>
    import.meta.env.DEV
      ? import('@kestack/kabuki')
      : import('@kestack/kabuki?connect-shared'),
  '@kestack/kabuki/react': () =>
    import.meta.env.DEV
      ? import('@kestack/kabuki/react')
      : import('@kestack/kabuki/react?connect-shared'),
  '@kestack/kabuki/routing': () =>
    import.meta.env.DEV
      ? import('@kestack/kabuki/routing')
      : import('@kestack/kabuki/routing?connect-shared'),
  '@kestack/std-toolkit/core': () =>
    import.meta.env.DEV
      ? import('@kestack/std-toolkit/core')
      : import('@kestack/std-toolkit/core?connect-shared'),
  '@kestack/std-toolkit/eschema': () =>
    import.meta.env.DEV
      ? import('@kestack/std-toolkit/eschema')
      : import('@kestack/std-toolkit/eschema?connect-shared'),
  '@kestack/std-toolkit/replica': () =>
    import.meta.env.DEV
      ? import('@kestack/std-toolkit/replica')
      : import('@kestack/std-toolkit/replica?connect-shared'),
  '@kestack/ai-toolkit/projection': () =>
    import('@kestack/ai-toolkit/projection'),
  '@kestack/use-gesture': () => import('@kestack/use-gesture'),
  '@kestack/web-platform/recipes/swipe-row': () =>
    import('@kestack/web-platform/recipes/swipe-row'),
  '@kestack/web-platform/ui/blocks/app-shell': () =>
    import('@kestack/web-platform/ui/blocks/page'),
  '@kestack/web-platform/ui/foundations': () =>
    import('@kestack/web-platform/ui/foundations'),
  '@kestack/web-platform/ui/blocks/chat': () =>
    import('@kestack/web-platform/ui/blocks/chat'),
  '@kestack/web-platform/ui/blocks/code': () =>
    import('@kestack/web-platform/ui/blocks/code'),
  '@kestack/web-platform/ui/blocks/freshness': () =>
    import('@kestack/web-platform/ui/blocks/freshness'),
  '@kestack/web-platform/ui/blocks/gallery': () =>
    import('@kestack/web-platform/ui/blocks/gallery'),
  '@kestack/web-platform/ui/blocks/header': () =>
    import('@kestack/web-platform/ui/blocks/header'),
  '@kestack/web-platform/ui/blocks/list': () =>
    import('@kestack/web-platform/ui/blocks/list'),
  '@kestack/web-platform/ui/blocks/markdown': () =>
    import('@kestack/web-platform/ui/blocks/markdown'),
  '@kestack/web-platform/ui/blocks/page': () =>
    import('@kestack/web-platform/ui/blocks/page'),
  '@kestack/web-platform/ui/blocks/prompt-editor': () =>
    import('@kestack/web-platform/ui/blocks/prompt-editor'),
  '@kestack/web-platform/ui/blocks/sidebar': () =>
    import('@kestack/web-platform/ui/blocks/sidebar'),
  '@kestack/web-platform/ui/blocks/stale-banner': () =>
    import('@kestack/web-platform/ui/blocks/stale-banner'),
  '@kestack/web-platform/ui/blocks/status-dot': () =>
    import('@kestack/web-platform/ui/blocks/status-dot'),
  '@kestack/web-platform/ui/blocks/tab-bar': () =>
    import('@kestack/web-platform/ui/blocks/tab-bar'),
  '@kestack/web-platform/ui/components/badge': () =>
    import('@kestack/web-platform/ui/components/badge'),
  '@kestack/web-platform/ui/components/button': () =>
    import('@kestack/web-platform/ui/components/button'),
  '@kestack/web-platform/ui/components/checkbox': () =>
    import('@kestack/web-platform/ui/components/checkbox'),
  '@kestack/web-platform/ui/components/collapsible': () =>
    import('@kestack/web-platform/ui/components/collapsible'),
  '@kestack/web-platform/ui/components/copy-button': () =>
    import('@kestack/web-platform/ui/components/copy-button'),
  '@kestack/web-platform/ui/components/dialog': () =>
    import('@kestack/web-platform/ui/components/dialog'),
  '@kestack/web-platform/ui/components/drawer': () =>
    import('@kestack/web-platform/ui/components/drawer'),
  '@kestack/web-platform/ui/components/empty': () =>
    import('@kestack/web-platform/ui/components/empty'),
  '@kestack/web-platform/ui/components/field': () =>
    import('@kestack/web-platform/ui/components/field'),
  '@kestack/web-platform/ui/components/input': () =>
    import('@kestack/web-platform/ui/components/input'),
  '@kestack/web-platform/ui/components/menu': () =>
    import('@kestack/web-platform/ui/components/menu'),
  '@kestack/web-platform/ui/components/popover': () =>
    import('@kestack/web-platform/ui/components/popover'),
  '@kestack/web-platform/ui/components/radio-group': () =>
    import('@kestack/web-platform/ui/components/radio-group'),
  '@kestack/web-platform/ui/components/segmented-control': () =>
    import('@kestack/web-platform/ui/components/segmented-control'),
  '@kestack/web-platform/ui/components/select': () =>
    import('@kestack/web-platform/ui/components/select'),
  '@kestack/web-platform/ui/components/skeleton': () =>
    import('@kestack/web-platform/ui/components/skeleton'),
  '@kestack/web-platform/ui/components/spinner': () =>
    import('@kestack/web-platform/ui/components/spinner'),
  '@kestack/web-platform/ui/components/switch': () =>
    import('@kestack/web-platform/ui/components/switch'),
  '@kestack/web-platform/ui/components/tabs': () =>
    import('@kestack/web-platform/ui/components/tabs'),
  '@kestack/web-platform/ui/components/tooltip': () =>
    import('@kestack/web-platform/ui/components/tooltip'),
};

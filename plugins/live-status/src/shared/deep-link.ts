export const parseDeepLinkPath = (raw: string): string | null => {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname === 'open') {
      return `${parsed.pathname || '/'}${parsed.search}${parsed.hash}`;
    }
    if (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      typeof window !== 'undefined' &&
      parsed.origin === window.location.origin
    ) {
      return `${parsed.pathname || '/'}${parsed.search}${parsed.hash}`;
    }
    return null;
  } catch {
    return null;
  }
};

export const navigateDeepLink = (raw: string): boolean => {
  const path = parseDeepLinkPath(raw);
  if (path === null || typeof window === 'undefined') return false;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (current === path) return true;
  window.history.pushState(null, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
  return true;
};

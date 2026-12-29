import { useEffect, useState } from 'react';

export type Route =
  | { page: 'library' }
  | { page: 'view'; ref: string }
  | { page: 'compare'; a: string | null; b: string | null }
  | { page: 'create'; id: string | null }
  | { page: 'about' };

const REF = /^[ls]\.[A-Za-z0-9_-]+$/;
const refOrNull = (s: string | undefined): string | null => (s && REF.test(s) ? s : null);

function parse(hash: string): Route {
  const [page, x, y] = hash.replace(/^#\/?/, '').split('/');
  if (page === 'p' && x) return { page: 'view', ref: `l.${x}` };
  if (page === 's' && x) return { page: 'view', ref: `s.${x}` };
  if (page === 'compare') return { page, a: refOrNull(x), b: refOrNull(y) };
  if (page === 'create') return { page, id: x || null };
  if (page === 'about') return { page };
  return { page: 'library' };
}

export const viewHref = (ref: string): string =>
  `#/${ref.startsWith('s.') ? 's' : 'p'}/${ref.slice(2)}`;

export const compareHref = (a?: string | null, b?: string | null): string =>
  `#/compare/${a ?? '-'}/${b ?? '-'}`;

export const createHref = (draftId?: string): string => (draftId ? `#/create/${draftId}` : '#/create');

/** The full address of a page, for copying. */
export const absolute = (href: string): string =>
  `${window.location.origin}${window.location.pathname}${href}`;

export function go(href: string, replace = false): void {
  if (replace) window.location.replace(href);
  else window.location.hash = href;
}

export function useRoute(): Route {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return parse(hash);
}

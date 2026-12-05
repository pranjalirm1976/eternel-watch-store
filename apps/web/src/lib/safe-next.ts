/**
 * Validates a ?next= redirect target so a crafted link can't send people to another website
 * after logging in ("open redirect").
 */
export function safeNext(next: string | null, fallback = '/account') {
  if (!next?.startsWith('/')) return fallback;
  const base = 'http://internal.invalid';
  const url = new URL(next, base);
  if (url.origin !== base || url.pathname.startsWith('//')) return fallback;
  return `${url.pathname}${url.search}`;
}

import type { NextRequest } from 'next/server';
import { INTERNAL_API_KEY, SERVER_API_URL } from '@/lib/config';

/**
 * Passes browser calls on to the API, for a site without its own domain: browsers do not share
 * login cookies between e.g. *.vercel.app and *.onrender.com, so there the browser talks only to
 * the website. Used when NEXT_PUBLIC_API_URL points here (docs/DEPLOY_DEMO.md); all checks stay
 * in the API.
 */
const REQUEST_HEADERS = [
  'accept',
  'content-type',
  'cookie',
  'origin',
  'user-agent',
  'x-csrf-token',
];
// fetch() has already unpacked the body, so its original size and encoding no longer apply.
const DROPPED = ['content-encoding', 'content-length', 'transfer-encoding', 'connection'];

const problem = (status: number, code: string, message: string) =>
  Response.json({ error: { code, message } }, { status });

async function forward(request: NextRequest, { params }: RouteContext<'/api/v1/[...path]'>) {
  const api = new URL(SERVER_API_URL);
  if (api.host === request.headers.get('host')) {
    return problem(
      500,
      'MISCONFIGURED',
      'API_URL must be the address of the API, not of this site',
    );
  }
  const path = (await params).path.map(encodeURIComponent).join('/');

  const headers = new Headers();
  for (const name of REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  // Set by the hosting platform. The API believes it only together with the key.
  const ip = request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for');
  headers.set('X-Client-IP', ip?.split(',')[0]?.trim() || 'unknown');
  if (INTERNAL_API_KEY) headers.set('X-Internal-Key', INTERNAL_API_KEY);

  let res: Response;
  try {
    res = await fetch(`${api.href.replace(/\/$/, '')}/${path}${request.nextUrl.search}`, {
      method: request.method,
      headers,
      body: ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer(),
      cache: 'no-store',
      redirect: 'manual',
    });
  } catch {
    return problem(502, 'API_UNREACHABLE', 'Could not reach the server. Please try again.');
  }
  const out = new Headers(res.headers);
  for (const name of DROPPED) out.delete(name);
  return new Response(res.body, { status: res.status, headers: out });
}

export { forward as DELETE, forward as GET, forward as PATCH, forward as POST };

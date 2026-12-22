/**
 * jacket: records API calls and sends them to $JACKET_URL (TICKET-POL-06)
 *
 * A copy of the "TanStack Start, or any fetch handler" snippet in jacket's README § Backend
 * middleware, which is its source and where its tests live — keep it in step with that copy rather
 * than growing it here. Two things differ: the settings come from `env.ts`, the only module that
 * reads the environment, and the route is the caller's template (`routeOf`), never the raw path,
 * which can carry invite codes and Better Auth tokens. The layout is Biome's. It is written in jacket's style rather than this
 * repository's (nested calls included) so the two copies stay comparable line by line.
 *
 * Wrapped around the API handler only, in `apiRouter.ts`: page renders and static files are not API
 * calls, and page views come from the `s.js` tag in `__root.tsx`.
 */

import { jacketEnv } from '../env';

type ApiEvent = {
  ts: number;
  method: string;
  route: string;
  status: number;
  durationMs: number;
  ua: string;
};
const { url: JACKET_URL, token: JACKET_TOKEN } = jacketEnv();
const buffer: ApiEvent[] = []; // capped at 500, so a down tracker never grows memory
const skip = new Set(['/healthz', '/api/health']);

if (JACKET_URL) {
  setInterval(() => {
    // 25 per POST stays under jacket's 16 KB body limit. A failed batch is dropped.
    while (buffer.length) {
      fetch(`${JACKET_URL}/e`, {
        method: 'POST',
        body: JSON.stringify(buffer.splice(0, 25)),
        signal: AbortSignal.timeout(2000),
        headers: { authorization: `Bearer ${JACKET_TOKEN}`, 'content-type': 'application/json' },
      }).catch(() => {});
    }
  }, 5000).unref();
}

export function withJacket<A extends [Request, ...unknown[]]>(
  handler: (...args: A) => Response | Promise<Response>,
  routeOf: (pathname: string) => string
) {
  if (!JACKET_URL) return handler;
  return async (...args: A) => {
    const start = performance.now();
    const response = await handler(...args); // duration is time to headers, not to the end of a streamed body
    const path = new URL(args[0].url).pathname;
    if (!skip.has(path) && buffer.length < 500) {
      buffer.push({
        ts: Date.now(),
        method: args[0].method,
        route: routeOf(path),
        status: response.status,
        durationMs: performance.now() - start,
        ua: (args[0].headers.get('user-agent') ?? '').slice(0, 256),
      });
    }
    return response;
  };
}

import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../src/serverApp.js';

const app = createApp();

type VercelCompatRequest = IncomingMessage & {
  url?: string;
  query?: Record<string, string | string[] | undefined>;
};

export default function handler(req: VercelCompatRequest, res: ServerResponse) {
  // Ensure Express always receives a /api/... path even if Vercel rewrites /api/:match* -> /api/index.ts
  const rawUrl = req.url || '/api';
  if (!rawUrl.startsWith('/api')) {
    req.url = `/api${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
  } else if (rawUrl === '/api/index.ts' || rawUrl.startsWith('/api/index.ts?')) {
    const queryIdx = rawUrl.indexOf('?');
    const qs = queryIdx >= 0 ? rawUrl.slice(queryIdx) : '';
    const forwardedUri =
      (typeof req.headers['x-vercel-original-url'] === 'string' && req.headers['x-vercel-original-url']) ||
      (typeof req.headers['x-forwarded-uri'] === 'string' && req.headers['x-forwarded-uri']) ||
      '';
    if (forwardedUri.startsWith('/api/')) {
      req.url = forwardedUri;
    } else {
      req.url = `/api${qs}`;
    }
  }

  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}

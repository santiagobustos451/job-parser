import type { IncomingMessage, ServerResponse } from 'node:http';
import { ApiError } from './errors.ts';

export type RouteContext = {
  params: Record<string, string>;
  query: URLSearchParams;
  body: unknown;
  /** The request came from another device through the network listener (see network.ts). */
  fromNetwork: boolean;
};

export type RouteResult = { status?: number; body: unknown };

export type Route = {
  method: string;
  pattern: RegExp;
  keys: string[];
  handler: (ctx: RouteContext) => Promise<RouteResult> | RouteResult;
};

// Room for a PDF or a few pictures sent to the profile builder.
const MAX_BODY_BYTES = 12 * 1024 * 1024;

export function route(
  method: string,
  path: string,
  handler: Route['handler'],
): Route {
  const keys: string[] = [];
  const source = path.replace(/:([a-zA-Z]+)/g, (_match, key: string) => {
    keys.push(key);
    return '([^/]+)';
  });
  return { method, pattern: new RegExp(`^${source}$`), keys, handler };
}

export async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) {
      throw new ApiError(413, 'body_too_large', 'Request body is too large');
    }
    chunks.push(chunk as Buffer);
  }
  if (size === 0) {
    return undefined;
  }
  // Requiring JSON forces a CORS preflight for cross-origin browser requests.
  if (!req.headers['content-type']?.includes('application/json')) {
    throw new ApiError(
      415,
      'unsupported_media_type',
      'Content-Type must be application/json',
    );
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf-8'));
  } catch {
    throw new ApiError(400, 'invalid_json', 'Request body is not valid JSON');
  }
}

export function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

export function sendError(res: ServerResponse, error: unknown): void {
  if (error instanceof ApiError) {
    if (error.status >= 500) console.error(error.message);
    sendJson(res, error.status, {
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },
    });
    return;
  }
  console.error(error);
  sendJson(res, 500, {
    error: { code: 'internal_error', message: 'Unexpected server error' },
  });
}

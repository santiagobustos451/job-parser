import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { ApiError } from './errors.ts';
import { readJsonBody, sendError, sendJson } from './http.ts';
import { isOwnHost, isPaired, pair, sessionCookie } from './network.ts';
import { routes } from './routes.ts';

export type ServerOptions = {
  port: number;
  /** Browser origins allowed to call the API (the frontend). */
  allowedOrigins: string[];
  /** The listener for other devices on the network: serves the pages too, and only to paired devices. */
  network?: boolean;
};

const FRONTEND = join(import.meta.dirname, '..', '..', '..', 'frontend');
const PAGE_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
};

/** The pages, for the network listener. config.js points them at the same address they came from. */
async function servePage(path: string, res: ServerResponse): Promise<void> {
  if (path === '/config.js') {
    res
      .writeHead(200, {
        'Content-Type': PAGE_TYPES['.js']!,
        'Cache-Control': 'no-cache',
      })
      .end("export const API_BASE = '';\n");
    return;
  }
  const file = normalize(
    join(FRONTEND, path === '/' ? 'index.html' : decodeURIComponent(path)),
  );
  const type = PAGE_TYPES[extname(file)];
  if (!file.startsWith(FRONTEND + sep) || !type || file.endsWith('serve.js')) {
    throw new ApiError(404, 'not_found', 'Not found');
  }
  let body: Buffer;
  try {
    body = await readFile(file);
  } catch {
    throw new ApiError(404, 'not_found', 'Not found');
  }
  res
    .writeHead(200, {
      'Content-Type': type,
      'Cache-Control': 'no-cache',
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
    })
    .end(body);
}

/**
 * The network listener's gate, before any route: our own host names only, same-origin only, the
 * pages for anyone, pairing by code, and every other API call only from a paired device.
 * Returns true when it answered the request itself.
 */
async function networkGate(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  port: number,
): Promise<boolean> {
  if (!isOwnHost(req.headers.host, port)) {
    throw new ApiError(403, 'forbidden_host', 'Unexpected Host header');
  }
  const origin = req.headers.origin;
  if (origin && origin !== `http://${req.headers.host}`) {
    throw new ApiError(
      403,
      'forbidden_origin',
      'Requests from other sites are refused',
    );
  }
  if (!url.pathname.startsWith('/api/')) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      throw new ApiError(
        405,
        'method_not_allowed',
        `${req.method} not allowed here`,
      );
    }
    await servePage(url.pathname, res);
    return true;
  }
  if (url.pathname === '/api/network/pair' && req.method === 'POST') {
    const body = (await readJsonBody(req)) as { code?: unknown } | undefined;
    const token = pair(body?.code, req.headers['user-agent'] ?? '');
    res.setHeader('Set-Cookie', sessionCookie(token));
    console.log('A device on your network was paired with the app');
    sendJson(res, 200, { paired: true });
    return true;
  }
  if (!isPaired(req.headers.cookie)) {
    throw new ApiError(
      401,
      'network_sign_in',
      'Type the pairing code shown in Settings on the computer',
    );
  }
  return false;
}

const HOST = '127.0.0.1';

/** The assisted-capture extension: its origin is random per install (Firefox) or per folder (Chrome). */
const EXTENSION_ORIGIN = /^(moz|chrome)-extension:\/\/[a-z0-9-]+$/;

export function createApiServer(options: ServerOptions): Server {
  const allowedHosts = new Set([
    `localhost:${options.port}`,
    `${HOST}:${options.port}`,
  ]);

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', `http://${HOST}`);
      if (options.network) {
        if (await networkGate(req, res, url, options.port)) return;
      }
      // Reject DNS-rebinding attempts: only answer to our own loopback host names.
      else if (!allowedHosts.has(req.headers.host ?? '')) {
        throw new ApiError(403, 'forbidden_host', 'Unexpected Host header');
      }

      const origin = req.headers.origin;
      if (
        !options.network &&
        origin &&
        (options.allowedOrigins.includes(origin) ||
          EXTENSION_ORIGIN.test(origin))
      ) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader(
          'Access-Control-Allow-Methods',
          'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        );
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      }
      if (req.method === 'OPTIONS') {
        res.writeHead(204).end();
        return;
      }

      let pathMatched = false;

      for (const r of routes) {
        const match = r.pattern.exec(url.pathname);
        if (!match) continue;
        pathMatched = true;
        if (r.method !== req.method) continue;

        const params = Object.fromEntries(
          r.keys.map((key, i) => [
            key,
            decodeURIComponent(match[i + 1] as string),
          ]),
        );
        const body =
          req.method === 'GET' || req.method === 'DELETE'
            ? undefined
            : await readJsonBody(req);
        const result = await r.handler({
          params,
          query: url.searchParams,
          body,
          fromNetwork: options.network === true,
        });

        if (result.status === 204) {
          res.writeHead(204).end();
        } else {
          sendJson(res, result.status ?? 200, result.body);
        }
        return;
      }

      throw pathMatched
        ? new ApiError(
            405,
            'method_not_allowed',
            `${req.method} not allowed here`,
          )
        : new ApiError(404, 'not_found', `No route for ${url.pathname}`);
    } catch (error) {
      sendError(res, error);
    }
  }).on('listening', () => undefined);
}

export function listen(server: Server, port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, HOST, resolve);
  });
}

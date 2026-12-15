import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { ApiError } from './errors.ts';
import { readJsonBody, sendError, sendJson } from './http.ts';
import { routes } from './routes.ts';

export type ServerOptions = {
  port: number;
  /** Browser origins allowed to call the API (the frontend). */
  allowedOrigins: string[];
};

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
      // Reject DNS-rebinding attempts: only answer to our own loopback host names.
      if (!allowedHosts.has(req.headers.host ?? '')) {
        throw new ApiError(403, 'forbidden_host', 'Unexpected Host header');
      }

      const origin = req.headers.origin;
      if (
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

      const url = new URL(req.url ?? '/', `http://${HOST}`);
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

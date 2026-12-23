import {
  createHash,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';
import type { Server } from 'node:http';
import { hostname, networkInterfaces } from 'node:os';
import {
  getNetworkSettings,
  getPairedDevices,
  getPairingCode,
  setPairedDevices,
  setPairingCode,
} from '../db/repos/settings.ts';
import { ApiError } from './errors.ts';

/**
 * Using the app from other devices on the home network. Off by default. When on, a second listener
 * serves the pages and the API on every network address, and answers only devices that typed the
 * pairing code once (they then keep a sign-in cookie). The 127.0.0.1 listener is unchanged.
 */

export const SESSION_COOKIE = 'jm_session';
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_WRONG_CODES = 5;
const WRONG_CODE_WINDOW_MS = 10 * 60_000;
let wrongCodes: number[] = [];

const hash = (token: string) =>
  createHash('sha256').update(token).digest('hex');
const plainCode = (code: string) =>
  code.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** A new code like "K7QM-3XRD": about a trillion possibilities, and only five wrong tries per ten minutes. */
export function newPairingCode(): string {
  let code = '';
  for (let i = 0; i < 8; i++)
    code += CODE_LETTERS[randomInt(CODE_LETTERS.length)];
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

export function pairingCode(): string {
  let code = getPairingCode();
  if (!code) {
    code = newPairingCode();
    setPairingCode(code);
  }
  return code;
}

/** A new code, and every paired device signed out. */
export function resetPairing(): string {
  const code = newPairingCode();
  setPairingCode(code);
  setPairedDevices([]);
  return code;
}

/** The device's label from its browser, like "Android · Chrome". Never anything else about it. */
function deviceLabel(userAgent: string): string {
  const system = /Android/.test(userAgent)
    ? 'Android'
    : /iPhone|iPad/.test(userAgent)
      ? 'iPhone/iPad'
      : /Windows/.test(userAgent)
        ? 'Windows'
        : /Mac OS/.test(userAgent)
          ? 'Mac'
          : /Linux/.test(userAgent)
            ? 'Linux'
            : 'Device';
  const browser = /Firefox\//.test(userAgent)
    ? 'Firefox'
    : /Edg\//.test(userAgent)
      ? 'Edge'
      : /Chrome\//.test(userAgent)
        ? 'Chrome'
        : /Safari\//.test(userAgent)
          ? 'Safari'
          : 'browser';
  return `${system} · ${browser}`;
}

/** Checks a typed code and returns a sign-in token for the device. */
export function pair(
  code: unknown,
  userAgent: string,
  now = Date.now(),
): string {
  wrongCodes = wrongCodes.filter((at) => now - at < WRONG_CODE_WINDOW_MS);
  if (wrongCodes.length >= MAX_WRONG_CODES) {
    throw new ApiError(
      429,
      'pairing_locked',
      'Too many wrong codes. Wait ten minutes and try again',
    );
  }
  const given = Buffer.from(typeof code === 'string' ? plainCode(code) : '');
  const wanted = Buffer.from(plainCode(pairingCode()));
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
    wrongCodes.push(now);
    throw new ApiError(
      401,
      'pairing_wrong_code',
      'That code is not right. Look again in Settings on the computer',
    );
  }
  const token = randomBytes(32).toString('base64url');
  setPairedDevices([
    ...getPairedDevices(),
    {
      hash: hash(token),
      label: deviceLabel(userAgent),
      at: new Date(now).toISOString(),
    },
  ]);
  return token;
}

/** Whether the request's cookie belongs to a paired device. */
export function isPaired(cookieHeader: string | undefined): boolean {
  const token = cookieHeader
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  if (!token) return false;
  const wanted = hash(token);
  return getPairedDevices().some((device) => device.hash === wanted);
}

export function sessionCookie(token: string): string {
  return `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000`;
}

/** The computer's addresses on its networks (IPv4, not loopback). */
function localAddresses(): string[] {
  return Object.values(networkInterfaces())
    .flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal)
    .map((i) => i!.address);
}

/** Adapters for virtual machines and containers: no phone is on those networks. */
const VIRTUAL =
  /vethernet|wsl|hyper-v|virtualbox|vmware|vmnet|docker|^br-|^veth|^virbr|tailscale|zerotier/i;

/** Addresses other devices can open, like http://192.168.1.20:3002 (real adapters only). */
export function networkAddresses(port: number): string[] {
  return Object.entries(networkInterfaces())
    .filter(([name]) => !VIRTUAL.test(name))
    .flatMap(([, list]) => list ?? [])
    .filter((i) => i.family === 'IPv4' && !i.internal)
    .map((i) => `http://${i.address}:${port}`);
}

/** Only our own names and addresses: a page elsewhere cannot point a made-up name at this computer. */
export function isOwnHost(host: string | undefined, port: number): boolean {
  if (!host) return false;
  const match = /^([^:]+):(\d+)$/.exec(host.toLowerCase());
  if (!match || Number(match[2]) !== port) return false;
  const name = match[1]!;
  const me = hostname().toLowerCase();
  return [
    ...localAddresses(),
    'localhost',
    '127.0.0.1',
    me,
    `${me}.local`,
  ].includes(name);
}

let listener: Server | null = null;
let listening: number | null = null;

/** Starts, stops or moves the network listener to match the saved settings. */
export async function applyNetwork(): Promise<void> {
  const { enabled, port } = getNetworkSettings();
  if (listener && (!enabled || listening !== port)) {
    const old = listener;
    listener = null;
    listening = null;
    await closeServer(old);
    console.log('Other devices on the network can no longer open the app');
  }
  if (!enabled || listener) return;
  pairingCode();
  const { createApiServer } = await import('./server.ts');
  const server = createApiServer({ port, allowedOrigins: [], network: true });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '0.0.0.0', () => resolve());
  });
  listener = server;
  listening = port;
  const addresses = networkAddresses(port);
  console.log(
    addresses.length
      ? `Other devices on your network can open the app at ${addresses.join(' or ')}`
      : `The app is open to your network on port ${port}, but this computer has no network address right now`,
  );
}

/** For tests and shutdown. */
export async function stopNetwork(): Promise<void> {
  if (!listener) return;
  const old = listener;
  listener = null;
  listening = null;
  await closeServer(old);
}

function closeServer(server: Server): Promise<void> {
  const closed = new Promise<void>((resolve) => server.close(() => resolve()));
  server.closeAllConnections();
  return closed;
}

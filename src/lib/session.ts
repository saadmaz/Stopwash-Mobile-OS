import { storage } from './storage';
import type { SignInResult, User } from './types';

/**
 * A phone is registered in STOPWASH OS as a device and paired here once with its device ID and
 * secret. Staff then sign in on it with their PIN, exactly like a counter tablet.
 */
export interface DevicePairing {
  deviceId: string;
  deviceSecret: string;
}

export interface StoredSession {
  token: string;
  expiresAt: string;
  user: User;
}

const DEVICE_KEY = 'swm.device';
const SESSION_KEY = 'swm.session';

function readJson<T>(key: string): T | null {
  const raw = storage.get(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    storage.remove(key);
    return null;
  }
}

export const getDevice = () => readJson<DevicePairing>(DEVICE_KEY);
export const setDevice = (d: DevicePairing) => storage.set(DEVICE_KEY, JSON.stringify(d));
export const clearDevice = () => storage.remove(DEVICE_KEY);

export function getSession(now = new Date()): StoredSession | null {
  const s = readJson<StoredSession>(SESSION_KEY);
  if (!s) return null;
  if (new Date(s.expiresAt).getTime() <= now.getTime()) {
    storage.remove(SESSION_KEY);
    return null;
  }
  return s;
}

export const setSession = (r: SignInResult) =>
  storage.set(
    SESSION_KEY,
    JSON.stringify({ token: r.token, expiresAt: r.expiresAt, user: r.user }),
  );
export const clearSession = () => storage.remove(SESSION_KEY);

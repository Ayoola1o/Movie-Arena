import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { readDatabase, writeDatabase } from './db.ts';

interface AdminSession {
  token: string;
  expiresAt: number;
}

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const activeSessions = new Map<string, AdminSession>();

function getEnvPasscode(): string {
  return (process.env.ADMIN_PASSCODE ?? '').trim();
}

export function hashPasscode(passcode: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function constantTimeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyPasscode(passcode: string): boolean {
  const envPass = getEnvPasscode();
  if (envPass.length > 0) {
    return constantTimeCompareStrings(passcode, envPass);
  }

  const db = readDatabase();
  if (!db.adminCredential) return false;
  const candidate = hashPasscode(passcode, db.adminCredential.salt);
  return constantTimeCompareStrings(candidate.hash, db.adminCredential.hash);
}

export function getAdminAuthStatus(): {
  needsSetup: boolean;
  configuredViaEnv: boolean;
} {
  const envPass = getEnvPasscode();
  if (envPass.length > 0) {
    return { needsSetup: false, configuredViaEnv: true };
  }
  const db = readDatabase();
  return {
    needsSetup: !db.adminCredential,
    configuredViaEnv: false,
  };
}

export function claimFirstAdminPasscode(passcode: string): { ok: boolean; error?: string } {
  if (getEnvPasscode().length > 0) {
    return { ok: false, error: 'Admin passcode is already configured via environment settings.' };
  }
  const db = readDatabase();
  if (db.adminCredential) {
    return { ok: false, error: 'Admin passcode has already been set up.' };
  }
  if (passcode.length < 6 || passcode.length > 128) {
    return { ok: false, error: 'Passcode must be between 6 and 128 characters.' };
  }
  db.adminCredential = hashPasscode(passcode);
  writeDatabase(db);
  return { ok: true };
}

export function createAdminSession(): string {
  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, {
    token,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

export function isValidAdminToken(token: string | null): boolean {
  if (!token) return false;
  const session = activeSessions.get(token);
  if (!session) return false;
  if (Date.now() > session.expiresAt) {
    activeSessions.delete(token);
    return false;
  }
  return true;
}

export function revokeAdminToken(token: string | null): void {
  if (token) {
    activeSessions.delete(token);
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!isValidAdminToken(token)) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  next();
}

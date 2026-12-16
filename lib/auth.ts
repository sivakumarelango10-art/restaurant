import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { NextRequest } from 'next/server';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'STAFF';
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters');
  }
  return secret;
}

export const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'rms_session';

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signToken(user: AuthUser): string {
  return jwt.sign(
    {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

export function verifyToken(token: string): AuthUser | null {
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as AuthUser;
    if (
      !decoded ||
      typeof decoded.id !== 'string' ||
      typeof decoded.name !== 'string' ||
      typeof decoded.email !== 'string' ||
      (decoded.role !== 'ADMIN' && decoded.role !== 'STAFF')
    ) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function getAuthTokenFromRequest(req: Request | NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.substring(7).trim();
  }

  const cookieHeader = req.headers.get('cookie');
  if (!cookieHeader) return null;

  for (const cookie of cookieHeader.split(';').map((value) => value.trim())) {
    if (cookie.startsWith(`${SESSION_COOKIE_NAME}=`)) {
      return cookie.substring(SESSION_COOKIE_NAME.length + 1);
    }
  }

  return null;
}

export async function getAuthenticatedUser(req: Request | NextRequest): Promise<AuthUser | null> {
  const token = getAuthTokenFromRequest(req);
  if (!token) return null;
  return verifyToken(token);
}

export function requireAuth(user: AuthUser | null): asserts user is AuthUser {
  if (!user) throw new Error('UNAUTHORIZED');
}

export function requireAdmin(user: AuthUser | null): asserts user is AuthUser {
  if (!user || user.role !== 'ADMIN') throw new Error('FORBIDDEN');
}

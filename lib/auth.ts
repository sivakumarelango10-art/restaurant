import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { NextRequest } from 'next/server';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'STAFF';
}

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret-rms-change-in-prod-2026';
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
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

export function verifyToken(token: string): AuthUser | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthUser;
    return decoded;
  } catch {
    return null;
  }
}

export function getAuthTokenFromRequest(req: Request | NextRequest): string | null {
  // Check Authorization header
  const authHeader = req.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7).trim();
  }

  // Check Cookie header
  const cookieHeader = req.headers.get('cookie');
  if (cookieHeader) {
    const cookies = cookieHeader.split(';').map((c) => c.trim());
    for (const cookie of cookies) {
      if (cookie.startsWith(`${SESSION_COOKIE_NAME}=`)) {
        return cookie.substring(SESSION_COOKIE_NAME.length + 1);
      }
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
  if (!user) {
    throw new Error('UNAUTHORIZED');
  }
}

export function requireAdmin(user: AuthUser | null): asserts user is AuthUser {
  if (!user || user.role !== 'ADMIN') {
    throw new Error('FORBIDDEN');
  }
}

import bcrypt from 'bcryptjs'
import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'

export interface AuthenticatedRequest extends Request {
  userId?: string
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12)
}

export async function verifyPassword(
  password: string,
  passwordHash: string,
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash)
}

export function createToken(userId: string): string {
  const secret = process.env.JWT_SECRET
  if (!secret) throw new Error('JWT_SECRET is not configured')

  return jwt.sign({ sub: userId }, secret, { expiresIn: '7d' })
}

export function requireAuth(
  request: AuthenticatedRequest,
  response: Response,
  next: NextFunction,
): void {
  const authorization = request.header('authorization')
  const token = authorization?.startsWith('Bearer ')
    ? authorization.slice(7)
    : null
  const secret = process.env.JWT_SECRET

  if (!token || !secret) {
    response.status(401).json({ error: 'Authentication required' })
    return
  }

  try {
    const payload = jwt.verify(token, secret)
    if (typeof payload === 'string' || !payload.sub) {
      response.status(401).json({ error: 'Invalid authentication token' })
      return
    }

    request.userId = payload.sub
    next()
  } catch {
    response.status(401).json({ error: 'Invalid or expired authentication token' })
  }
}

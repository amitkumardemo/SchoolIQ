import {
  CallHandler,
  ConflictException,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable, of, tap, catchError, throwError } from 'rxjs';

interface CachedResponse {
  statusCode: number;
  body: unknown;
  expiresAt: number;
}

const TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_ENTRIES = 2000;

const responseCache = new Map<string, CachedResponse>();
const inFlight = new Set<string>();

function cleanupExpired() {
  const now = Date.now();
  for (const [k, v] of responseCache.entries()) {
    if (v.expiresAt <= now) {
      responseCache.delete(k);
    }
  }
  if (responseCache.size > MAX_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
}

/**
 * Protects critical POST/PUT/PATCH routes (payments, receipts, bulk writes)
 * from accidental double-clicks or retries when the client sends `Idempotency-Key`.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();

    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
      return next.handle();
    }

    const rawKey = req.headers['idempotency-key'];
    const key = typeof rawKey === 'string' ? rawKey.trim() : '';
    if (!key) return next.handle();

    cleanupExpired();

    const scopedKey = `${req.method}:${req.originalUrl || req.url}:${key}`;
    const existing = responseCache.get(scopedKey);
    if (existing && existing.expiresAt > Date.now()) {
      res.setHeader('x-idempotent-replay', 'true');
      res.status(existing.statusCode);
      return of(existing.body);
    }

    if (inFlight.has(scopedKey)) {
      throw new ConflictException(
        'Duplicate request already in progress for this Idempotency-Key.'
      );
    }

    inFlight.add(scopedKey);

    return next.handle().pipe(
      tap((body) => {
        inFlight.delete(scopedKey);
        responseCache.set(scopedKey, {
          statusCode: res.statusCode || 200,
          body,
          expiresAt: Date.now() + TTL_MS,
        });
      }),
      catchError((err: unknown) => {
        inFlight.delete(scopedKey);
        return throwError(() => err);
      })
    );
  }
}

import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';
import { recordRequestLatency } from './latency-metrics.js';

@Injectable()
export class ObservabilityInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    const existingId = req.headers['x-request-id'];
    const requestId =
      typeof existingId === 'string' && existingId.trim()
        ? existingId.trim()
        : crypto.randomUUID();
    res.setHeader('x-request-id', requestId);

    const start = performance.now();
    const method = req.method;
    const path = req.originalUrl || req.url;

    const emit = (statusCode: number, errorMessage?: string) => {
      const durationMs = Math.round((performance.now() - start) * 100) / 100;
      const isError = statusCode >= 500 || Boolean(errorMessage);
      recordRequestLatency(durationMs, isError);

      // Skip noisy health checks in routine logs unless failing
      if (path === '/health' && !isError) return;

      const logLine = {
        level: isError ? 'error' : statusCode >= 400 ? 'warn' : 'info',
        ts: new Date().toISOString(),
        requestId,
        method,
        path,
        statusCode,
        durationMs,
        ...(errorMessage ? { error: errorMessage } : {}),
      };
      console.log(JSON.stringify(logLine));
    };

    return next.handle().pipe(
      tap({
        next: () => emit(res.statusCode || 200),
        error: (err: unknown) => {
          const msg = err instanceof Error ? err.message : 'Unhandled error';
          emit(res.statusCode >= 400 ? res.statusCode : 500, msg);
        },
      })
    );
  }
}

import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import compression from 'compression';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { validateBackendEnv } from './config/env.validation.js';

async function bootstrap() {
  const envConfig = validateBackendEnv();
  const app = await NestFactory.create(AppModule, { bodyParser: false });

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(compression({ threshold: 1024 }));
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ limit: '15mb', extended: true }));

  const expressApp = app.getHttpAdapter().getInstance();
  if (typeof expressApp?.disable === 'function') {
    expressApp.disable('x-powered-by');
  }

  // Baseline HTTP security headers across all backend API responses
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=()'
    );
    if (envConfig.nodeEnv === 'production') {
      res.setHeader(
        'Strict-Transport-Security',
        'max-age=31536000; includeSubDomains'
      );
    }
    next();
  });

  // Strictly enforce configured trusted origins for browser requests
  const rawOrigins = [
    process.env.TRUSTED_ORIGINS || '',
    process.env.FRONTEND_URL || '',
    process.env.NEXT_PUBLIC_APP_URL || '',
  ]
    .join(',')
    .split(',')
    .map((o) => o.trim().toLowerCase().replace(/\/+$/, ''))
    .filter(Boolean);

  const allowedOrigins = new Set(rawOrigins);

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void
    ) => {
      // Server-to-server Next.js proxy requests and curl carry no Origin header
      if (!origin) return callback(null, true);

      const normalized = origin.toLowerCase().replace(/\/+$/, '');
      const isLocalDev =
        envConfig.nodeEnv !== 'production' &&
        (normalized.startsWith('http://localhost:') ||
          normalized.startsWith('http://127.0.0.1:') ||
          normalized === 'http://localhost' ||
          normalized === 'http://127.0.0.1');

      const isPlatformDomain =
        allowedOrigins.has(normalized) ||
        normalized.endsWith('.anvayrobo.com') ||
        normalized === 'https://anvayrobo.com' ||
        normalized.endsWith('.vercel.app');

      if (isLocalDev || isPlatformDomain) {
        return callback(null, true);
      }

      return callback(new Error(`Origin "${origin}" rejected by CORS policy`), false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  });

  const port = envConfig.port;
  await app.listen(port, '0.0.0.0');
  console.log(`SchoolIQ Backend Server running at: http://0.0.0.0:${port}`);
}

await bootstrap();

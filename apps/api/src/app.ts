import express, { type ErrorRequestHandler } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { pinoHttp } from 'pino-http';
import { ZodError } from 'zod';
import type { Database } from './database/client.js';
import type { WorkflowRuntime } from './workflows/runtime.js';
import { apiRouter } from './routes/api.js';
import { AppError } from './utils/errors.js';
export function createApp(db: Database, runtime: WorkflowRuntime, origin: string) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin,
      methods: ['GET', 'POST', 'PATCH'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Organization-Id'],
    }),
  );
  app.use(express.json({ limit: '32kb' }));
  app.use(
    pinoHttp({
      redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
      serializers: {
        req: (req) => ({ id: req.id, method: req.method, url: String(req.url).split('?')[0] }),
      },
    }),
  );
  app.use(
    rateLimit({
      windowMs: 60000,
      limit: 120,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: { code: 'RATE_LIMIT', message: 'Too many requests. Try again shortly.' } },
    }),
  );
  app.use('/api/v1', apiRouter(db, runtime));
  app.use((_req, _res, next) => next(new AppError(404, 'NOT_FOUND', 'API route not found.')));
  const errors: ErrorRequestHandler = (error, req, res, _next) => {
    if (error instanceof ZodError) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Check the request fields.',
          fields: error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
      });
      return;
    }
    if (error instanceof AppError) {
      res.status(error.status).json({ error: { code: error.code, message: error.message } });
      return;
    }
    req.log.error({ code: 'INTERNAL_ERROR' }, 'Request failed');
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'The request could not be completed.' } });
  };
  app.use(errors);
  return app;
}

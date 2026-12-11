import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { connectDatabase } from './config/db';
import { errorHandler, sanitizeMiddleware } from './middleware/errorHandler';
import authRoutes from './routes/auth.routes';
import leadsRoutes from './routes/leads.routes';
import callsRoutes from './routes/calls.routes';
import followupsRoutes from './routes/followups.routes';
import dashboardRoutes from './routes/dashboard.routes';
import employeesRoutes from './routes/employees.routes';
import operationsRoutes from './routes/operations.routes';
import reportsRoutes from './routes/reports.routes';
import superAdminRoutes from './routes/superAdmin.routes';
import subscriptionsRoutes from './routes/subscriptions.routes';

export function createApp() {
  const app = express();

  app.use(helmet());
  const allowedOrigins = env.clientUrl
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/$/, '');
        if (
          allowedOrigins.includes(normalized) ||
          normalized.endsWith('.vercel.app') ||
          normalized.startsWith('http://localhost:')
        ) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );
  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(sanitizeMiddleware);
  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api', apiLimiter);

  app.get('/api/health', async (_req, res) => {
    let dbStatus = 'connected';
    let dbError: string | undefined;
    try {
      await connectDatabase();
    } catch (err) {
      dbStatus = 'error';
      dbError = err instanceof Error ? err.message : 'Unknown DB error';
    }
    res.json({
      success: true,
      service: 'Skenetic CallFlow API',
      status: 'healthy',
      db: dbStatus,
      ...(dbError ? { dbError } : {}),
      timestamp: new Date().toISOString(),
    });
  });

  // Ensure MongoDB is connected for all API routes (Vercel serverless safe)
  app.use('/api', async (_req, res, next) => {
    try {
      await connectDatabase();
      next();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Database connection failed';
      res.status(503).json({
        success: false,
        code: 'DB_CONNECTION_ERROR',
        message: `Database connection failed: ${msg}`,
      });
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/leads', leadsRoutes);
  app.use('/api/calls', callsRoutes);
  app.use('/api/followups', followupsRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/employees', employeesRoutes);
  app.use('/api/operations', operationsRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/super-admin', superAdminRoutes);
  app.use('/api/subscriptions', subscriptionsRoutes);

  app.use((_req, res) => {
    res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'API route not found' });
  });

  app.use(errorHandler);
  return app;
}

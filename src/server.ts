import dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

import express from 'express';
import path from 'path';
import config from './config';
import logger from './utils/logger';
import { database } from './database';
import { 
  securityMiddleware, 
  rateLimiter, 
  requestLogger, 
  errorHandler, 
  notFoundHandler,
  ensureDirectories 
} from './middleware';
import { extractTenantFromSubdomain } from './middleware/subdomain';
import routes from './routes';

class BusinessPerformanceStudioServer {
  private app: express.Application;

  constructor() {
    this.app = express();
    this.initializeDirectories();
    this.initializeMiddleware();
    this.initializeRoutes();
    this.initializeErrorHandling();
  }

  private initializeDirectories(): void {
    ensureDirectories();
  }

  private async initializeDatabase(): Promise<void> {
    try {
      const isHealthy = await database.healthCheck();
      if (isHealthy) {
        logger.info('Database connection established successfully', {
          service: 'database',
          provider: 'mysql',
        });
      } else {
        logger.warn('Database health check failed - starting with limited functionality', {
          service: 'database',
        });
      }
    } catch (error) {
      logger.error('Database initialization failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        service: 'database',
      });
      // Continue starting server even if database fails (graceful degradation)
    }
  }

  private initializeMiddleware(): void {
    // Trust proxy for rate limiting behind reverse proxy
    this.app.set('trust proxy', 1);

    // Extract tenant from subdomain (PRIMEIRO middleware)
    this.app.use(extractTenantFromSubdomain);

    // Security middleware
    this.app.use(securityMiddleware);

    // Rate limiting
    this.app.use(rateLimiter);

    // Request parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Request logging
    this.app.use(requestLogger);

    // Serve static files
    this.app.use(express.static(path.join(__dirname, '../public')));
    this.app.use('/output', express.static(config.output.directory));

    logger.info('Middleware initialized');
  }

  private initializeRoutes(): void {
    // API routes
    this.app.use('/', routes);

    // Serve frontend for SPA routes
    this.app.get('*', (req, res) => {
      // Only serve index.html for non-API routes
      if (!req.path.startsWith('/api') && !req.path.startsWith('/health') && !req.path.startsWith('/output')) {
        res.sendFile(path.join(__dirname, '../public/index.html'));
      } else {
        res.status(404).json({
          success: false,
          message: `Route ${req.method} ${req.path} not found`,
          timestamp: new Date().toISOString(),
        });
      }
    });

    logger.info('Routes initialized');
  }

  private initializeErrorHandling(): void {
    // 404 handler
    this.app.use(notFoundHandler);

    // Global error handler
    this.app.use(errorHandler);

    // Handle uncaught exceptions
    process.on('uncaughtException', async (error: Error) => {
      logger.error('Uncaught Exception:', error);
      await this.gracefulShutdown();
      process.exit(1);
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', async (reason: unknown, promise: Promise<unknown>) => {
      logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
      await this.gracefulShutdown();
      process.exit(1);
    });

    // Handle graceful shutdown
    process.on('SIGTERM', async () => {
      logger.info('SIGTERM received, shutting down gracefully');
      await this.gracefulShutdown();
      process.exit(0);
    });

    process.on('SIGINT', async () => {
      logger.info('SIGINT received, shutting down gracefully');
      await this.gracefulShutdown();
      process.exit(0);
    });

    logger.info('Error handling initialized');
  }

  private async gracefulShutdown(): Promise<void> {
    try {
      logger.info('Starting graceful shutdown...');
      
      // Close database connections
      await database.disconnect();
      logger.info('Database connections closed');
    } catch (error) {
      logger.error('Error during graceful shutdown', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  public async start(): Promise<void> {
    // Initialize database first
    await this.initializeDatabase();

    this.app.listen(config.port, () => {
      logger.info(`🚀 Business Performance Studio server started`, {
        port: config.port,
        environment: config.env,
        version: process.env.npm_package_version || '2.0.0',
        nodeVersion: process.version,
        authMode: process.env.AUTH_MODE || 'standalone',
        database: 'mysql',
      });

      logger.info('Server endpoints:', {
        api: `http://localhost:${config.port}/api/v2`,
        auth: `http://localhost:${config.port}/api/auth`,
        health: `http://localhost:${config.port}/health`,
        frontend: `http://localhost:${config.port}`,
      });
    });
  }

  public getApp(): express.Application {
    return this.app;
  }
}

// Start server if this file is run directly
if (require.main === module) {
  const server = new BusinessPerformanceStudioServer();
  server.start().catch((error) => {
    logger.error('Failed to start server', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    process.exit(1);
  });
}

export default BusinessPerformanceStudioServer;
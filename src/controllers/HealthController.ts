import { Request, Response } from 'express';
import fs from 'fs';
import config from '../config';
import { HealthCheckResponse } from '../models';
import logger from '../utils/logger';

export class HealthController {
  /**
   * Health check endpoint
   */
  getHealth = async (req: Request, res: Response): Promise<void> => {
    try {
      // Check CE.SDK availability
      let cesdkAvailable = false;
      try {
        // Try to require CE.SDK to check if it's available
        await import('@cesdk/node');
        cesdkAvailable = true;
      } catch (error) {
        logger.warn('CE.SDK not available:', error);
      }

      // Check file system access
      const fileSystemAvailable = fs.existsSync(config.output.directory);

      const allServicesHealthy = cesdkAvailable && fileSystemAvailable;

      const healthResponse: HealthCheckResponse = {
        status: allServicesHealthy ? 'healthy' : 'unhealthy',
        timestamp: new Date().toISOString(),
        version: process.env.npm_package_version || '2.0.0',
        services: {
          cesdk: cesdkAvailable,
          fileSystem: fileSystemAvailable,
        },
      };

      const statusCode = allServicesHealthy ? 200 : 503;
      res.status(statusCode).json(healthResponse);

      logger.info('Health check performed', { 
        status: healthResponse.status,
        services: healthResponse.services 
      });
    } catch (error) {
      logger.error('Error in health check:', error);
      
      const healthResponse: HealthCheckResponse = {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        version: process.env.npm_package_version || '2.0.0',
        services: {
          cesdk: false,
          fileSystem: false,
        },
      };

      res.status(503).json(healthResponse);
    }
  };

  /**
   * Readiness probe endpoint
   */
  getReadiness = async (req: Request, res: Response): Promise<void> => {
    // For now, readiness is the same as health
    // In a more complex setup, this could check database connections, etc.
    await this.getHealth(req, res);
  };

  /**
   * Liveness probe endpoint
   */
  getLiveness = (req: Request, res: Response): void => {
    // Simple liveness check - if the process is running, it's alive
    res.status(200).json({
      status: 'alive',
      timestamp: new Date().toISOString(),
    });
  };
}
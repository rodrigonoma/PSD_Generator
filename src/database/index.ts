import { PrismaClient } from '@prisma/client';
import logger from '../utils/logger';

class DatabaseService {
  private static instance: DatabaseService;
  private prisma: PrismaClient;

  private constructor() {
    this.prisma = new PrismaClient({
      log: ['query', 'info', 'warn', 'error'],
    });

    // Eventos de logging
    this.prisma.$on('query', (e) => {
      logger.debug('Database Query', {
        query: e.query,
        params: e.params,
        duration: `${e.duration}ms`,
      });
    });

    this.prisma.$on('error', (e) => {
      logger.error('Database Error', {
        target: e.target,
        message: e.message,
      });
    });
  }

  public static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  public getClient(): PrismaClient {
    return this.prisma;
  }

  public async connect(): Promise<void> {
    try {
      await this.prisma.$connect();
      logger.info('Database connected successfully', {
        service: 'database',
        provider: 'mysql',
      });
    } catch (error) {
      logger.error('Failed to connect to database', {
        error: error instanceof Error ? error.message : 'Unknown error',
        service: 'database',
      });
      throw error;
    }
  }

  public async disconnect(): Promise<void> {
    try {
      await this.prisma.$disconnect();
      logger.info('Database disconnected successfully', {
        service: 'database',
      });
    } catch (error) {
      logger.error('Failed to disconnect from database', {
        error: error instanceof Error ? error.message : 'Unknown error',
        service: 'database',
      });
    }
  }

  public async healthCheck(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      logger.error('Database health check failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        service: 'database',
      });
      return false;
    }
  }

  // Método para executar transações
  public async transaction<T>(
    callback: (tx: PrismaClient) => Promise<T>
  ): Promise<T> {
    return this.prisma.$transaction(callback);
  }
}

// Exportar instância singleton
export const database = DatabaseService.getInstance();
export default database;
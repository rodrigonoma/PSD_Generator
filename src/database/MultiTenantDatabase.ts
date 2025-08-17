import { PrismaClient } from '@prisma/client';
import logger from '../utils/logger';

interface TenantConfig {
  host: string;
  port: number;
  username: string;
  password: string;
  database: string;
}

export interface TenantInfo {
  empresa: string;
  database: string;
  config: TenantConfig;
}

export class MultiTenantDatabase {
  private static instance: MultiTenantDatabase;
  private tenantClients: Map<string, PrismaClient> = new Map();
  private tenantConfigs: Map<string, TenantInfo> = new Map();

  private constructor() {
    this.initializeTenantConfigs();
  }

  public static getInstance(): MultiTenantDatabase {
    if (!MultiTenantDatabase.instance) {
      MultiTenantDatabase.instance = new MultiTenantDatabase();
    }
    return MultiTenantDatabase.instance;
  }

  /**
   * Initialize tenant configurations
   * In production, this would come from a configuration service or database
   */
  private initializeTenantConfigs(): void {
    // Default configuration template
    const defaultConfig = {
      host: process.env.DB_HOST || '127.0.0.1',
      port: parseInt(process.env.DB_PORT || '3306'),
      username: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
    };

    // Register tenant databases
    // Each tenant has format: hb_{empresa}_bp
    const tenants = [
      'construpar',
      'hypnobox',
      'bp8',
      'demo',
      // Add more tenants as needed
    ];

    tenants.forEach(empresa => {
      const tenantInfo: TenantInfo = {
        empresa,
        database: `hb_${empresa}_bp`,
        config: {
          ...defaultConfig,
          database: `hb_${empresa}_bp`,
        }
      };

      this.tenantConfigs.set(empresa, tenantInfo);
      
      logger.info('Tenant configuration registered', {
        empresa,
        database: tenantInfo.database,
        service: 'multi-tenant',
      });
    });
  }

  /**
   * Get or create Prisma client for a specific tenant
   */
  public async getTenantClient(empresa: string): Promise<PrismaClient> {
    if (!empresa) {
      throw new Error('Empresa is required for multi-tenant access');
    }

    // Check if client already exists and is connected
    if (this.tenantClients.has(empresa)) {
      const existingClient = this.tenantClients.get(empresa)!;
      
      try {
        // Test connection
        await existingClient.$queryRaw`SELECT 1`;
        return existingClient;
      } catch (error) {
        logger.warn('Existing tenant client connection failed, recreating', {
          empresa,
          error: error instanceof Error ? error.message : 'Unknown error',
          service: 'multi-tenant',
        });
        
        // Close existing client and remove from cache
        await this.closeTenantClient(empresa);
      }
    }

    // Get tenant configuration
    const tenantInfo = this.tenantConfigs.get(empresa);
    if (!tenantInfo) {
      throw new Error(`Tenant configuration not found for empresa: ${empresa}`);
    }

    // Create new Prisma client for this tenant
    const databaseUrl = this.buildDatabaseUrl(tenantInfo.config);
    
    const prismaClient = new PrismaClient({
      datasources: {
        db: {
          url: databaseUrl,
        },
      },
      log: [
        { level: 'query', emit: 'event' },
        { level: 'error', emit: 'event' },
        { level: 'info', emit: 'event' },
        { level: 'warn', emit: 'event' },
      ],
    });

    // Set up logging for this tenant client
    prismaClient.$on('query', (e) => {
      logger.debug('Prisma Query', {
        empresa,
        query: e.query,
        duration: `${e.duration}ms`,
        service: 'multi-tenant-db',
      });
    });

    prismaClient.$on('error', (e) => {
      logger.error('Prisma Error', {
        empresa,
        error: e.message,
        service: 'multi-tenant-db',
      });
    });

    try {
      // Test connection
      await prismaClient.$connect();
      await prismaClient.$queryRaw`SELECT 1`;
      
      // Store client in cache
      this.tenantClients.set(empresa, prismaClient);
      
      logger.info('Tenant database connection established', {
        empresa,
        database: tenantInfo.database,
        service: 'multi-tenant',
      });

      return prismaClient;
    } catch (error) {
      await prismaClient.$disconnect();
      
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to connect to tenant database', {
        empresa,
        database: tenantInfo.database,
        error: errorMessage,
        service: 'multi-tenant',
      });

      throw new Error(`Failed to connect to database for empresa ${empresa}: ${errorMessage}`);
    }
  }

  /**
   * Build database URL for a tenant
   */
  private buildDatabaseUrl(config: TenantConfig): string {
    const { host, port, username, password, database } = config;
    
    if (password) {
      return `mysql://${username}:${password}@${host}:${port}/${database}?schema=public&connection_limit=10&pool_timeout=20`;
    } else {
      return `mysql://${username}@${host}:${port}/${database}?schema=public&connection_limit=10&pool_timeout=20`;
    }
  }

  /**
   * Close connection for a specific tenant
   */
  public async closeTenantClient(empresa: string): Promise<void> {
    const client = this.tenantClients.get(empresa);
    if (client) {
      try {
        await client.$disconnect();
        this.tenantClients.delete(empresa);
        
        logger.info('Tenant database connection closed', {
          empresa,
          service: 'multi-tenant',
        });
      } catch (error) {
        logger.error('Error closing tenant database connection', {
          empresa,
          error: error instanceof Error ? error.message : 'Unknown error',
          service: 'multi-tenant',
        });
      }
    }
  }

  /**
   * Close all tenant connections
   */
  public async closeAllConnections(): Promise<void> {
    const closePromises = Array.from(this.tenantClients.keys()).map(empresa =>
      this.closeTenantClient(empresa)
    );

    await Promise.all(closePromises);
    
    logger.info('All tenant database connections closed', {
      service: 'multi-tenant',
    });
  }

  /**
   * Get list of available tenants
   */
  public getAvailableTenants(): string[] {
    return Array.from(this.tenantConfigs.keys());
  }

  /**
   * Get tenant info
   */
  public getTenantInfo(empresa: string): TenantInfo | undefined {
    return this.tenantConfigs.get(empresa);
  }

  /**
   * Register new tenant (for dynamic tenant registration)
   */
  public registerTenant(empresa: string, config?: Partial<TenantConfig>): void {
    const defaultConfig = {
      host: process.env.DB_HOST || '127.0.0.1',
      port: parseInt(process.env.DB_PORT || '3306'),
      username: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
    };

    const tenantInfo: TenantInfo = {
      empresa,
      database: `hb_${empresa}_bp`,
      config: {
        ...defaultConfig,
        ...config,
        database: `hb_${empresa}_bp`,
      }
    };

    this.tenantConfigs.set(empresa, tenantInfo);
    
    logger.info('New tenant registered', {
      empresa,
      database: tenantInfo.database,
      service: 'multi-tenant',
    });
  }

  /**
   * Remove tenant configuration and close connection
   */
  public async removeTenant(empresa: string): Promise<void> {
    await this.closeTenantClient(empresa);
    this.tenantConfigs.delete(empresa);
    
    logger.info('Tenant removed', {
      empresa,
      service: 'multi-tenant',
    });
  }
}

export default MultiTenantDatabase.getInstance();
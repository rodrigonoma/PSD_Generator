"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MultiTenantDatabase = void 0;
const client_1 = require("@prisma/client");
const logger_1 = __importDefault(require("../utils/logger"));
class MultiTenantDatabase {
    constructor() {
        this.tenantClients = new Map();
        this.tenantConfigs = new Map();
        this.initializeTenantConfigs();
    }
    static getInstance() {
        if (!MultiTenantDatabase.instance) {
            MultiTenantDatabase.instance = new MultiTenantDatabase();
        }
        return MultiTenantDatabase.instance;
    }
    initializeTenantConfigs() {
        const defaultConfig = {
            host: process.env.DB_HOST || '127.0.0.1',
            port: parseInt(process.env.DB_PORT || '3306'),
            username: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
        };
        const tenants = [
            'construpar',
            'hypnobox',
            'bp8',
            'demo',
        ];
        tenants.forEach(empresa => {
            const tenantInfo = {
                empresa,
                database: `hb_${empresa}_bp`,
                config: {
                    ...defaultConfig,
                    database: `hb_${empresa}_bp`,
                }
            };
            this.tenantConfigs.set(empresa, tenantInfo);
            logger_1.default.info('Tenant configuration registered', {
                empresa,
                database: tenantInfo.database,
                service: 'multi-tenant',
            });
        });
    }
    async getTenantClient(empresa) {
        if (!empresa) {
            throw new Error('Empresa is required for multi-tenant access');
        }
        if (this.tenantClients.has(empresa)) {
            const existingClient = this.tenantClients.get(empresa);
            try {
                await existingClient.$queryRaw `SELECT 1`;
                return existingClient;
            }
            catch (error) {
                logger_1.default.warn('Existing tenant client connection failed, recreating', {
                    empresa,
                    error: error instanceof Error ? error.message : 'Unknown error',
                    service: 'multi-tenant',
                });
                await this.closeTenantClient(empresa);
            }
        }
        const tenantInfo = this.tenantConfigs.get(empresa);
        if (!tenantInfo) {
            throw new Error(`Tenant configuration not found for empresa: ${empresa}`);
        }
        const databaseUrl = this.buildDatabaseUrl(tenantInfo.config);
        const prismaClient = new client_1.PrismaClient({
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
        prismaClient.$on('query', (e) => {
            logger_1.default.debug('Prisma Query', {
                empresa,
                query: e.query,
                duration: `${e.duration}ms`,
                service: 'multi-tenant-db',
            });
        });
        prismaClient.$on('error', (e) => {
            logger_1.default.error('Prisma Error', {
                empresa,
                error: e.message,
                service: 'multi-tenant-db',
            });
        });
        try {
            await prismaClient.$connect();
            await prismaClient.$queryRaw `SELECT 1`;
            this.tenantClients.set(empresa, prismaClient);
            logger_1.default.info('Tenant database connection established', {
                empresa,
                database: tenantInfo.database,
                service: 'multi-tenant',
            });
            return prismaClient;
        }
        catch (error) {
            await prismaClient.$disconnect();
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            logger_1.default.error('Failed to connect to tenant database', {
                empresa,
                database: tenantInfo.database,
                error: errorMessage,
                service: 'multi-tenant',
            });
            throw new Error(`Failed to connect to database for empresa ${empresa}: ${errorMessage}`);
        }
    }
    buildDatabaseUrl(config) {
        const { host, port, username, password, database } = config;
        if (password) {
            return `mysql://${username}:${password}@${host}:${port}/${database}?schema=public&connection_limit=10&pool_timeout=20`;
        }
        else {
            return `mysql://${username}@${host}:${port}/${database}?schema=public&connection_limit=10&pool_timeout=20`;
        }
    }
    async closeTenantClient(empresa) {
        const client = this.tenantClients.get(empresa);
        if (client) {
            try {
                await client.$disconnect();
                this.tenantClients.delete(empresa);
                logger_1.default.info('Tenant database connection closed', {
                    empresa,
                    service: 'multi-tenant',
                });
            }
            catch (error) {
                logger_1.default.error('Error closing tenant database connection', {
                    empresa,
                    error: error instanceof Error ? error.message : 'Unknown error',
                    service: 'multi-tenant',
                });
            }
        }
    }
    async closeAllConnections() {
        const closePromises = Array.from(this.tenantClients.keys()).map(empresa => this.closeTenantClient(empresa));
        await Promise.all(closePromises);
        logger_1.default.info('All tenant database connections closed', {
            service: 'multi-tenant',
        });
    }
    getAvailableTenants() {
        return Array.from(this.tenantConfigs.keys());
    }
    getTenantInfo(empresa) {
        return this.tenantConfigs.get(empresa);
    }
    registerTenant(empresa, config) {
        const defaultConfig = {
            host: process.env.DB_HOST || '127.0.0.1',
            port: parseInt(process.env.DB_PORT || '3306'),
            username: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
        };
        const tenantInfo = {
            empresa,
            database: `hb_${empresa}_bp`,
            config: {
                ...defaultConfig,
                ...config,
                database: `hb_${empresa}_bp`,
            }
        };
        this.tenantConfigs.set(empresa, tenantInfo);
        logger_1.default.info('New tenant registered', {
            empresa,
            database: tenantInfo.database,
            service: 'multi-tenant',
        });
    }
    async removeTenant(empresa) {
        await this.closeTenantClient(empresa);
        this.tenantConfigs.delete(empresa);
        logger_1.default.info('Tenant removed', {
            empresa,
            service: 'multi-tenant',
        });
    }
}
exports.MultiTenantDatabase = MultiTenantDatabase;
exports.default = MultiTenantDatabase.getInstance();
//# sourceMappingURL=MultiTenantDatabase.js.map
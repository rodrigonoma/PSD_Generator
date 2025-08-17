"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.database = void 0;
const client_1 = require("@prisma/client");
const logger_1 = __importDefault(require("../utils/logger"));
class DatabaseService {
    constructor() {
        this.prisma = new client_1.PrismaClient({
            log: ['query', 'info', 'warn', 'error'],
        });
        this.prisma.$on('query', (e) => {
            logger_1.default.debug('Database Query', {
                query: e.query,
                params: e.params,
                duration: `${e.duration}ms`,
            });
        });
        this.prisma.$on('error', (e) => {
            logger_1.default.error('Database Error', {
                target: e.target,
                message: e.message,
            });
        });
    }
    static getInstance() {
        if (!DatabaseService.instance) {
            DatabaseService.instance = new DatabaseService();
        }
        return DatabaseService.instance;
    }
    getClient() {
        return this.prisma;
    }
    async connect() {
        try {
            await this.prisma.$connect();
            logger_1.default.info('Database connected successfully', {
                service: 'database',
                provider: 'mysql',
            });
        }
        catch (error) {
            logger_1.default.error('Failed to connect to database', {
                error: error instanceof Error ? error.message : 'Unknown error',
                service: 'database',
            });
            throw error;
        }
    }
    async disconnect() {
        try {
            await this.prisma.$disconnect();
            logger_1.default.info('Database disconnected successfully', {
                service: 'database',
            });
        }
        catch (error) {
            logger_1.default.error('Failed to disconnect from database', {
                error: error instanceof Error ? error.message : 'Unknown error',
                service: 'database',
            });
        }
    }
    async healthCheck() {
        try {
            await this.prisma.$queryRaw `SELECT 1`;
            return true;
        }
        catch (error) {
            logger_1.default.error('Database health check failed', {
                error: error instanceof Error ? error.message : 'Unknown error',
                service: 'database',
            });
            return false;
        }
    }
    async transaction(callback) {
        return this.prisma.$transaction(callback);
    }
}
exports.database = DatabaseService.getInstance();
exports.default = exports.database;
//# sourceMappingURL=index.js.map
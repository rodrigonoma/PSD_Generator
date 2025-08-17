"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const express_1 = __importDefault(require("express"));
const path_1 = __importDefault(require("path"));
const config_1 = __importDefault(require("./config"));
const logger_1 = __importDefault(require("./utils/logger"));
const database_1 = require("./database");
const middleware_1 = require("./middleware");
const subdomain_1 = require("./middleware/subdomain");
const routes_1 = __importDefault(require("./routes"));
class BusinessPerformanceStudioServer {
    constructor() {
        this.app = (0, express_1.default)();
        this.initializeDirectories();
        this.initializeMiddleware();
        this.initializeRoutes();
        this.initializeErrorHandling();
    }
    initializeDirectories() {
        (0, middleware_1.ensureDirectories)();
    }
    async initializeDatabase() {
        try {
            const isHealthy = await database_1.database.healthCheck();
            if (isHealthy) {
                logger_1.default.info('Database connection established successfully', {
                    service: 'database',
                    provider: 'mysql',
                });
            }
            else {
                logger_1.default.warn('Database health check failed - starting with limited functionality', {
                    service: 'database',
                });
            }
        }
        catch (error) {
            logger_1.default.error('Database initialization failed', {
                error: error instanceof Error ? error.message : 'Unknown error',
                service: 'database',
            });
        }
    }
    initializeMiddleware() {
        this.app.set('trust proxy', 1);
        this.app.use(subdomain_1.extractTenantFromSubdomain);
        this.app.use(middleware_1.securityMiddleware);
        this.app.use(middleware_1.rateLimiter);
        this.app.use(express_1.default.json({ limit: '10mb' }));
        this.app.use(express_1.default.urlencoded({ extended: true, limit: '10mb' }));
        this.app.use(middleware_1.requestLogger);
        this.app.use(express_1.default.static(path_1.default.join(__dirname, '../public')));
        this.app.use('/output', express_1.default.static(config_1.default.output.directory));
        logger_1.default.info('Middleware initialized');
    }
    initializeRoutes() {
        this.app.use('/', routes_1.default);
        this.app.get('*', (req, res) => {
            if (!req.path.startsWith('/api') && !req.path.startsWith('/health') && !req.path.startsWith('/output')) {
                res.sendFile(path_1.default.join(__dirname, '../public/index.html'));
            }
            else {
                res.status(404).json({
                    success: false,
                    message: `Route ${req.method} ${req.path} not found`,
                    timestamp: new Date().toISOString(),
                });
            }
        });
        logger_1.default.info('Routes initialized');
    }
    initializeErrorHandling() {
        this.app.use(middleware_1.notFoundHandler);
        this.app.use(middleware_1.errorHandler);
        process.on('uncaughtException', async (error) => {
            logger_1.default.error('Uncaught Exception:', error);
            await this.gracefulShutdown();
            process.exit(1);
        });
        process.on('unhandledRejection', async (reason, promise) => {
            logger_1.default.error('Unhandled Rejection at:', promise, 'reason:', reason);
            await this.gracefulShutdown();
            process.exit(1);
        });
        process.on('SIGTERM', async () => {
            logger_1.default.info('SIGTERM received, shutting down gracefully');
            await this.gracefulShutdown();
            process.exit(0);
        });
        process.on('SIGINT', async () => {
            logger_1.default.info('SIGINT received, shutting down gracefully');
            await this.gracefulShutdown();
            process.exit(0);
        });
        logger_1.default.info('Error handling initialized');
    }
    async gracefulShutdown() {
        try {
            logger_1.default.info('Starting graceful shutdown...');
            await database_1.database.disconnect();
            logger_1.default.info('Database connections closed');
        }
        catch (error) {
            logger_1.default.error('Error during graceful shutdown', {
                error: error instanceof Error ? error.message : 'Unknown error',
            });
        }
    }
    async start() {
        await this.initializeDatabase();
        this.app.listen(config_1.default.port, () => {
            logger_1.default.info(`🚀 Business Performance Studio server started`, {
                port: config_1.default.port,
                environment: config_1.default.env,
                version: process.env.npm_package_version || '2.0.0',
                nodeVersion: process.version,
                authMode: process.env.AUTH_MODE || 'standalone',
                database: 'mysql',
            });
            logger_1.default.info('Server endpoints:', {
                api: `http://localhost:${config_1.default.port}/api/v2`,
                auth: `http://localhost:${config_1.default.port}/api/auth`,
                health: `http://localhost:${config_1.default.port}/health`,
                frontend: `http://localhost:${config_1.default.port}`,
            });
        });
    }
    getApp() {
        return this.app;
    }
}
if (require.main === module) {
    const server = new BusinessPerformanceStudioServer();
    server.start().catch((error) => {
        logger_1.default.error('Failed to start server', {
            error: error instanceof Error ? error.message : 'Unknown error',
        });
        process.exit(1);
    });
}
exports.default = BusinessPerformanceStudioServer;
//# sourceMappingURL=server.js.map
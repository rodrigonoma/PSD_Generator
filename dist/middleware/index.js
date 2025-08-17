"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ensureDirectories = exports.optionalAuth = exports.requireRole = exports.authenticateToken = exports.notFoundHandler = exports.errorHandler = exports.requestLogger = exports.uploadMiddleware = exports.rateLimiter = exports.securityMiddleware = void 0;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const helmet_1 = __importDefault(require("helmet"));
const compression_1 = __importDefault(require("compression"));
const cors_1 = __importDefault(require("cors"));
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const config_1 = __importDefault(require("../config"));
const logger_1 = __importDefault(require("../utils/logger"));
const HybridAuthService_1 = __importDefault(require("../services/HybridAuthService"));
const MultiTenantDatabase_1 = __importDefault(require("../database/MultiTenantDatabase"));
exports.securityMiddleware = [
    (0, helmet_1.default)({
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                styleSrc: ["'self'", "'unsafe-inline'", 'fonts.googleapis.com', 'https://cdnjs.cloudflare.com'],
                fontSrc: ["'self'", "fonts.gstatic.com"],
                imgSrc: ["'self'", "data:", "blob:"],
                scriptSrc: ["'self'", 'https://cdnjs.cloudflare.com', 'https://cdn.jsdelivr.net'],
            },
        },
    }),
    (0, compression_1.default)(),
    (0, cors_1.default)({
        origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:4200'],
        credentials: true,
    }),
];
exports.rateLimiter = (0, express_rate_limit_1.default)({
    windowMs: config_1.default.security.rateLimitWindow,
    max: config_1.default.security.rateLimitRequests,
    message: {
        success: false,
        message: 'Too many requests from this IP, please try again later.',
        timestamp: new Date().toISOString(),
    },
    standardHeaders: true,
    legacyHeaders: false,
});
const storage = multer_1.default.memoryStorage();
exports.uploadMiddleware = (0, multer_1.default)({
    storage,
    limits: {
        fileSize: config_1.default.upload.maxFileSize,
    },
    fileFilter: (req, file, cb) => {
        const ext = path_1.default.extname(file.originalname).toLowerCase();
        if (config_1.default.upload.allowedTypes.includes(ext)) {
            cb(null, true);
        }
        else {
            cb(new Error(`File type ${ext} not allowed. Only ${config_1.default.upload.allowedTypes.join(', ')} files are permitted.`));
        }
    },
});
const requestLogger = (req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        const duration = Date.now() - start;
        logger_1.default.info('HTTP Request', {
            method: req.method,
            url: req.url,
            statusCode: res.statusCode,
            duration: `${duration}ms`,
            userAgent: req.get('User-Agent'),
            ip: req.ip,
        });
    });
    next();
};
exports.requestLogger = requestLogger;
const errorHandler = (error, req, res, next) => {
    logger_1.default.error('Unhandled error', {
        error: error.message,
        stack: error.stack,
        url: req.url,
        method: req.method,
    });
    const response = {
        success: false,
        message: config_1.default.env === 'production' ? 'Internal server error' : error.message,
        timestamp: new Date().toISOString(),
    };
    if (error instanceof multer_1.default.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            response.message = 'File too large. Maximum size is 50MB.';
            res.status(413).json(response);
            return;
        }
    }
    if (error.message && error.message.includes('not allowed')) {
        response.message = error.message;
        res.status(400).json(response);
        return;
    }
    res.status(500).json(response);
};
exports.errorHandler = errorHandler;
const notFoundHandler = (req, res) => {
    const response = {
        success: false,
        message: `Route ${req.method} ${req.url} not found`,
        timestamp: new Date().toISOString(),
    };
    res.status(404).json(response);
};
exports.notFoundHandler = notFoundHandler;
const authenticateToken = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        const token = authHeader && authHeader.split(' ')[1];
        if (!token) {
            const response = {
                success: false,
                message: 'Token de acesso necessário',
                timestamp: new Date().toISOString(),
            };
            res.status(401).json(response);
            return;
        }
        const empresa = req.empresa;
        if (!empresa) {
            const response = {
                success: false,
                message: 'Empresa não identificada. Acesse através do subdomínio correto.',
                timestamp: new Date().toISOString(),
            };
            res.status(400).json(response);
            return;
        }
        if (!req.tenantDb) {
            try {
                req.tenantDb = await MultiTenantDatabase_1.default.getTenantClient(empresa);
                logger_1.default.debug('Tenant database connected via auth middleware', {
                    empresa,
                    service: 'auth-middleware',
                });
            }
            catch (error) {
                logger_1.default.error('Failed to connect to tenant database', {
                    empresa,
                    error: error instanceof Error ? error.message : 'Unknown error',
                    service: 'auth-middleware',
                });
                const response = {
                    success: false,
                    message: 'Erro ao conectar com banco de dados da empresa',
                    timestamp: new Date().toISOString(),
                };
                res.status(500).json(response);
                return;
            }
        }
        const decoded = await HybridAuthService_1.default.verifyToken(token, req.tenantDb);
        req.user = decoded;
        req.user = {
            ...decoded,
            empresa,
        };
        next();
    }
    catch (error) {
        logger_1.default.error('Authentication failed', {
            error: error instanceof Error ? error.message : 'Unknown error',
            service: 'auth-middleware',
        });
        const response = {
            success: false,
            message: 'Token inválido',
            timestamp: new Date().toISOString(),
        };
        res.status(403).json(response);
    }
};
exports.authenticateToken = authenticateToken;
const requireRole = (roles) => {
    return (req, res, next) => {
        if (!req.user) {
            const response = {
                success: false,
                message: 'Usuário não autenticado',
                timestamp: new Date().toISOString(),
            };
            res.status(401).json(response);
            return;
        }
        if (!roles.includes(req.user.role)) {
            const response = {
                success: false,
                message: 'Permissões insuficientes',
                timestamp: new Date().toISOString(),
            };
            res.status(403).json(response);
            return;
        }
        next();
    };
};
exports.requireRole = requireRole;
const optionalAuth = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        const token = authHeader && authHeader.split(' ')[1];
        if (token) {
            const decoded = await HybridAuthService_1.default.verifyToken(token);
            req.user = decoded;
        }
        next();
    }
    catch (error) {
        next();
    }
};
exports.optionalAuth = optionalAuth;
const ensureDirectories = () => {
    const directories = [
        config_1.default.upload.destination,
        config_1.default.output.directory,
        'logs',
    ];
    directories.forEach(dir => {
        if (!fs_1.default.existsSync(dir)) {
            fs_1.default.mkdirSync(dir, { recursive: true });
            logger_1.default.info(`Directory created: ${dir}`);
        }
    });
};
exports.ensureDirectories = ensureDirectories;
//# sourceMappingURL=index.js.map
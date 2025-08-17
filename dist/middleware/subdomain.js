"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.developmentTenantOverride = exports.extractTenantFromSubdomain = void 0;
const logger_1 = __importDefault(require("../utils/logger"));
const MultiTenantDatabase_1 = __importDefault(require("../database/MultiTenantDatabase"));
const extractTenantFromSubdomain = async (req, res, next) => {
    try {
        let empresa;
        const host = req.get('host') || req.hostname;
        logger_1.default.debug('Extracting tenant from host', {
            host,
            hostname: req.hostname,
            originalUrl: req.originalUrl,
            service: 'subdomain-middleware',
        });
        if (host.includes('localhost') || host.includes('127.0.0.1')) {
            empresa = req.get('x-tenant') || 'demo';
            logger_1.default.info('Development environment detected', {
                host,
                empresa,
                source: req.get('x-tenant') ? 'header' : 'default',
                service: 'subdomain-middleware',
            });
        }
        else {
            const subdomain = extractSubdomainFromHost(host);
            if (!subdomain) {
                const response = {
                    success: false,
                    message: 'Subdomínio não encontrado. Acesse através de empresa.hypnobox.bp.com.br',
                    timestamp: new Date().toISOString(),
                };
                res.status(400).json(response);
                return;
            }
            empresa = subdomain;
            logger_1.default.info('Production subdomain extracted', {
                host,
                subdomain,
                empresa,
                service: 'subdomain-middleware',
            });
        }
        const availableTenants = MultiTenantDatabase_1.default.getAvailableTenants();
        if (!availableTenants.includes(empresa)) {
            logger_1.default.warn('Unsupported tenant accessed', {
                empresa,
                host,
                availableTenants,
                service: 'subdomain-middleware',
            });
            const response = {
                success: false,
                message: `Empresa "${empresa}" não encontrada. Empresas disponíveis: ${availableTenants.join(', ')}`,
                timestamp: new Date().toISOString(),
            };
            res.status(404).json(response);
            return;
        }
        req.empresa = empresa;
        if (isPublicRoute(req.path)) {
            try {
                req.tenantDb = await MultiTenantDatabase_1.default.getTenantClient(empresa);
                logger_1.default.debug('Tenant database connected for public route', {
                    empresa,
                    path: req.path,
                    service: 'subdomain-middleware',
                });
            }
            catch (error) {
                logger_1.default.error('Failed to connect to tenant database for public route', {
                    empresa,
                    path: req.path,
                    error: error instanceof Error ? error.message : 'Unknown error',
                    service: 'subdomain-middleware',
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
        next();
    }
    catch (error) {
        logger_1.default.error('Error in subdomain middleware', {
            error: error instanceof Error ? error.message : 'Unknown error',
            host: req.get('host'),
            service: 'subdomain-middleware',
        });
        const response = {
            success: false,
            message: 'Erro interno do servidor',
            timestamp: new Date().toISOString(),
        };
        res.status(500).json(response);
    }
};
exports.extractTenantFromSubdomain = extractTenantFromSubdomain;
function extractSubdomainFromHost(host) {
    const cleanHost = host.split(':')[0];
    const parts = cleanHost.split('.');
    if (parts.length >= 4) {
        return parts[0];
    }
    if (parts.length >= 2 && !cleanHost.includes('localhost')) {
        return parts[0];
    }
    return null;
}
function isPublicRoute(path) {
    const publicRoutes = [
        '/health',
        '/api/auth/login',
        '/api/auth/register',
        '/config',
        '/favicon.ico',
        '/logo-hypnobox.png',
        '/',
        '/style.css',
        '/script.js'
    ];
    return publicRoutes.some(route => path === route || path.startsWith(route));
}
const developmentTenantOverride = (req, res, next) => {
    if (process.env.NODE_ENV === 'development') {
        const tenantOverride = req.get('x-tenant');
        if (tenantOverride) {
            req.empresa = tenantOverride;
            logger_1.default.debug('Development tenant override', {
                originalEmpresa: req.empresa,
                overrideEmpresa: tenantOverride,
                service: 'subdomain-middleware',
            });
        }
    }
    next();
};
exports.developmentTenantOverride = developmentTenantOverride;
//# sourceMappingURL=subdomain.js.map
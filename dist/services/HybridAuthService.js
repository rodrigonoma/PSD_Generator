"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.HybridAuthService = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const axios_1 = __importDefault(require("axios"));
const AuthService_1 = __importDefault(require("./AuthService"));
const client_1 = require("@prisma/client");
const database_1 = __importDefault(require("../database"));
const logger_1 = __importDefault(require("../utils/logger"));
class HybridAuthService {
    constructor() {
        this.authMode = process.env.AUTH_MODE || 'hybrid';
        this.enableLocalAuth = process.env.ENABLE_LOCAL_AUTH === 'true';
        this.enableCrmAuth = process.env.ENABLE_CRM_AUTH === 'true';
        this.crmAuthUrl = process.env.CRM_AUTH_URL || '';
        this.crmJwtSecret = process.env.CRM_JWT_SECRET || '';
        this.crmSyncEndpoint = process.env.CRM_SYNC_ENDPOINT || '';
        this.crmApiKey = process.env.CRM_API_KEY || '';
        this.crmClientId = process.env.CRM_CLIENT_ID || '';
    }
    async verifyToken(token) {
        if (this.enableLocalAuth) {
            try {
                const localPayload = await AuthService_1.default.verifyToken(token);
                if (localPayload) {
                    logger_1.default.debug('Token validated locally', { userId: localPayload.userId });
                    return localPayload;
                }
            }
            catch (error) {
                logger_1.default.debug('Local token validation failed, trying CRM', {
                    error: error instanceof Error ? error.message : 'Unknown error'
                });
            }
        }
        if (this.enableCrmAuth) {
            try {
                const crmPayload = await this.validateCrmToken(token);
                if (crmPayload) {
                    const localUser = await this.syncCrmUser(crmPayload);
                    const localPayload = {
                        userId: localUser.id,
                        email: localUser.email,
                        role: localUser.role,
                    };
                    logger_1.default.info('Token validated via CRM', {
                        userId: localPayload.userId,
                        crmUserId: crmPayload.userId
                    });
                    return localPayload;
                }
            }
            catch (error) {
                logger_1.default.warn('CRM token validation failed', {
                    error: error instanceof Error ? error.message : 'Unknown error'
                });
            }
        }
        throw new Error('Token inválido em ambos os sistemas');
    }
    async validateCrmToken(token) {
        try {
            if (this.crmJwtSecret) {
                try {
                    const decoded = jsonwebtoken_1.default.verify(token, this.crmJwtSecret);
                    if (decoded.source === 'crm') {
                        return decoded;
                    }
                }
                catch (jwtError) {
                    logger_1.default.debug('Direct JWT validation failed, trying API validation');
                }
            }
            if (this.crmAuthUrl) {
                const response = await axios_1.default.post(this.crmAuthUrl, { token }, {
                    headers: {
                        'Authorization': `Bearer ${this.crmApiKey}`,
                        'Content-Type': 'application/json',
                        'X-Client-ID': this.crmClientId,
                    },
                    timeout: 5000,
                });
                if (response.data.success && response.data.user) {
                    const user = response.data.user;
                    return {
                        userId: user.id,
                        email: user.email,
                        name: user.name || `${user.firstName} ${user.lastName}`.trim(),
                        role: this.mapCrmRoleToLocal(user.role),
                        company: user.company,
                        source: 'crm',
                    };
                }
            }
            return null;
        }
        catch (error) {
            logger_1.default.error('CRM token validation error', {
                error: error instanceof Error ? error.message : 'Unknown error',
                crmAuthUrl: this.crmAuthUrl,
            });
            throw error;
        }
    }
    async syncCrmUser(crmPayload) {
        const prisma = database_1.default.getClient();
        try {
            let user = await prisma.user.findFirst({
                where: {
                    OR: [
                        { email: crmPayload.email },
                        { username: `crm_${crmPayload.userId}` },
                    ],
                },
            });
            if (user) {
                user = await prisma.user.update({
                    where: { id: user.id },
                    data: {
                        email: crmPayload.email,
                        firstName: crmPayload.name.split(' ')[0] || null,
                        lastName: crmPayload.name.split(' ').slice(1).join(' ') || null,
                        company: crmPayload.company,
                        role: crmPayload.role,
                        lastLogin: new Date(),
                        isActive: true,
                    },
                });
                logger_1.default.debug('CRM user updated locally', {
                    localUserId: user.id,
                    crmUserId: crmPayload.userId
                });
            }
            else {
                user = await prisma.user.create({
                    data: {
                        email: crmPayload.email,
                        username: `crm_${crmPayload.userId}`,
                        password: 'CRM_MANAGED',
                        firstName: crmPayload.name.split(' ')[0] || null,
                        lastName: crmPayload.name.split(' ').slice(1).join(' ') || null,
                        company: crmPayload.company,
                        role: crmPayload.role,
                        isActive: true,
                        emailVerified: true,
                        lastLogin: new Date(),
                    },
                });
                logger_1.default.info('CRM user created locally', {
                    localUserId: user.id,
                    crmUserId: crmPayload.userId,
                    email: crmPayload.email
                });
            }
            await prisma.auditLog.create({
                data: {
                    userId: user.id,
                    action: user ? 'CRM_USER_SYNC' : 'CRM_USER_CREATE',
                    resource: 'user',
                    resourceId: user.id,
                    details: JSON.stringify({
                        crmUserId: crmPayload.userId,
                        source: 'crm',
                    }),
                },
            });
            return user;
        }
        catch (error) {
            logger_1.default.error('Failed to sync CRM user', {
                error: error instanceof Error ? error.message : 'Unknown error',
                crmUserId: crmPayload.userId,
                email: crmPayload.email,
            });
            throw error;
        }
    }
    mapCrmRoleToLocal(crmRole) {
        const roleMapping = {
            'admin': client_1.UserRole.ADMIN,
            'administrator': client_1.UserRole.ADMIN,
            'manager': client_1.UserRole.MANAGER,
            'user': client_1.UserRole.USER,
            'client': client_1.UserRole.USER,
            'guest': client_1.UserRole.GUEST,
        };
        const lowerRole = crmRole.toLowerCase();
        return roleMapping[lowerRole] || client_1.UserRole.USER;
    }
    getAuthConfig() {
        return {
            mode: this.authMode,
            enableLocalAuth: this.enableLocalAuth,
            enableCrmAuth: this.enableCrmAuth,
            hasCrmConfig: !!(this.crmAuthUrl && this.crmApiKey),
            features: {
                localLogin: this.enableLocalAuth,
                crmIntegration: this.enableCrmAuth,
                hybridMode: this.authMode === 'hybrid',
            },
        };
    }
    async syncAllCrmUsers() {
        if (!this.crmSyncEndpoint || !this.crmApiKey) {
            throw new Error('CRM sync not configured');
        }
        try {
            const response = await axios_1.default.get(this.crmSyncEndpoint, {
                headers: {
                    'Authorization': `Bearer ${this.crmApiKey}`,
                    'X-Client-ID': this.crmClientId,
                },
                timeout: 30000,
            });
            const users = response.data.users || [];
            let synced = 0;
            let errors = 0;
            for (const crmUser of users) {
                try {
                    await this.syncCrmUser({
                        userId: crmUser.id,
                        email: crmUser.email,
                        name: `${crmUser.firstName} ${crmUser.lastName}`.trim(),
                        role: this.mapCrmRoleToLocal(crmUser.role),
                        company: crmUser.company,
                        source: 'crm',
                    });
                    synced++;
                }
                catch (error) {
                    logger_1.default.error('Failed to sync individual CRM user', {
                        crmUserId: crmUser.id,
                        error: error instanceof Error ? error.message : 'Unknown error',
                    });
                    errors++;
                }
            }
            logger_1.default.info('CRM users sync completed', { synced, errors, total: users.length });
            return { synced, errors };
        }
        catch (error) {
            logger_1.default.error('Failed to sync CRM users', {
                error: error instanceof Error ? error.message : 'Unknown error',
                endpoint: this.crmSyncEndpoint,
            });
            throw error;
        }
    }
    async verifyToken(token, tenantDb) {
        if (this.enableLocalAuth) {
            try {
                let localPayload;
                if (tenantDb) {
                    localPayload = await AuthService_1.default.verifyTokenWithTenant(token, tenantDb);
                }
                else {
                    localPayload = await AuthService_1.default.verifyToken(token);
                }
                if (localPayload) {
                    logger_1.default.debug('Token validated locally', {
                        userId: localPayload.userId,
                        empresa: localPayload.empresa
                    });
                    return localPayload;
                }
            }
            catch (error) {
                logger_1.default.debug('Local token validation failed, trying CRM', {
                    error: error instanceof Error ? error.message : 'Unknown error'
                });
            }
        }
        if (this.enableCrmAuth) {
            try {
                const crmPayload = await this.validateCrmToken(token);
                if (crmPayload) {
                    const localUser = await this.syncCrmUser(crmPayload);
                    const localPayload = {
                        userId: localUser.id,
                        email: localUser.email,
                        role: localUser.role,
                        empresa: localUser.empresa,
                    };
                    logger_1.default.info('Token validated via CRM', {
                        userId: localPayload.userId,
                        crmUserId: crmPayload.userId
                    });
                    return localPayload;
                }
            }
            catch (error) {
                logger_1.default.debug('CRM token validation failed', {
                    error: error instanceof Error ? error.message : 'Unknown error'
                });
            }
        }
        throw new Error('Token inválido em ambos os sistemas');
    }
}
exports.HybridAuthService = HybridAuthService;
exports.default = new HybridAuthService();
//# sourceMappingURL=HybridAuthService.js.map
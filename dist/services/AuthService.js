"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const client_1 = require("@prisma/client");
const database_1 = __importDefault(require("../database"));
const logger_1 = __importDefault(require("../utils/logger"));
class AuthService {
    constructor() {
        this.saltRounds = 12;
        this.jwtSecret = process.env.JWT_SECRET || 'your-secret-key';
        this.jwtExpiresIn = process.env.JWT_EXPIRES_IN || '7d';
    }
    async register(data) {
        const prisma = database_1.default.getClient();
        try {
            const existingUser = await prisma.user.findFirst({
                where: {
                    OR: [
                        { email: data.email },
                        { username: data.username }
                    ]
                }
            });
            if (existingUser) {
                if (existingUser.email === data.email) {
                    throw new Error('Email já está em uso');
                }
                if (existingUser.username === data.username) {
                    throw new Error('Username já está em uso');
                }
            }
            const hashedPassword = await bcryptjs_1.default.hash(data.password, this.saltRounds);
            const user = await prisma.user.create({
                data: {
                    email: data.email,
                    username: data.username,
                    password: hashedPassword,
                    firstName: data.firstName,
                    lastName: data.lastName,
                    company: data.company,
                    empresa: data.empresa,
                    role: client_1.UserRole.USER,
                },
            });
            await this.createAuditLog(user.id, 'REGISTER', 'user', user.id, {
                email: data.email,
                username: data.username,
            });
            logger_1.default.info('User registered successfully', {
                userId: user.id,
                email: user.email,
                service: 'auth',
            });
            return this.generateToken(user);
        }
        catch (error) {
            logger_1.default.error('Registration failed', {
                email: data.email,
                error: error instanceof Error ? error.message : 'Unknown error',
                service: 'auth',
            });
            throw error;
        }
    }
    async login(credentials, ipAddress, userAgent) {
        const prisma = database_1.default.getClient();
        try {
            const user = await prisma.user.findUnique({
                where: { email: credentials.email },
            });
            if (!user || !user.isActive) {
                throw new Error('Credenciais inválidas');
            }
            const isPasswordValid = await bcryptjs_1.default.compare(credentials.password, user.password);
            if (!isPasswordValid) {
                throw new Error('Credenciais inválidas');
            }
            await prisma.user.update({
                where: { id: user.id },
                data: { lastLogin: new Date() },
            });
            await this.createAuditLog(user.id, 'LOGIN', 'user', user.id, {
                email: credentials.email,
            }, ipAddress, userAgent);
            logger_1.default.info('User logged in successfully', {
                userId: user.id,
                email: user.email,
                service: 'auth',
            });
            return this.generateToken(user);
        }
        catch (error) {
            logger_1.default.error('Login failed', {
                email: credentials.email,
                error: error instanceof Error ? error.message : 'Unknown error',
                service: 'auth',
            });
            throw error;
        }
    }
    async loginWithTenant(credentials, tenantDb, ipAddress, userAgent) {
        try {
            const user = await tenantDb.user.findUnique({
                where: { email: credentials.email },
            });
            if (!user || !user.isActive) {
                throw new Error('Credenciais inválidas');
            }
            const isPasswordValid = await bcryptjs_1.default.compare(credentials.password, user.password);
            if (!isPasswordValid) {
                throw new Error('Credenciais inválidas');
            }
            await tenantDb.user.update({
                where: { id: user.id },
                data: { lastLogin: new Date() },
            });
            await this.createAuditLogWithTenant(tenantDb, user.id, 'LOGIN', 'user', user.id, {
                email: credentials.email,
            }, ipAddress, userAgent);
            logger_1.default.info('User logged in successfully with tenant database', {
                userId: user.id,
                email: user.email,
                empresa: user.empresa,
                service: 'auth',
            });
            return this.generateToken(user);
        }
        catch (error) {
            logger_1.default.error('Login failed with tenant database', {
                email: credentials.email,
                error: error instanceof Error ? error.message : 'Unknown error',
                service: 'auth',
            });
            throw error;
        }
    }
    async verifyToken(token) {
        try {
            const decoded = jsonwebtoken_1.default.verify(token, this.jwtSecret);
            const prisma = database_1.default.getClient();
            const user = await prisma.user.findUnique({
                where: { id: decoded.userId },
                select: { id: true, isActive: true },
            });
            if (!user || !user.isActive) {
                throw new Error('Token inválido');
            }
            return decoded;
        }
        catch (error) {
            logger_1.default.warn('Token verification failed', {
                error: error instanceof Error ? error.message : 'Unknown error',
                service: 'auth',
            });
            throw new Error('Token inválido');
        }
    }
    async verifyTokenWithTenant(token, tenantDb) {
        try {
            const decoded = jsonwebtoken_1.default.verify(token, this.jwtSecret);
            const user = await tenantDb.user.findUnique({
                where: { id: decoded.userId },
                select: { id: true, isActive: true, empresa: true },
            });
            if (!user || !user.isActive) {
                throw new Error('Token inválido');
            }
            if (decoded.empresa !== user.empresa) {
                throw new Error('Token inválido para esta empresa');
            }
            return decoded;
        }
        catch (error) {
            logger_1.default.warn('Token verification with tenant failed', {
                error: error instanceof Error ? error.message : 'Unknown error',
                service: 'auth',
            });
            throw new Error('Token inválido');
        }
    }
    async logout(userId, ipAddress, userAgent) {
        try {
            await this.createAuditLog(userId, 'LOGOUT', 'user', userId, {}, ipAddress, userAgent);
            logger_1.default.info('User logged out successfully', {
                userId,
                service: 'auth',
            });
        }
        catch (error) {
            logger_1.default.error('Logout failed', {
                userId,
                error: error instanceof Error ? error.message : 'Unknown error',
                service: 'auth',
            });
        }
    }
    async getUserById(userId) {
        const prisma = database_1.default.getClient();
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                email: true,
                username: true,
                firstName: true,
                lastName: true,
                company: true,
                role: true,
                isActive: true,
                emailVerified: true,
                lastLogin: true,
                createdAt: true,
                updatedAt: true,
            },
        });
        return user;
    }
    generateToken(user) {
        const payload = {
            userId: user.id,
            email: user.email,
            role: user.role,
            empresa: user.empresa,
        };
        const token = jsonwebtoken_1.default.sign(payload, this.jwtSecret, {
            expiresIn: this.jwtExpiresIn,
        });
        const { password, ...userWithoutPassword } = user;
        return {
            token,
            expiresIn: this.jwtExpiresIn,
            user: userWithoutPassword,
        };
    }
    async createAuditLog(userId, action, resource, resourceId, details, ipAddress, userAgent) {
        try {
            const prisma = database_1.default.getClient();
            await prisma.auditLog.create({
                data: {
                    userId,
                    action,
                    resource,
                    resourceId,
                    details: details ? JSON.stringify(details) : null,
                    ipAddress,
                    userAgent,
                },
            });
        }
        catch (error) {
            logger_1.default.error('Failed to create audit log', {
                userId,
                action,
                error: error instanceof Error ? error.message : 'Unknown error',
                service: 'auth',
            });
        }
    }
    async createAuditLogWithTenant(tenantDb, userId, action, resource, resourceId, details, ipAddress, userAgent) {
        try {
            await tenantDb.auditLog.create({
                data: {
                    userId,
                    action,
                    resource,
                    resourceId,
                    details: details ? JSON.stringify(details) : null,
                    ipAddress,
                    userAgent,
                },
            });
        }
        catch (error) {
            logger_1.default.error('Failed to create audit log with tenant database', {
                userId,
                action,
                error: error instanceof Error ? error.message : 'Unknown error',
                service: 'auth',
            });
        }
    }
}
exports.AuthService = AuthService;
exports.default = new AuthService();
//# sourceMappingURL=AuthService.js.map
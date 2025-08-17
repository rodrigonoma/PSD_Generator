import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, UserRole } from '@prisma/client';
import database from '../database';
import logger from '../utils/logger';
import config from '../config';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  username: string;
  password: string;
  firstName?: string;
  lastName?: string;
  company?: string;
  empresa: string;
}

export interface AuthToken {
  token: string;
  expiresIn: string;
  user: Omit<User, 'password'>;
}

export interface JwtPayload {
  userId: string;
  email: string;
  role: UserRole;
  empresa: string;  // Multi-tenant claim
  iat?: number;
  exp?: number;
}

export class AuthService {
  private readonly jwtSecret: string;
  private readonly jwtExpiresIn: string;
  private readonly saltRounds = 12;

  constructor() {
    this.jwtSecret = process.env.JWT_SECRET || 'your-secret-key';
    this.jwtExpiresIn = process.env.JWT_EXPIRES_IN || '7d';
  }

  /**
   * Registrar novo usuário
   */
  async register(data: RegisterData): Promise<AuthToken> {
    const prisma = database.getClient();

    try {
      // Verificar se email já existe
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

      // Hash da senha
      const hashedPassword = await bcrypt.hash(data.password, this.saltRounds);

      // Criar usuário
      const user = await prisma.user.create({
        data: {
          email: data.email,
          username: data.username,
          password: hashedPassword,
          firstName: data.firstName,
          lastName: data.lastName,
          company: data.company,
          empresa: data.empresa,
          role: UserRole.USER,
        },
      });

      // Log de auditoria
      await this.createAuditLog(user.id, 'REGISTER', 'user', user.id, {
        email: data.email,
        username: data.username,
      });

      logger.info('User registered successfully', {
        userId: user.id,
        email: user.email,
        service: 'auth',
      });

      // Gerar token
      return this.generateToken(user);

    } catch (error) {
      logger.error('Registration failed', {
        email: data.email,
        error: error instanceof Error ? error.message : 'Unknown error',
        service: 'auth',
      });
      throw error;
    }
  }

  /**
   * Login do usuário
   */
  async login(credentials: LoginCredentials, ipAddress?: string, userAgent?: string): Promise<AuthToken> {
    const prisma = database.getClient();

    try {
      // Buscar usuário
      const user = await prisma.user.findUnique({
        where: { email: credentials.email },
      });

      if (!user || !user.isActive) {
        throw new Error('Credenciais inválidas');
      }

      // Verificar senha
      const isPasswordValid = await bcrypt.compare(credentials.password, user.password);
      if (!isPasswordValid) {
        throw new Error('Credenciais inválidas');
      }

      // Atualizar último login
      await prisma.user.update({
        where: { id: user.id },
        data: { lastLogin: new Date() },
      });

      // Log de auditoria
      await this.createAuditLog(user.id, 'LOGIN', 'user', user.id, {
        email: credentials.email,
      }, ipAddress, userAgent);

      logger.info('User logged in successfully', {
        userId: user.id,
        email: user.email,
        service: 'auth',
      });

      // Gerar token
      return this.generateToken(user);

    } catch (error) {
      logger.error('Login failed', {
        email: credentials.email,
        error: error instanceof Error ? error.message : 'Unknown error',
        service: 'auth',
      });
      throw error;
    }
  }

  /**
   * Login do usuário com tenant database específico
   */
  async loginWithTenant(credentials: LoginCredentials, tenantDb: any, ipAddress?: string, userAgent?: string): Promise<AuthToken> {
    try {
      // Buscar usuário no banco do tenant
      const user = await tenantDb.user.findUnique({
        where: { email: credentials.email },
      });

      if (!user || !user.isActive) {
        throw new Error('Credenciais inválidas');
      }

      // Verificar senha
      const isPasswordValid = await bcrypt.compare(credentials.password, user.password);
      if (!isPasswordValid) {
        throw new Error('Credenciais inválidas');
      }

      // Atualizar último login
      await tenantDb.user.update({
        where: { id: user.id },
        data: { lastLogin: new Date() },
      });

      // Log de auditoria
      await this.createAuditLogWithTenant(tenantDb, user.id, 'LOGIN', 'user', user.id, {
        email: credentials.email,
      }, ipAddress, userAgent);

      logger.info('User logged in successfully with tenant database', {
        userId: user.id,
        email: user.email,
        empresa: user.empresa,
        service: 'auth',
      });

      // Gerar token
      return this.generateToken(user);

    } catch (error) {
      logger.error('Login failed with tenant database', {
        email: credentials.email,
        error: error instanceof Error ? error.message : 'Unknown error',
        service: 'auth',
      });
      throw error;
    }
  }

  /**
   * Verificar token JWT
   */
  async verifyToken(token: string): Promise<JwtPayload> {
    try {
      const decoded = jwt.verify(token, this.jwtSecret) as JwtPayload;
      
      // Verificar se usuário ainda existe e está ativo
      const prisma = database.getClient();
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { id: true, isActive: true },
      });

      if (!user || !user.isActive) {
        throw new Error('Token inválido');
      }

      return decoded;
    } catch (error) {
      logger.warn('Token verification failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        service: 'auth',
      });
      throw new Error('Token inválido');
    }
  }

  /**
   * Verificar token JWT com tenant database específico
   */
  async verifyTokenWithTenant(token: string, tenantDb: any): Promise<JwtPayload> {
    try {
      const decoded = jwt.verify(token, this.jwtSecret) as JwtPayload;
      
      // Verificar se usuário ainda existe e está ativo no banco do tenant
      const user = await tenantDb.user.findUnique({
        where: { id: decoded.userId },
        select: { id: true, isActive: true, empresa: true },
      });

      if (!user || !user.isActive) {
        throw new Error('Token inválido');
      }

      // Verificar se a empresa do token confere com a empresa do usuário
      if (decoded.empresa !== user.empresa) {
        throw new Error('Token inválido para esta empresa');
      }

      return decoded;
    } catch (error) {
      logger.warn('Token verification with tenant failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        service: 'auth',
      });
      throw new Error('Token inválido');
    }
  }

  /**
   * Logout (invalidar token)
   */
  async logout(userId: string, ipAddress?: string, userAgent?: string): Promise<void> {
    try {
      // Log de auditoria
      await this.createAuditLog(userId, 'LOGOUT', 'user', userId, {}, ipAddress, userAgent);

      logger.info('User logged out successfully', {
        userId,
        service: 'auth',
      });
    } catch (error) {
      logger.error('Logout failed', {
        userId,
        error: error instanceof Error ? error.message : 'Unknown error',
        service: 'auth',
      });
    }
  }

  /**
   * Obter usuário por ID
   */
  async getUserById(userId: string): Promise<Omit<User, 'password'> | null> {
    const prisma = database.getClient();
    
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

  /**
   * Gerar token JWT
   */
  private generateToken(user: User): AuthToken {
    const payload: JwtPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      empresa: user.empresa,
    };

    const token = jwt.sign(payload, this.jwtSecret, {
      expiresIn: this.jwtExpiresIn,
    });

    // Remover senha do retorno
    const { password, ...userWithoutPassword } = user;

    return {
      token,
      expiresIn: this.jwtExpiresIn,
      user: userWithoutPassword,
    };
  }

  /**
   * Criar log de auditoria
   */
  private async createAuditLog(
    userId: string,
    action: string,
    resource?: string,
    resourceId?: string,
    details?: any,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    try {
      const prisma = database.getClient();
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
    } catch (error) {
      logger.error('Failed to create audit log', {
        userId,
        action,
        error: error instanceof Error ? error.message : 'Unknown error',
        service: 'auth',
      });
    }
  }

  /**
   * Criar log de auditoria com tenant database específico
   */
  private async createAuditLogWithTenant(
    tenantDb: any,
    userId: string,
    action: string,
    resource?: string,
    resourceId?: string,
    details?: any,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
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
    } catch (error) {
      logger.error('Failed to create audit log with tenant database', {
        userId,
        action,
        error: error instanceof Error ? error.message : 'Unknown error',
        service: 'auth',
      });
    }
  }
}

export default new AuthService();
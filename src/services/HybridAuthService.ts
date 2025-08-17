import jwt from 'jsonwebtoken';
import axios from 'axios';
import AuthService, { JwtPayload } from './AuthService';
import { User, UserRole } from '@prisma/client';
import database from '../database';
import logger from '../utils/logger';

export interface CRMTokenPayload {
  userId: string;
  email: string;
  name: string;
  role: string;
  company?: string;
  iat?: number;
  exp?: number;
  source: 'crm';
}

export interface CRMUserSync {
  id: string;
  email: string;
  username: string;
  firstName?: string;
  lastName?: string;
  company?: string;
  role: string;
  isActive: boolean;
}

export type AuthMode = 'hybrid' | 'crm' | 'standalone';

export class HybridAuthService {
  private readonly authMode: AuthMode;
  private readonly enableLocalAuth: boolean;
  private readonly enableCrmAuth: boolean;
  private readonly crmAuthUrl: string;
  private readonly crmJwtSecret: string;
  private readonly crmSyncEndpoint: string;
  private readonly crmApiKey: string;
  private readonly crmClientId: string;

  constructor() {
    this.authMode = (process.env.AUTH_MODE as AuthMode) || 'hybrid';
    this.enableLocalAuth = process.env.ENABLE_LOCAL_AUTH === 'true';
    this.enableCrmAuth = process.env.ENABLE_CRM_AUTH === 'true';
    this.crmAuthUrl = process.env.CRM_AUTH_URL || '';
    this.crmJwtSecret = process.env.CRM_JWT_SECRET || '';
    this.crmSyncEndpoint = process.env.CRM_SYNC_ENDPOINT || '';
    this.crmApiKey = process.env.CRM_API_KEY || '';
    this.crmClientId = process.env.CRM_CLIENT_ID || '';
  }

  /**
   * Verificar token - Híbrido (CRM ou Local)
   */
  async verifyToken(token: string): Promise<JwtPayload> {
    // 1. Tentar validação local primeiro (mais rápido)
    if (this.enableLocalAuth) {
      try {
        const localPayload = await AuthService.verifyToken(token);
        if (localPayload) {
          logger.debug('Token validated locally', { userId: localPayload.userId });
          return localPayload;
        }
      } catch (error) {
        logger.debug('Local token validation failed, trying CRM', { 
          error: error instanceof Error ? error.message : 'Unknown error' 
        });
      }
    }

    // 2. Tentar validação CRM se local falhou
    if (this.enableCrmAuth) {
      try {
        const crmPayload = await this.validateCrmToken(token);
        if (crmPayload) {
          // Sincronizar usuário localmente
          const localUser = await this.syncCrmUser(crmPayload);
          
          // Converter para formato local
          const localPayload: JwtPayload = {
            userId: localUser.id,
            email: localUser.email,
            role: localUser.role,
          };

          logger.info('Token validated via CRM', { 
            userId: localPayload.userId,
            crmUserId: crmPayload.userId 
          });
          
          return localPayload;
        }
      } catch (error) {
        logger.warn('CRM token validation failed', { 
          error: error instanceof Error ? error.message : 'Unknown error' 
        });
      }
    }

    throw new Error('Token inválido em ambos os sistemas');
  }

  /**
   * Validar token contra CRM externo
   */
  private async validateCrmToken(token: string): Promise<CRMTokenPayload | null> {
    try {
      // Método 1: Validação via JWT direto (se compartilhamos o secret)
      if (this.crmJwtSecret) {
        try {
          const decoded = jwt.verify(token, this.crmJwtSecret) as CRMTokenPayload;
          if (decoded.source === 'crm') {
            return decoded;
          }
        } catch (jwtError) {
          logger.debug('Direct JWT validation failed, trying API validation');
        }
      }

      // Método 2: Validação via API do CRM
      if (this.crmAuthUrl) {
        const response = await axios.post(
          this.crmAuthUrl,
          { token },
          {
            headers: {
              'Authorization': `Bearer ${this.crmApiKey}`,
              'Content-Type': 'application/json',
              'X-Client-ID': this.crmClientId,
            },
            timeout: 5000, // 5 segundos timeout
          }
        );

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
    } catch (error) {
      logger.error('CRM token validation error', {
        error: error instanceof Error ? error.message : 'Unknown error',
        crmAuthUrl: this.crmAuthUrl,
      });
      throw error;
    }
  }

  /**
   * Sincronizar usuário do CRM localmente
   */
  private async syncCrmUser(crmPayload: CRMTokenPayload): Promise<User> {
    const prisma = database.getClient();

    try {
      // Verificar se usuário já existe localmente
      let user = await prisma.user.findFirst({
        where: {
          OR: [
            { email: crmPayload.email },
            { username: `crm_${crmPayload.userId}` }, // Username prefixado
          ],
        },
      });

      if (user) {
        // Atualizar dados do usuário existente
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            email: crmPayload.email,
            firstName: crmPayload.name.split(' ')[0] || null,
            lastName: crmPayload.name.split(' ').slice(1).join(' ') || null,
            company: crmPayload.company,
            role: crmPayload.role as UserRole,
            lastLogin: new Date(),
            isActive: true,
          },
        });

        logger.debug('CRM user updated locally', { 
          localUserId: user.id,
          crmUserId: crmPayload.userId 
        });
      } else {
        // Criar novo usuário local
        user = await prisma.user.create({
          data: {
            email: crmPayload.email,
            username: `crm_${crmPayload.userId}`,
            password: 'CRM_MANAGED', // Senha dummy para usuários CRM
            firstName: crmPayload.name.split(' ')[0] || null,
            lastName: crmPayload.name.split(' ').slice(1).join(' ') || null,
            company: crmPayload.company,
            role: crmPayload.role as UserRole,
            isActive: true,
            emailVerified: true, // CRM users são considerados verificados
            lastLogin: new Date(),
          },
        });

        logger.info('CRM user created locally', { 
          localUserId: user.id,
          crmUserId: crmPayload.userId,
          email: crmPayload.email 
        });
      }

      // Log de auditoria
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
    } catch (error) {
      logger.error('Failed to sync CRM user', {
        error: error instanceof Error ? error.message : 'Unknown error',
        crmUserId: crmPayload.userId,
        email: crmPayload.email,
      });
      throw error;
    }
  }

  /**
   * Mapear roles do CRM para roles locais
   */
  private mapCrmRoleToLocal(crmRole: string): UserRole {
    const roleMapping: Record<string, UserRole> = {
      'admin': UserRole.ADMIN,
      'administrator': UserRole.ADMIN,
      'manager': UserRole.MANAGER,
      'user': UserRole.USER,
      'client': UserRole.USER,
      'guest': UserRole.GUEST,
    };

    const lowerRole = crmRole.toLowerCase();
    return roleMapping[lowerRole] || UserRole.USER;
  }

  /**
   * Verificar configuração de autenticação
   */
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

  /**
   * Sincronização bulk de usuários do CRM (opcional)
   */
  async syncAllCrmUsers(): Promise<{ synced: number; errors: number }> {
    if (!this.crmSyncEndpoint || !this.crmApiKey) {
      throw new Error('CRM sync not configured');
    }

    try {
      const response = await axios.get(this.crmSyncEndpoint, {
        headers: {
          'Authorization': `Bearer ${this.crmApiKey}`,
          'X-Client-ID': this.crmClientId,
        },
        timeout: 30000, // 30 segundos para sync completo
      });

      const users: CRMUserSync[] = response.data.users || [];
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
        } catch (error) {
          logger.error('Failed to sync individual CRM user', {
            crmUserId: crmUser.id,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
          errors++;
        }
      }

      logger.info('CRM users sync completed', { synced, errors, total: users.length });
      return { synced, errors };
    } catch (error) {
      logger.error('Failed to sync CRM users', {
        error: error instanceof Error ? error.message : 'Unknown error',
        endpoint: this.crmSyncEndpoint,
      });
      throw error;
    }
  }

  /**
   * Verificar token (local ou CRM) com suporte a multi-tenant
   */
  async verifyToken(token: string, tenantDb?: any): Promise<JwtPayload> {
    // 1. Tentar validação local primeiro (mais rápido)
    if (this.enableLocalAuth) {
      try {
        let localPayload;
        if (tenantDb) {
          localPayload = await AuthService.verifyTokenWithTenant(token, tenantDb);
        } else {
          localPayload = await AuthService.verifyToken(token);
        }
        
        if (localPayload) {
          logger.debug('Token validated locally', { 
            userId: localPayload.userId,
            empresa: localPayload.empresa 
          });
          return localPayload;
        }
      } catch (error) {
        logger.debug('Local token validation failed, trying CRM', { 
          error: error instanceof Error ? error.message : 'Unknown error' 
        });
      }
    }

    // 2. Tentar validação CRM se local falhou
    if (this.enableCrmAuth) {
      try {
        const crmPayload = await this.validateCrmToken(token);
        if (crmPayload) {
          // Sincronizar usuário localmente
          const localUser = await this.syncCrmUser(crmPayload);
          
          // Converter para formato local
          const localPayload: JwtPayload = {
            userId: localUser.id,
            email: localUser.email,
            role: localUser.role,
            empresa: localUser.empresa,
          };

          logger.info('Token validated via CRM', { 
            userId: localPayload.userId,
            crmUserId: crmPayload.userId 
          });
          
          return localPayload;
        }
      } catch (error) {
        logger.debug('CRM token validation failed', { 
          error: error instanceof Error ? error.message : 'Unknown error' 
        });
      }
    }

    // 3. Ambas validações falharam
    throw new Error('Token inválido em ambos os sistemas');
  }
}

export default new HybridAuthService();
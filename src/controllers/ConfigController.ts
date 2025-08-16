import { Request, Response } from 'express';
import HybridAuthService from '../services/HybridAuthService';
import { ApiResponse } from '../models';
import logger from '../utils/logger';

export class ConfigController {
  /**
   * Obter configuração de autenticação
   */
  getAuthConfig = async (req: Request, res: Response): Promise<void> => {
    try {
      const config = HybridAuthService.getAuthConfig();

      const response: ApiResponse = {
        success: true,
        data: {
          auth: config,
          frontend: {
            showLoginForm: config.enableLocalAuth,
            showCrmIntegration: config.enableCrmAuth,
            mode: config.mode,
            title: config.mode === 'standalone' 
              ? 'PSD Generator - Login' 
              : 'PSD Generator - Módulo CRM',
          },
        },
        message: 'Configuração obtida com sucesso',
        timestamp: new Date().toISOString(),
      };

      res.json(response);
    } catch (error) {
      logger.error('Failed to get auth config', {
        error: error instanceof Error ? error.message : 'Unknown error',
        service: 'config-controller',
      });

      const response: ApiResponse = {
        success: false,
        message: 'Erro ao obter configuração',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  };

  /**
   * Sincronizar usuários do CRM (apenas para admins)
   */
  syncCrmUsers = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        const response: ApiResponse = {
          success: false,
          message: 'Usuário não autenticado',
          timestamp: new Date().toISOString(),
        };
        res.status(401).json(response);
        return;
      }

      if (req.user.role !== 'ADMIN') {
        const response: ApiResponse = {
          success: false,
          message: 'Apenas administradores podem sincronizar usuários',
          timestamp: new Date().toISOString(),
        };
        res.status(403).json(response);
        return;
      }

      const result = await HybridAuthService.syncAllCrmUsers();

      const response: ApiResponse = {
        success: true,
        data: result,
        message: `Sincronização concluída: ${result.synced} usuários sincronizados, ${result.errors} erros`,
        timestamp: new Date().toISOString(),
      };

      res.json(response);
    } catch (error) {
      logger.error('Failed to sync CRM users', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: req.user?.userId,
        service: 'config-controller',
      });

      const response: ApiResponse = {
        success: false,
        message: error instanceof Error ? error.message : 'Erro ao sincronizar usuários',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  };

  /**
   * Health check do sistema
   */
  healthCheck = async (req: Request, res: Response): Promise<void> => {
    try {
      const config = HybridAuthService.getAuthConfig();
      
      const response: ApiResponse = {
        success: true,
        data: {
          status: 'healthy',
          timestamp: new Date().toISOString(),
          version: process.env.npm_package_version || '2.0.0',
          services: {
            database: true, // Podemos adicionar check real depois
            auth: {
              mode: config.mode,
              localAuth: config.enableLocalAuth,
              crmAuth: config.enableCrmAuth,
            },
          },
        },
        message: 'Sistema funcionando corretamente',
        timestamp: new Date().toISOString(),
      };

      res.json(response);
    } catch (error) {
      logger.error('Health check failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        service: 'config-controller',
      });

      const response: ApiResponse = {
        success: false,
        message: 'Sistema com problemas',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  };
}

export default new ConfigController();
import { Request, Response } from 'express';
import AuthService, { LoginCredentials, RegisterData } from '../services/AuthService';
import { ApiResponse } from '../models';
import logger from '../utils/logger';

export class AuthController {
  /**
   * Registrar novo usuário
   */
  register = async (req: Request, res: Response): Promise<void> => {
    try {
      const { email, username, password, firstName, lastName, company }: RegisterData = req.body;

      // Validações básicas
      if (!email || !username || !password) {
        const response: ApiResponse = {
          success: false,
          message: 'Email, username e password são obrigatórios',
          timestamp: new Date().toISOString(),
        };
        res.status(400).json(response);
        return;
      }

      if (password.length < 6) {
        const response: ApiResponse = {
          success: false,
          message: 'Password deve ter pelo menos 6 caracteres',
          timestamp: new Date().toISOString(),
        };
        res.status(400).json(response);
        return;
      }

      // Validar email
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        const response: ApiResponse = {
          success: false,
          message: 'Email inválido',
          timestamp: new Date().toISOString(),
        };
        res.status(400).json(response);
        return;
      }

      const authToken = await AuthService.register({
        email,
        username,
        password,
        firstName,
        lastName,
        company,
      });

      const response: ApiResponse = {
        success: true,
        data: authToken,
        message: 'Usuário registrado com sucesso',
        timestamp: new Date().toISOString(),
      };

      res.status(201).json(response);
    } catch (error) {
      logger.error('Registration failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        email: req.body.email,
        service: 'auth-controller',
      });

      const response: ApiResponse = {
        success: false,
        message: error instanceof Error ? error.message : 'Erro interno do servidor',
        timestamp: new Date().toISOString(),
      };

      res.status(400).json(response);
    }
  };

  /**
   * Login do usuário
   */
  login = async (req: Request, res: Response): Promise<void> => {
    try {
      const { email, password }: LoginCredentials = req.body;


      if (!email || !password) {
        const response: ApiResponse = {
          success: false,
          message: 'Email e password são obrigatórios',
          timestamp: new Date().toISOString(),
        };
        res.status(400).json(response);
        return;
      }

      // Verificar se o tenant database está disponível
      if (!req.tenantDb) {
        const response: ApiResponse = {
          success: false,
          message: 'Erro de configuração do tenant',
          timestamp: new Date().toISOString(),
        };
        res.status(500).json(response);
        return;
      }

      const ipAddress = req.ip;
      const userAgent = req.get('User-Agent');

      const authToken = await AuthService.loginWithTenant(
        { email, password },
        req.tenantDb,
        ipAddress,
        userAgent
      );

      const response: ApiResponse = {
        success: true,
        data: authToken,
        message: 'Login realizado com sucesso',
        timestamp: new Date().toISOString(),
      };

      res.json(response);
    } catch (error) {
      logger.error('Login failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        email: req.body.email,
        service: 'auth-controller',
      });

      const response: ApiResponse = {
        success: false,
        message: error instanceof Error ? error.message : 'Erro interno do servidor',
        timestamp: new Date().toISOString(),
      };

      res.status(401).json(response);
    }
  };

  /**
   * Logout do usuário
   */
  logout = async (req: Request, res: Response): Promise<void> => {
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

      const ipAddress = req.ip;
      const userAgent = req.get('User-Agent');

      await AuthService.logout(req.user.userId, ipAddress, userAgent);

      const response: ApiResponse = {
        success: true,
        message: 'Logout realizado com sucesso',
        timestamp: new Date().toISOString(),
      };

      res.json(response);
    } catch (error) {
      logger.error('Logout failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: req.user?.userId,
        service: 'auth-controller',
      });

      const response: ApiResponse = {
        success: false,
        message: 'Erro interno do servidor',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  };

  /**
   * Obter perfil do usuário atual
   */
  getProfile = async (req: Request, res: Response): Promise<void> => {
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

      const user = await AuthService.getUserById(req.user.userId);

      if (!user) {
        const response: ApiResponse = {
          success: false,
          message: 'Usuário não encontrado',
          timestamp: new Date().toISOString(),
        };
        res.status(404).json(response);
        return;
      }

      const response: ApiResponse = {
        success: true,
        data: user,
        message: 'Perfil obtido com sucesso',
        timestamp: new Date().toISOString(),
      };

      res.json(response);
    } catch (error) {
      logger.error('Get profile failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: req.user?.userId,
        service: 'auth-controller',
      });

      const response: ApiResponse = {
        success: false,
        message: 'Erro interno do servidor',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  };

  /**
   * Verificar se token é válido
   */
  verifyToken = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        const response: ApiResponse = {
          success: false,
          message: 'Token inválido',
          timestamp: new Date().toISOString(),
        };
        res.status(401).json(response);
        return;
      }

      const response: ApiResponse = {
        success: true,
        data: {
          valid: true,
          user: req.user,
        },
        message: 'Token válido',
        timestamp: new Date().toISOString(),
      };

      res.json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        message: 'Token inválido',
        timestamp: new Date().toISOString(),
      };

      res.status(401).json(response);
    }
  };
}

export default new AuthController();
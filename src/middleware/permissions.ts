import { Request, Response, NextFunction } from 'express';
import { ApiResponse } from '../models';
import logger from '../utils/logger';

// Definir permissões para cada role
export const PERMISSIONS = {
  ADMIN: [
    'view_all_reports',
    'view_financial_data',
    'manage_cost_rules',
    'view_profit_margins',
    'export_full_reports',
    'manage_users'
  ],
  MANAGER: [
    'view_basic_reports',
    'view_own_data',
    'export_basic_reports'
  ],
  USER: [
    'view_basic_reports',
    'view_own_data'
  ],
  GUEST: [
    'view_own_data'
  ]
};

/**
 * Middleware para verificar se o usuário tem permissão específica
 */
export const requirePermission = (permission: string) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user;

      if (!user) {
        const response: ApiResponse = {
          success: false,
          message: 'Usuário não autenticado',
          timestamp: new Date().toISOString(),
        };
        return res.status(401).json(response);
      }

      const userRole = user.role as keyof typeof PERMISSIONS;
      const rolePermissions = PERMISSIONS[userRole] || [];

      if (!rolePermissions.includes(permission)) {
        logger.warn('Access denied - insufficient permissions', {
          userId: user.userId,
          role: userRole,
          requiredPermission: permission,
          service: 'permissions',
        });

        const response: ApiResponse = {
          success: false,
          message: 'Acesso negado. Permissões insuficientes.',
          timestamp: new Date().toISOString(),
        };
        return res.status(403).json(response);
      }

      logger.debug('Permission granted', {
        userId: user.userId,
        role: userRole,
        permission,
        service: 'permissions',
      });

      next();
    } catch (error) {
      logger.error('Error checking permissions:', error);
      
      const response: ApiResponse = {
        success: false,
        message: 'Erro interno do servidor',
        timestamp: new Date().toISOString(),
      };
      return res.status(500).json(response);
    }
  };
};

/**
 * Middleware para verificar se o usuário é ADMIN
 */
export const requireAdmin = requirePermission('manage_cost_rules');

/**
 * Middleware para verificar se o usuário pode visualizar dados financeiros
 */
export const requireFinancialAccess = requirePermission('view_financial_data');

/**
 * Função para verificar se o usuário tem uma permissão específica
 */
export const hasPermission = (userRole: string, permission: string): boolean => {
  const rolePermissions = PERMISSIONS[userRole as keyof typeof PERMISSIONS] || [];
  return rolePermissions.includes(permission);
};

/**
 * Função para verificar se o usuário pode visualizar dados financeiros
 */
export const canViewFinancialData = (userRole: string): boolean => {
  return hasPermission(userRole, 'view_financial_data');
};

/**
 * Função para filtrar dados do relatório baseado no perfil do usuário
 */
export const filterReportData = (data: any[], userRole: string) => {
  const canViewFinancial = canViewFinancialData(userRole);

  return data.map(item => {
    if (!canViewFinancial) {
      // Remover dados financeiros para usuários sem permissão
      const { realCost, customerCost, profit, profitMargin, costRuleId, ...basicData } = item;
      return basicData;
    }
    
    return item;
  });
};

/**
 * Função para filtrar métricas baseado no perfil do usuário
 */
export const filterMetrics = (metrics: any, userRole: string) => {
  const canViewFinancial = canViewFinancialData(userRole);

  if (!canViewFinancial) {
    // Remover métricas financeiras
    const {
      totalRealCost,
      totalCustomerCost,
      totalProfit,
      profitMargin,
      avgProfitMargin,
      ...basicMetrics
    } = metrics;

    return basicMetrics;
  }

  return metrics;
};
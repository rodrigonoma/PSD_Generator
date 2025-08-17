import { Request, Response } from 'express';
import { ApiResponse } from '../models';
import logger from '../utils/logger';

export class CostController {
  /**
   * Get all cost rules
   */
  getCostRules = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;

      if (!userId) {
        const response: ApiResponse = {
          success: false,
          message: 'Usuário não autenticado',
          timestamp: new Date().toISOString(),
        };
        res.status(401).json(response);
        return;
      }

      const { active } = req.query;
      const isActiveOnly = active === 'true';
      const prisma = req.tenantDb;

      const costRules = await prisma.operationCost.findMany({
        where: isActiveOnly ? { isActive: true } : {},
        orderBy: { createdAt: 'desc' },
      });

      const response: ApiResponse = {
        success: true,
        data: costRules,
        message: 'Regras de custo carregadas com sucesso',
        timestamp: new Date().toISOString(),
      };

      res.json(response);

      logger.debug('Cost rules retrieved', {
        userId,
        count: costRules.length,
        activeOnly: isActiveOnly,
        service: 'cost-management',
      });
    } catch (error) {
      logger.error('Error getting cost rules:', error);
      
      const response: ApiResponse = {
        success: false,
        message: 'Erro ao carregar regras de custo',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  };

  /**
   * Get cost rule by ID
   */
  getCostRule = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;

      if (!userId) {
        const response: ApiResponse = {
          success: false,
          message: 'Usuário não autenticado',
          timestamp: new Date().toISOString(),
        };
        res.status(401).json(response);
        return;
      }

      const prisma = req.tenantDb;
      const costRule = await prisma.operationCost.findUnique({
        where: { id },
      });

      if (!costRule) {
        const response: ApiResponse = {
          success: false,
          message: 'Regra de custo não encontrada',
          timestamp: new Date().toISOString(),
        };
        res.status(404).json(response);
        return;
      }

      const response: ApiResponse = {
        success: true,
        data: costRule,
        message: 'Regra de custo carregada com sucesso',
        timestamp: new Date().toISOString(),
      };

      res.json(response);

      logger.debug('Cost rule retrieved', {
        userId,
        costRuleId: id,
        service: 'cost-management',
      });
    } catch (error) {
      logger.error('Error getting cost rule:', error);
      
      const response: ApiResponse = {
        success: false,
        message: 'Erro ao carregar regra de custo',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  };

  /**
   * Create new cost rule
   */
  createCostRule = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;

      if (!userId) {
        const response: ApiResponse = {
          success: false,
          message: 'Usuário não autenticado',
          timestamp: new Date().toISOString(),
        };
        res.status(401).json(response);
        return;
      }

      const costRuleData = req.body;
      const prisma = req.tenantDb;
      
      const newCostRule = await prisma.operationCost.create({
        data: costRuleData,
      });

      const response: ApiResponse = {
        success: true,
        data: newCostRule,
        message: 'Regra de custo criada com sucesso',
        timestamp: new Date().toISOString(),
      };

      res.status(201).json(response);

      logger.info('Cost rule created', {
        userId,
        costRuleId: newCostRule.id,
        operationType: newCostRule.operationType,
        service: 'cost-management',
      });
    } catch (error) {
      logger.error('Error creating cost rule:', error);
      
      const response: ApiResponse = {
        success: false,
        message: 'Erro ao criar regra de custo',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  };

  /**
   * Update cost rule
   */
  updateCostRule = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;

      if (!userId) {
        const response: ApiResponse = {
          success: false,
          message: 'Usuário não autenticado',
          timestamp: new Date().toISOString(),
        };
        res.status(401).json(response);
        return;
      }

      const costRuleData = req.body;
      const prisma = req.tenantDb;
      
      const updatedCostRule = await prisma.operationCost.update({
        where: { id },
        data: costRuleData,
      });

      if (!updatedCostRule) {
        const response: ApiResponse = {
          success: false,
          message: 'Regra de custo não encontrada',
          timestamp: new Date().toISOString(),
        };
        res.status(404).json(response);
        return;
      }

      const response: ApiResponse = {
        success: true,
        data: updatedCostRule,
        message: 'Regra de custo atualizada com sucesso',
        timestamp: new Date().toISOString(),
      };

      res.json(response);

      logger.info('Cost rule updated', {
        userId,
        costRuleId: id,
        operationType: updatedCostRule.operationType,
        service: 'cost-management',
      });
    } catch (error) {
      logger.error('Error updating cost rule:', error);
      
      const response: ApiResponse = {
        success: false,
        message: 'Erro ao atualizar regra de custo',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  };

  /**
   * Delete cost rule
   */
  deleteCostRule = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;

      if (!userId) {
        const response: ApiResponse = {
          success: false,
          message: 'Usuário não autenticado',
          timestamp: new Date().toISOString(),
        };
        res.status(401).json(response);
        return;
      }

      const prisma = req.tenantDb;
      
      const deleted = await prisma.operationCost.delete({
        where: { id },
      });

      if (!deleted) {
        const response: ApiResponse = {
          success: false,
          message: 'Regra de custo não encontrada',
          timestamp: new Date().toISOString(),
        };
        res.status(404).json(response);
        return;
      }

      const response: ApiResponse = {
        success: true,
        message: 'Regra de custo removida com sucesso',
        timestamp: new Date().toISOString(),
      };

      res.json(response);

      logger.info('Cost rule deleted', {
        userId,
        costRuleId: id,
        service: 'cost-management',
      });
    } catch (error) {
      logger.error('Error deleting cost rule:', error);
      
      const response: ApiResponse = {
        success: false,
        message: 'Erro ao remover regra de custo',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  };

  /**
   * Calculate cost preview for given parameters
   */
  calculateCostPreview = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;

      if (!userId) {
        const response: ApiResponse = {
          success: false,
          message: 'Usuário não autenticado',
          timestamp: new Date().toISOString(),
        };
        res.status(401).json(response);
        return;
      }

      const calculationRequest = req.body;
      const prisma = req.tenantDb;
      
      // Get active cost rule for the operation
      const costRule = await prisma.operationCost.findFirst({
        where: {
          operationType: calculationRequest.operation,
          isActive: true,
        },
        orderBy: { createdAt: 'desc' },
      });

      if (!costRule) {
        const response: ApiResponse = {
          success: false,
          message: 'Regra de custo não encontrada para esta operação',
          timestamp: new Date().toISOString(),
        };
        res.status(404).json(response);
        return;
      }

      // Calculate costs based on rule type
      const quantity = calculationRequest.quantity || 1;
      let realCost, customerCost;

      if (costRule.costType === 'PER_IMAGE') {
        realCost = Number(costRule.realCost) * quantity;
        customerCost = Number(costRule.customerCost) * quantity;
      } else {
        realCost = Number(costRule.realCost);
        customerCost = Number(costRule.customerCost);
      }

      // Apply min/max limits
      if (costRule.minCost && customerCost < Number(costRule.minCost)) {
        customerCost = Number(costRule.minCost);
      }
      if (costRule.maxCost && customerCost > Number(costRule.maxCost)) {
        customerCost = Number(costRule.maxCost);
      }

      const profit = customerCost - realCost;
      const profitMargin = customerCost > 0 ? (profit / customerCost) * 100 : 0;

      const costResult = {
        realCost,
        customerCost,
        profit,
        profitMargin,
        costRuleId: costRule.id,
        breakdown: {
          operation: calculationRequest.operation,
          quantity,
          costType: costRule.costType,
          unitRealCost: Number(costRule.realCost),
          unitCustomerCost: Number(costRule.customerCost),
        },
      };

      const response: ApiResponse = {
        success: true,
        data: costResult,
        message: 'Cálculo de custo realizado com sucesso',
        timestamp: new Date().toISOString(),
      };

      res.json(response);

      logger.debug('Cost calculation preview', {
        userId,
        operation: calculationRequest.operation,
        quantity: calculationRequest.quantity,
        totalCost: costResult.customerCost,
        service: 'cost-management',
      });
    } catch (error) {
      logger.error('Error calculating cost preview:', error);
      
      const response: ApiResponse = {
        success: false,
        message: 'Erro ao calcular custo',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  };
}

export default new CostController();
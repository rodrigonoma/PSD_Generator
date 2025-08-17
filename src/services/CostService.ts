import database from '../database';
import logger from '../utils/logger';

export interface CostCalculationRequest {
  operation: string;
  quantity?: number;
  processingTime?: number;
  fileSize?: number;
}

export interface CostCalculationResult {
  realCost: number;
  customerCost: number;
  profit: number;
  profitMargin: number;
  costRuleId: string;
  breakdown: {
    baseCost: number;
    volumeDiscount?: number;
    finalCost: number;
  };
}

export interface CreateCostRuleRequest {
  operationType: string;
  costType: 'PER_OPERATION' | 'PER_IMAGE' | 'PER_MB' | 'PER_MINUTE' | 'PER_SECOND';
  realCost: number;
  customerCost: number;
  currency?: string;
  minCost?: number;
  maxCost?: number;
  volumeDiscountThreshold?: number;
  volumeDiscountPercentage?: number;
  validFrom?: Date;
  validUntil?: Date;
  description?: string;
}

export class CostService {
  private prisma = database.getClient();

  /**
   * Calculate costs for an operation based on active cost rules
   */
  async calculateCost(request: CostCalculationRequest): Promise<CostCalculationResult> {
    try {
      // Get active cost rule for this operation
      const costRule = await this.getActiveCostRule(request.operation);
      
      if (!costRule) {
        // Fallback to hardcoded costs if no rule exists
        return this.getFallbackCosts(request.operation, request.quantity || 1);
      }

      // Calculate base costs
      let realCost = 0;
      let customerCost = 0;
      const quantity = request.quantity || 1;

      switch (costRule.costType) {
        case 'PER_OPERATION':
          realCost = Number(costRule.realCost);
          customerCost = Number(costRule.customerCost);
          break;

        case 'PER_IMAGE':
          realCost = Number(costRule.realCost) * quantity;
          customerCost = Number(costRule.customerCost) * quantity;
          break;

        case 'PER_MB':
          const sizeInMB = (request.fileSize || 0) / (1024 * 1024);
          realCost = Number(costRule.realCost) * sizeInMB;
          customerCost = Number(costRule.customerCost) * sizeInMB;
          break;

        case 'PER_MINUTE':
          const timeInMinutes = (request.processingTime || 0) / (1000 * 60);
          realCost = Number(costRule.realCost) * timeInMinutes;
          customerCost = Number(costRule.customerCost) * timeInMinutes;
          break;

        case 'PER_SECOND':
          const timeInSeconds = (request.processingTime || 0) / 1000;
          realCost = Number(costRule.realCost) * timeInSeconds;
          customerCost = Number(costRule.customerCost) * timeInSeconds;
          break;
      }

      // Apply volume discount if applicable
      let volumeDiscount = 0;
      if (costRule.volumeDiscountThreshold && 
          costRule.volumeDiscountPercentage && 
          quantity >= costRule.volumeDiscountThreshold) {
        
        volumeDiscount = customerCost * (Number(costRule.volumeDiscountPercentage) / 100);
        customerCost -= volumeDiscount;
      }

      // Apply min/max limits
      if (costRule.minCost && customerCost < Number(costRule.minCost)) {
        customerCost = Number(costRule.minCost);
      }
      if (costRule.maxCost && customerCost > Number(costRule.maxCost)) {
        customerCost = Number(costRule.maxCost);
      }

      // Calculate profit and margin
      const profit = customerCost - realCost;
      const profitMargin = customerCost > 0 ? (profit / customerCost) * 100 : 0;

      return {
        realCost: Number(realCost.toFixed(4)),
        customerCost: Number(customerCost.toFixed(4)),
        profit: Number(profit.toFixed(4)),
        profitMargin: Number(profitMargin.toFixed(2)),
        costRuleId: costRule.id,
        breakdown: {
          baseCost: Number((customerCost + volumeDiscount).toFixed(4)),
          volumeDiscount: volumeDiscount > 0 ? Number(volumeDiscount.toFixed(4)) : undefined,
          finalCost: Number(customerCost.toFixed(4))
        }
      };
    } catch (error) {
      logger.error('Error calculating cost:', error);
      // Return fallback costs in case of error
      return this.getFallbackCosts(request.operation, request.quantity || 1);
    }
  }

  /**
   * Get active cost rule for an operation
   */
  private async getActiveCostRule(operationType: string) {
    const now = new Date();
    
    return await this.prisma.operationCost.findFirst({
      where: {
        operationType,
        isActive: true,
        validFrom: { lte: now },
        OR: [
          { validUntil: null },
          { validUntil: { gte: now } }
        ]
      },
      orderBy: { validFrom: 'desc' }
    });
  }

  /**
   * Fallback to hardcoded costs (legacy behavior)
   */
  private getFallbackCosts(operation: string, quantity: number): CostCalculationResult {
    const fallbackRates = {
      'extractPSDData': { real: 0.03, customer: 0.05 },
      'generateSingleImage': { real: 0.07, customer: 0.10 },
      'generateImagesBatch': { real: 0.05, customer: 0.08 }
    };

    const rates = fallbackRates[operation as keyof typeof fallbackRates] || { real: 0.01, customer: 0.02 };
    const realCost = rates.real * quantity;
    const customerCost = rates.customer * quantity;
    const profit = customerCost - realCost;
    const profitMargin = (profit / customerCost) * 100;

    return {
      realCost,
      customerCost,
      profit,
      profitMargin,
      costRuleId: 'fallback',
      breakdown: {
        baseCost: customerCost,
        finalCost: customerCost
      }
    };
  }

  /**
   * Create a new cost rule
   */
  async createCostRule(data: CreateCostRuleRequest) {
    try {
      // Deactivate existing rules for the same operation if creating a new active one
      if (data.validFrom && data.validFrom <= new Date()) {
        await this.prisma.operationCost.updateMany({
          where: {
            operationType: data.operationType,
            isActive: true
          },
          data: {
            isActive: false,
            validUntil: data.validFrom
          }
        });
      }

      const costRule = await this.prisma.operationCost.create({
        data: {
          operationType: data.operationType,
          costType: data.costType,
          realCost: data.realCost,
          customerCost: data.customerCost,
          currency: data.currency || 'BRL',
          minCost: data.minCost,
          maxCost: data.maxCost,
          volumeDiscountThreshold: data.volumeDiscountThreshold,
          volumeDiscountPercentage: data.volumeDiscountPercentage,
          validFrom: data.validFrom || new Date(),
          validUntil: data.validUntil,
          description: data.description
        }
      });

      logger.info('Cost rule created', {
        costRuleId: costRule.id,
        operationType: data.operationType,
        service: 'cost-service'
      });

      return costRule;
    } catch (error) {
      logger.error('Failed to create cost rule:', error);
      throw error;
    }
  }

  /**
   * Get all cost rules
   */
  async getCostRules(activeOnly: boolean = false) {
    const where = activeOnly ? { isActive: true } : {};
    
    return await this.prisma.operationCost.findMany({
      where,
      orderBy: [
        { operationType: 'asc' },
        { validFrom: 'desc' }
      ]
    });
  }

  /**
   * Update a cost rule
   */
  async updateCostRule(id: string, data: Partial<CreateCostRuleRequest>) {
    try {
      const costRule = await this.prisma.operationCost.update({
        where: { id },
        data: {
          ...data,
          updatedAt: new Date()
        }
      });

      logger.info('Cost rule updated', {
        costRuleId: id,
        service: 'cost-service'
      });

      return costRule;
    } catch (error) {
      logger.error('Failed to update cost rule:', error);
      throw error;
    }
  }

  /**
   * Delete a cost rule
   */
  async deleteCostRule(id: string) {
    try {
      await this.prisma.operationCost.delete({
        where: { id }
      });

      logger.info('Cost rule deleted', {
        costRuleId: id,
        service: 'cost-service'
      });
    } catch (error) {
      logger.error('Failed to delete cost rule:', error);
      throw error;
    }
  }

  /**
   * Get profit analytics for a date range
   */
  async getProfitAnalytics(userId?: string, dateFrom?: Date, dateTo?: Date) {
    try {
      const whereClause: any = {};
      
      if (userId) {
        whereClause.userId = userId;
      }
      
      if (dateFrom || dateTo) {
        whereClause.timestamp = {};
        if (dateFrom) whereClause.timestamp.gte = dateFrom;
        if (dateTo) whereClause.timestamp.lte = dateTo;
      }

      const usageLogs = await this.prisma.usageLog.findMany({
        where: whereClause,
        select: {
          operation: true,
          realCost: true,
          customerCost: true,
          profit: true,
          profitMargin: true,
          success: true,
          timestamp: true
        }
      });

      // Calculate totals
      const totalRealCost = usageLogs.reduce((sum, log) => sum + (Number(log.realCost) || 0), 0);
      const totalCustomerCost = usageLogs.reduce((sum, log) => sum + (Number(log.customerCost) || 0), 0);
      const totalProfit = usageLogs.reduce((sum, log) => sum + (Number(log.profit) || 0), 0);
      const avgProfitMargin = usageLogs.length > 0 
        ? usageLogs.reduce((sum, log) => sum + (Number(log.profitMargin) || 0), 0) / usageLogs.length
        : 0;

      // Group by operation
      const byOperation = usageLogs.reduce((acc, log) => {
        if (!acc[log.operation]) {
          acc[log.operation] = {
            count: 0,
            totalRealCost: 0,
            totalCustomerCost: 0,
            totalProfit: 0,
            avgMargin: 0
          };
        }
        
        acc[log.operation].count++;
        acc[log.operation].totalRealCost += Number(log.realCost) || 0;
        acc[log.operation].totalCustomerCost += Number(log.customerCost) || 0;
        acc[log.operation].totalProfit += Number(log.profit) || 0;
        
        return acc;
      }, {} as Record<string, any>);

      // Calculate average margins
      Object.keys(byOperation).forEach(operation => {
        const data = byOperation[operation];
        data.avgMargin = data.totalCustomerCost > 0 
          ? ((data.totalProfit / data.totalCustomerCost) * 100)
          : 0;
      });

      return {
        summary: {
          totalOperations: usageLogs.length,
          totalRealCost: Number(totalRealCost.toFixed(4)),
          totalCustomerCost: Number(totalCustomerCost.toFixed(4)),
          totalProfit: Number(totalProfit.toFixed(4)),
          avgProfitMargin: Number(avgProfitMargin.toFixed(2)),
          profitMarginPercent: totalCustomerCost > 0 
            ? Number(((totalProfit / totalCustomerCost) * 100).toFixed(2))
            : 0
        },
        byOperation
      };
    } catch (error) {
      logger.error('Failed to get profit analytics:', error);
      throw error;
    }
  }
}

export default new CostService();
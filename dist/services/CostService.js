"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CostService = void 0;
const database_1 = __importDefault(require("../database"));
const logger_1 = __importDefault(require("../utils/logger"));
class CostService {
    constructor() {
        this.prisma = database_1.default.getClient();
    }
    async calculateCost(request) {
        try {
            const costRule = await this.getActiveCostRule(request.operation);
            if (!costRule) {
                return this.getFallbackCosts(request.operation, request.quantity || 1);
            }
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
            let volumeDiscount = 0;
            if (costRule.volumeDiscountThreshold &&
                costRule.volumeDiscountPercentage &&
                quantity >= costRule.volumeDiscountThreshold) {
                volumeDiscount = customerCost * (Number(costRule.volumeDiscountPercentage) / 100);
                customerCost -= volumeDiscount;
            }
            if (costRule.minCost && customerCost < Number(costRule.minCost)) {
                customerCost = Number(costRule.minCost);
            }
            if (costRule.maxCost && customerCost > Number(costRule.maxCost)) {
                customerCost = Number(costRule.maxCost);
            }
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
        }
        catch (error) {
            logger_1.default.error('Error calculating cost:', error);
            return this.getFallbackCosts(request.operation, request.quantity || 1);
        }
    }
    async getActiveCostRule(operationType) {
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
    getFallbackCosts(operation, quantity) {
        const fallbackRates = {
            'extractPSDData': { real: 0.03, customer: 0.05 },
            'generateSingleImage': { real: 0.07, customer: 0.10 },
            'generateImagesBatch': { real: 0.05, customer: 0.08 }
        };
        const rates = fallbackRates[operation] || { real: 0.01, customer: 0.02 };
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
    async createCostRule(data) {
        try {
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
            logger_1.default.info('Cost rule created', {
                costRuleId: costRule.id,
                operationType: data.operationType,
                service: 'cost-service'
            });
            return costRule;
        }
        catch (error) {
            logger_1.default.error('Failed to create cost rule:', error);
            throw error;
        }
    }
    async getCostRules(activeOnly = false) {
        const where = activeOnly ? { isActive: true } : {};
        return await this.prisma.operationCost.findMany({
            where,
            orderBy: [
                { operationType: 'asc' },
                { validFrom: 'desc' }
            ]
        });
    }
    async updateCostRule(id, data) {
        try {
            const costRule = await this.prisma.operationCost.update({
                where: { id },
                data: {
                    ...data,
                    updatedAt: new Date()
                }
            });
            logger_1.default.info('Cost rule updated', {
                costRuleId: id,
                service: 'cost-service'
            });
            return costRule;
        }
        catch (error) {
            logger_1.default.error('Failed to update cost rule:', error);
            throw error;
        }
    }
    async deleteCostRule(id) {
        try {
            await this.prisma.operationCost.delete({
                where: { id }
            });
            logger_1.default.info('Cost rule deleted', {
                costRuleId: id,
                service: 'cost-service'
            });
        }
        catch (error) {
            logger_1.default.error('Failed to delete cost rule:', error);
            throw error;
        }
    }
    async getProfitAnalytics(userId, dateFrom, dateTo) {
        try {
            const whereClause = {};
            if (userId) {
                whereClause.userId = userId;
            }
            if (dateFrom || dateTo) {
                whereClause.timestamp = {};
                if (dateFrom)
                    whereClause.timestamp.gte = dateFrom;
                if (dateTo)
                    whereClause.timestamp.lte = dateTo;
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
            const totalRealCost = usageLogs.reduce((sum, log) => sum + (Number(log.realCost) || 0), 0);
            const totalCustomerCost = usageLogs.reduce((sum, log) => sum + (Number(log.customerCost) || 0), 0);
            const totalProfit = usageLogs.reduce((sum, log) => sum + (Number(log.profit) || 0), 0);
            const avgProfitMargin = usageLogs.length > 0
                ? usageLogs.reduce((sum, log) => sum + (Number(log.profitMargin) || 0), 0) / usageLogs.length
                : 0;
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
            }, {});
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
        }
        catch (error) {
            logger_1.default.error('Failed to get profit analytics:', error);
            throw error;
        }
    }
}
exports.CostService = CostService;
exports.default = new CostService();
//# sourceMappingURL=CostService.js.map
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CostController = void 0;
const logger_1 = __importDefault(require("../utils/logger"));
class CostController {
    constructor() {
        this.getCostRules = async (req, res) => {
            try {
                const userId = req.user?.userId;
                if (!userId) {
                    const response = {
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
                const response = {
                    success: true,
                    data: costRules,
                    message: 'Regras de custo carregadas com sucesso',
                    timestamp: new Date().toISOString(),
                };
                res.json(response);
                logger_1.default.debug('Cost rules retrieved', {
                    userId,
                    count: costRules.length,
                    activeOnly: isActiveOnly,
                    service: 'cost-management',
                });
            }
            catch (error) {
                logger_1.default.error('Error getting cost rules:', error);
                const response = {
                    success: false,
                    message: 'Erro ao carregar regras de custo',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    timestamp: new Date().toISOString(),
                };
                res.status(500).json(response);
            }
        };
        this.getCostRule = async (req, res) => {
            try {
                const userId = req.user?.userId;
                const { id } = req.params;
                if (!userId) {
                    const response = {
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
                    const response = {
                        success: false,
                        message: 'Regra de custo não encontrada',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(404).json(response);
                    return;
                }
                const response = {
                    success: true,
                    data: costRule,
                    message: 'Regra de custo carregada com sucesso',
                    timestamp: new Date().toISOString(),
                };
                res.json(response);
                logger_1.default.debug('Cost rule retrieved', {
                    userId,
                    costRuleId: id,
                    service: 'cost-management',
                });
            }
            catch (error) {
                logger_1.default.error('Error getting cost rule:', error);
                const response = {
                    success: false,
                    message: 'Erro ao carregar regra de custo',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    timestamp: new Date().toISOString(),
                };
                res.status(500).json(response);
            }
        };
        this.createCostRule = async (req, res) => {
            try {
                const userId = req.user?.userId;
                if (!userId) {
                    const response = {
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
                const response = {
                    success: true,
                    data: newCostRule,
                    message: 'Regra de custo criada com sucesso',
                    timestamp: new Date().toISOString(),
                };
                res.status(201).json(response);
                logger_1.default.info('Cost rule created', {
                    userId,
                    costRuleId: newCostRule.id,
                    operationType: newCostRule.operationType,
                    service: 'cost-management',
                });
            }
            catch (error) {
                logger_1.default.error('Error creating cost rule:', error);
                const response = {
                    success: false,
                    message: 'Erro ao criar regra de custo',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    timestamp: new Date().toISOString(),
                };
                res.status(500).json(response);
            }
        };
        this.updateCostRule = async (req, res) => {
            try {
                const userId = req.user?.userId;
                const { id } = req.params;
                if (!userId) {
                    const response = {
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
                    const response = {
                        success: false,
                        message: 'Regra de custo não encontrada',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(404).json(response);
                    return;
                }
                const response = {
                    success: true,
                    data: updatedCostRule,
                    message: 'Regra de custo atualizada com sucesso',
                    timestamp: new Date().toISOString(),
                };
                res.json(response);
                logger_1.default.info('Cost rule updated', {
                    userId,
                    costRuleId: id,
                    operationType: updatedCostRule.operationType,
                    service: 'cost-management',
                });
            }
            catch (error) {
                logger_1.default.error('Error updating cost rule:', error);
                const response = {
                    success: false,
                    message: 'Erro ao atualizar regra de custo',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    timestamp: new Date().toISOString(),
                };
                res.status(500).json(response);
            }
        };
        this.deleteCostRule = async (req, res) => {
            try {
                const userId = req.user?.userId;
                const { id } = req.params;
                if (!userId) {
                    const response = {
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
                    const response = {
                        success: false,
                        message: 'Regra de custo não encontrada',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(404).json(response);
                    return;
                }
                const response = {
                    success: true,
                    message: 'Regra de custo removida com sucesso',
                    timestamp: new Date().toISOString(),
                };
                res.json(response);
                logger_1.default.info('Cost rule deleted', {
                    userId,
                    costRuleId: id,
                    service: 'cost-management',
                });
            }
            catch (error) {
                logger_1.default.error('Error deleting cost rule:', error);
                const response = {
                    success: false,
                    message: 'Erro ao remover regra de custo',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    timestamp: new Date().toISOString(),
                };
                res.status(500).json(response);
            }
        };
        this.calculateCostPreview = async (req, res) => {
            try {
                const userId = req.user?.userId;
                if (!userId) {
                    const response = {
                        success: false,
                        message: 'Usuário não autenticado',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(401).json(response);
                    return;
                }
                const calculationRequest = req.body;
                const prisma = req.tenantDb;
                const costRule = await prisma.operationCost.findFirst({
                    where: {
                        operationType: calculationRequest.operation,
                        isActive: true,
                    },
                    orderBy: { createdAt: 'desc' },
                });
                if (!costRule) {
                    const response = {
                        success: false,
                        message: 'Regra de custo não encontrada para esta operação',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(404).json(response);
                    return;
                }
                const quantity = calculationRequest.quantity || 1;
                let realCost, customerCost;
                if (costRule.costType === 'PER_IMAGE') {
                    realCost = Number(costRule.realCost) * quantity;
                    customerCost = Number(costRule.customerCost) * quantity;
                }
                else {
                    realCost = Number(costRule.realCost);
                    customerCost = Number(costRule.customerCost);
                }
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
                const response = {
                    success: true,
                    data: costResult,
                    message: 'Cálculo de custo realizado com sucesso',
                    timestamp: new Date().toISOString(),
                };
                res.json(response);
                logger_1.default.debug('Cost calculation preview', {
                    userId,
                    operation: calculationRequest.operation,
                    quantity: calculationRequest.quantity,
                    totalCost: costResult.customerCost,
                    service: 'cost-management',
                });
            }
            catch (error) {
                logger_1.default.error('Error calculating cost preview:', error);
                const response = {
                    success: false,
                    message: 'Erro ao calcular custo',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    timestamp: new Date().toISOString(),
                };
                res.status(500).json(response);
            }
        };
    }
}
exports.CostController = CostController;
exports.default = new CostController();
//# sourceMappingURL=CostController.js.map
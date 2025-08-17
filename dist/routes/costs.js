"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const CostController_1 = __importDefault(require("../controllers/CostController"));
const middleware_1 = require("../middleware");
const validators_1 = require("../validators");
const joi_1 = __importDefault(require("joi"));
const router = (0, express_1.Router)();
const costRuleSchema = joi_1.default.object({
    operationType: joi_1.default.string().required().messages({
        'any.required': 'Tipo de operação é obrigatório',
    }),
    costType: joi_1.default.string().valid('PER_OPERATION', 'PER_IMAGE', 'PER_MB', 'PER_MINUTE', 'PER_SECOND').required().messages({
        'any.required': 'Tipo de custo é obrigatório',
        'any.only': 'Tipo de custo deve ser um dos valores válidos',
    }),
    realCost: joi_1.default.number().positive().required().messages({
        'number.positive': 'Custo real deve ser um valor positivo',
        'any.required': 'Custo real é obrigatório',
    }),
    customerCost: joi_1.default.number().positive().required().messages({
        'number.positive': 'Custo do cliente deve ser um valor positivo',
        'any.required': 'Custo do cliente é obrigatório',
    }),
    currency: joi_1.default.string().length(3).default('BRL').messages({
        'string.length': 'Moeda deve ter 3 caracteres',
    }),
    minCost: joi_1.default.number().positive().optional(),
    maxCost: joi_1.default.number().positive().optional(),
    volumeDiscountThreshold: joi_1.default.number().integer().positive().optional(),
    volumeDiscountPercentage: joi_1.default.number().min(0).max(100).optional(),
    isActive: joi_1.default.boolean().default(true),
    validFrom: joi_1.default.date().default(new Date()),
    validUntil: joi_1.default.date().optional(),
    description: joi_1.default.string().max(500).optional(),
}).custom((value, helpers) => {
    if (value.minCost && value.maxCost && value.maxCost <= value.minCost) {
        return helpers.error('custom.maxCostLowerThanMin');
    }
    if (value.customerCost <= value.realCost) {
        return helpers.error('custom.customerCostLowerThanReal');
    }
    return value;
}).messages({
    'custom.maxCostLowerThanMin': 'Custo máximo deve ser maior que o custo mínimo',
    'custom.customerCostLowerThanReal': 'Custo do cliente deve ser maior que o custo real',
});
const costCalculationSchema = joi_1.default.object({
    operation: joi_1.default.string().required().messages({
        'any.required': 'Operação é obrigatória',
    }),
    quantity: joi_1.default.number().integer().positive().default(1),
    processingTime: joi_1.default.number().positive().optional(),
    fileSize: joi_1.default.number().positive().optional(),
});
const requireAdmin = (0, middleware_1.requireRole)(['ADMIN']);
router.get('/', middleware_1.authenticateToken, requireAdmin, CostController_1.default.getCostRules);
router.get('/:id', middleware_1.authenticateToken, requireAdmin, CostController_1.default.getCostRule);
router.post('/', middleware_1.authenticateToken, requireAdmin, (0, validators_1.validateBody)(costRuleSchema), CostController_1.default.createCostRule);
router.put('/:id', middleware_1.authenticateToken, requireAdmin, (0, validators_1.validateBody)(costRuleSchema), CostController_1.default.updateCostRule);
router.delete('/:id', middleware_1.authenticateToken, requireAdmin, CostController_1.default.deleteCostRule);
router.post('/calculate', middleware_1.authenticateToken, requireAdmin, (0, validators_1.validateBody)(costCalculationSchema), CostController_1.default.calculateCostPreview);
exports.default = router;
//# sourceMappingURL=costs.js.map
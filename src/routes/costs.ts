import { Router } from 'express';
import CostController from '../controllers/CostController';
import { authenticateToken, requireRole } from '../middleware';
import { validateBody } from '../validators';
import Joi from 'joi';

const router = Router();

// Schema de validação para regras de custo
const costRuleSchema = Joi.object({
  operationType: Joi.string().required().messages({
    'any.required': 'Tipo de operação é obrigatório',
  }),
  costType: Joi.string().valid('PER_OPERATION', 'PER_IMAGE', 'PER_MB', 'PER_MINUTE', 'PER_SECOND').required().messages({
    'any.required': 'Tipo de custo é obrigatório',
    'any.only': 'Tipo de custo deve ser um dos valores válidos',
  }),
  realCost: Joi.number().positive().required().messages({
    'number.positive': 'Custo real deve ser um valor positivo',
    'any.required': 'Custo real é obrigatório',
  }),
  customerCost: Joi.number().positive().required().messages({
    'number.positive': 'Custo do cliente deve ser um valor positivo',
    'any.required': 'Custo do cliente é obrigatório',
  }),
  currency: Joi.string().length(3).default('BRL').messages({
    'string.length': 'Moeda deve ter 3 caracteres',
  }),
  minCost: Joi.number().positive().optional(),
  maxCost: Joi.number().positive().optional(),
  volumeDiscountThreshold: Joi.number().integer().positive().optional(),
  volumeDiscountPercentage: Joi.number().min(0).max(100).optional(),
  isActive: Joi.boolean().default(true),
  validFrom: Joi.date().default(new Date()),
  validUntil: Joi.date().optional(),
  description: Joi.string().max(500).optional(),
}).custom((value, helpers) => {
  // Validação personalizada: maxCost deve ser maior que minCost
  if (value.minCost && value.maxCost && value.maxCost <= value.minCost) {
    return helpers.error('custom.maxCostLowerThanMin');
  }
  
  // Validação: customerCost deve ser maior que realCost
  if (value.customerCost <= value.realCost) {
    return helpers.error('custom.customerCostLowerThanReal');
  }
  
  return value;
}).messages({
  'custom.maxCostLowerThanMin': 'Custo máximo deve ser maior que o custo mínimo',
  'custom.customerCostLowerThanReal': 'Custo do cliente deve ser maior que o custo real',
});

// Schema para cálculo de custo
const costCalculationSchema = Joi.object({
  operation: Joi.string().required().messages({
    'any.required': 'Operação é obrigatória',
  }),
  quantity: Joi.number().integer().positive().default(1),
  processingTime: Joi.number().positive().optional(),
  fileSize: Joi.number().positive().optional(),
});

// Middleware para garantir que apenas ADMINs acessem as rotas de custos
const requireAdmin = requireRole(['ADMIN']);

/**
 * @route GET /api/v2/costs
 * @description Get all cost rules (ADMIN only)
 * @access Private (ADMIN)
 */
router.get('/', 
  authenticateToken, 
  requireAdmin, 
  CostController.getCostRules
);

/**
 * @route GET /api/v2/costs/:id
 * @description Get cost rule by ID (ADMIN only)
 * @access Private (ADMIN)
 */
router.get('/:id', 
  authenticateToken, 
  requireAdmin, 
  CostController.getCostRule
);

/**
 * @route POST /api/v2/costs
 * @description Create new cost rule (ADMIN only)
 * @access Private (ADMIN)
 */
router.post('/', 
  authenticateToken, 
  requireAdmin, 
  validateBody(costRuleSchema),
  CostController.createCostRule
);

/**
 * @route PUT /api/v2/costs/:id
 * @description Update cost rule (ADMIN only)
 * @access Private (ADMIN)
 */
router.put('/:id', 
  authenticateToken, 
  requireAdmin, 
  validateBody(costRuleSchema),
  CostController.updateCostRule
);

/**
 * @route DELETE /api/v2/costs/:id
 * @description Delete cost rule (ADMIN only)
 * @access Private (ADMIN)
 */
router.delete('/:id', 
  authenticateToken, 
  requireAdmin, 
  CostController.deleteCostRule
);

/**
 * @route POST /api/v2/costs/calculate
 * @description Calculate cost preview (ADMIN only)
 * @access Private (ADMIN)
 */
router.post('/calculate', 
  authenticateToken, 
  requireAdmin, 
  validateBody(costCalculationSchema),
  CostController.calculateCostPreview
);

export default router;
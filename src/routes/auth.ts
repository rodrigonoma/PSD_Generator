import { Router } from 'express';
import AuthController from '../controllers/AuthController';
import ConfigController from '../controllers/ConfigController';
import { authenticateToken, requireRole } from '../middleware';
import { validateBody } from '../validators';
import Joi from 'joi';

const router = Router();

// Schemas de validação
const loginSchema = Joi.object({
  email: Joi.string().email().required().messages({
    'string.email': 'Email deve ter um formato válido',
    'any.required': 'Email é obrigatório',
  }),
  password: Joi.string().min(6).required().messages({
    'string.min': 'Password deve ter pelo menos 6 caracteres',
    'any.required': 'Password é obrigatório',
  }),
});

const registerSchema = Joi.object({
  email: Joi.string().email().required().messages({
    'string.email': 'Email deve ter um formato válido',
    'any.required': 'Email é obrigatório',
  }),
  username: Joi.string().alphanum().min(3).max(30).required().messages({
    'string.alphanum': 'Username deve conter apenas letras e números',
    'string.min': 'Username deve ter pelo menos 3 caracteres',
    'string.max': 'Username deve ter no máximo 30 caracteres',
    'any.required': 'Username é obrigatório',
  }),
  password: Joi.string().min(6).required().messages({
    'string.min': 'Password deve ter pelo menos 6 caracteres',
    'any.required': 'Password é obrigatório',
  }),
  firstName: Joi.string().max(50).optional(),
  lastName: Joi.string().max(50).optional(),
  company: Joi.string().max(100).optional(),
  empresa: Joi.string().alphanum().min(2).max(20).required().messages({
    'string.alphanum': 'Empresa deve conter apenas letras e números',
    'string.min': 'Empresa deve ter pelo menos 2 caracteres',
    'string.max': 'Empresa deve ter no máximo 20 caracteres',
    'any.required': 'Empresa é obrigatória',
  }),
});

// ===== ROTAS PÚBLICAS =====

/**
 * @route POST /api/auth/login
 * @desc Login do usuário
 * @access Public
 */
router.post('/login', validateBody(loginSchema), AuthController.login);

/**
 * @route POST /api/auth/register
 * @desc Registrar novo usuário
 * @access Public
 */
router.post('/register', validateBody(registerSchema), AuthController.register);

/**
 * @route GET /api/auth/config
 * @desc Obter configuração de autenticação
 * @access Public
 */
router.get('/config', ConfigController.getAuthConfig);

// ===== ROTAS PROTEGIDAS =====

/**
 * @route POST /api/auth/logout
 * @desc Logout do usuário
 * @access Private
 */
router.post('/logout', authenticateToken, AuthController.logout);

/**
 * @route GET /api/auth/profile
 * @desc Obter perfil do usuário atual
 * @access Private
 */
router.get('/profile', authenticateToken, AuthController.getProfile);

/**
 * @route GET /api/auth/verify
 * @desc Verificar se token é válido
 * @access Private
 */
router.get('/verify', authenticateToken, AuthController.verifyToken);

// ===== ROTAS ADMINISTRATIVAS =====

/**
 * @route POST /api/auth/sync-crm-users
 * @desc Sincronizar usuários do CRM
 * @access Admin only
 */
router.post('/sync-crm-users', 
  authenticateToken, 
  requireRole(['ADMIN']), 
  ConfigController.syncCrmUsers
);

export default router;
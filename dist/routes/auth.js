"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const AuthController_1 = __importDefault(require("../controllers/AuthController"));
const ConfigController_1 = __importDefault(require("../controllers/ConfigController"));
const middleware_1 = require("../middleware");
const validators_1 = require("../validators");
const joi_1 = __importDefault(require("joi"));
const router = (0, express_1.Router)();
const loginSchema = joi_1.default.object({
    email: joi_1.default.string().email().required().messages({
        'string.email': 'Email deve ter um formato válido',
        'any.required': 'Email é obrigatório',
    }),
    password: joi_1.default.string().min(6).required().messages({
        'string.min': 'Password deve ter pelo menos 6 caracteres',
        'any.required': 'Password é obrigatório',
    }),
});
const registerSchema = joi_1.default.object({
    email: joi_1.default.string().email().required().messages({
        'string.email': 'Email deve ter um formato válido',
        'any.required': 'Email é obrigatório',
    }),
    username: joi_1.default.string().alphanum().min(3).max(30).required().messages({
        'string.alphanum': 'Username deve conter apenas letras e números',
        'string.min': 'Username deve ter pelo menos 3 caracteres',
        'string.max': 'Username deve ter no máximo 30 caracteres',
        'any.required': 'Username é obrigatório',
    }),
    password: joi_1.default.string().min(6).required().messages({
        'string.min': 'Password deve ter pelo menos 6 caracteres',
        'any.required': 'Password é obrigatório',
    }),
    firstName: joi_1.default.string().max(50).optional(),
    lastName: joi_1.default.string().max(50).optional(),
    company: joi_1.default.string().max(100).optional(),
    empresa: joi_1.default.string().alphanum().min(2).max(20).required().messages({
        'string.alphanum': 'Empresa deve conter apenas letras e números',
        'string.min': 'Empresa deve ter pelo menos 2 caracteres',
        'string.max': 'Empresa deve ter no máximo 20 caracteres',
        'any.required': 'Empresa é obrigatória',
    }),
});
router.post('/login', (0, validators_1.validateBody)(loginSchema), AuthController_1.default.login);
router.post('/register', (0, validators_1.validateBody)(registerSchema), AuthController_1.default.register);
router.get('/config', ConfigController_1.default.getAuthConfig);
router.post('/logout', middleware_1.authenticateToken, AuthController_1.default.logout);
router.get('/profile', middleware_1.authenticateToken, AuthController_1.default.getProfile);
router.get('/verify', middleware_1.authenticateToken, AuthController_1.default.verifyToken);
router.post('/sync-crm-users', middleware_1.authenticateToken, (0, middleware_1.requireRole)(['ADMIN']), ConfigController_1.default.syncCrmUsers);
exports.default = router;
//# sourceMappingURL=auth.js.map
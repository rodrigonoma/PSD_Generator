"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthController = void 0;
const AuthService_1 = __importDefault(require("../services/AuthService"));
const logger_1 = __importDefault(require("../utils/logger"));
class AuthController {
    constructor() {
        this.register = async (req, res) => {
            try {
                const { email, username, password, firstName, lastName, company } = req.body;
                if (!email || !username || !password) {
                    const response = {
                        success: false,
                        message: 'Email, username e password são obrigatórios',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(400).json(response);
                    return;
                }
                if (password.length < 6) {
                    const response = {
                        success: false,
                        message: 'Password deve ter pelo menos 6 caracteres',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(400).json(response);
                    return;
                }
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                if (!emailRegex.test(email)) {
                    const response = {
                        success: false,
                        message: 'Email inválido',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(400).json(response);
                    return;
                }
                const authToken = await AuthService_1.default.register({
                    email,
                    username,
                    password,
                    firstName,
                    lastName,
                    company,
                });
                const response = {
                    success: true,
                    data: authToken,
                    message: 'Usuário registrado com sucesso',
                    timestamp: new Date().toISOString(),
                };
                res.status(201).json(response);
            }
            catch (error) {
                logger_1.default.error('Registration failed', {
                    error: error instanceof Error ? error.message : 'Unknown error',
                    email: req.body.email,
                    service: 'auth-controller',
                });
                const response = {
                    success: false,
                    message: error instanceof Error ? error.message : 'Erro interno do servidor',
                    timestamp: new Date().toISOString(),
                };
                res.status(400).json(response);
            }
        };
        this.login = async (req, res) => {
            try {
                const { email, password } = req.body;
                if (!email || !password) {
                    const response = {
                        success: false,
                        message: 'Email e password são obrigatórios',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(400).json(response);
                    return;
                }
                if (!req.tenantDb) {
                    const response = {
                        success: false,
                        message: 'Erro de configuração do tenant',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(500).json(response);
                    return;
                }
                const ipAddress = req.ip;
                const userAgent = req.get('User-Agent');
                const authToken = await AuthService_1.default.loginWithTenant({ email, password }, req.tenantDb, ipAddress, userAgent);
                const response = {
                    success: true,
                    data: authToken,
                    message: 'Login realizado com sucesso',
                    timestamp: new Date().toISOString(),
                };
                res.json(response);
            }
            catch (error) {
                logger_1.default.error('Login failed', {
                    error: error instanceof Error ? error.message : 'Unknown error',
                    email: req.body.email,
                    service: 'auth-controller',
                });
                const response = {
                    success: false,
                    message: error instanceof Error ? error.message : 'Erro interno do servidor',
                    timestamp: new Date().toISOString(),
                };
                res.status(401).json(response);
            }
        };
        this.logout = async (req, res) => {
            try {
                if (!req.user) {
                    const response = {
                        success: false,
                        message: 'Usuário não autenticado',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(401).json(response);
                    return;
                }
                const ipAddress = req.ip;
                const userAgent = req.get('User-Agent');
                await AuthService_1.default.logout(req.user.userId, ipAddress, userAgent);
                const response = {
                    success: true,
                    message: 'Logout realizado com sucesso',
                    timestamp: new Date().toISOString(),
                };
                res.json(response);
            }
            catch (error) {
                logger_1.default.error('Logout failed', {
                    error: error instanceof Error ? error.message : 'Unknown error',
                    userId: req.user?.userId,
                    service: 'auth-controller',
                });
                const response = {
                    success: false,
                    message: 'Erro interno do servidor',
                    timestamp: new Date().toISOString(),
                };
                res.status(500).json(response);
            }
        };
        this.getProfile = async (req, res) => {
            try {
                if (!req.user) {
                    const response = {
                        success: false,
                        message: 'Usuário não autenticado',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(401).json(response);
                    return;
                }
                const user = await AuthService_1.default.getUserById(req.user.userId);
                if (!user) {
                    const response = {
                        success: false,
                        message: 'Usuário não encontrado',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(404).json(response);
                    return;
                }
                const response = {
                    success: true,
                    data: user,
                    message: 'Perfil obtido com sucesso',
                    timestamp: new Date().toISOString(),
                };
                res.json(response);
            }
            catch (error) {
                logger_1.default.error('Get profile failed', {
                    error: error instanceof Error ? error.message : 'Unknown error',
                    userId: req.user?.userId,
                    service: 'auth-controller',
                });
                const response = {
                    success: false,
                    message: 'Erro interno do servidor',
                    timestamp: new Date().toISOString(),
                };
                res.status(500).json(response);
            }
        };
        this.verifyToken = async (req, res) => {
            try {
                if (!req.user) {
                    const response = {
                        success: false,
                        message: 'Token inválido',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(401).json(response);
                    return;
                }
                const response = {
                    success: true,
                    data: {
                        valid: true,
                        user: req.user,
                    },
                    message: 'Token válido',
                    timestamp: new Date().toISOString(),
                };
                res.json(response);
            }
            catch (error) {
                const response = {
                    success: false,
                    message: 'Token inválido',
                    timestamp: new Date().toISOString(),
                };
                res.status(401).json(response);
            }
        };
    }
}
exports.AuthController = AuthController;
exports.default = new AuthController();
//# sourceMappingURL=AuthController.js.map
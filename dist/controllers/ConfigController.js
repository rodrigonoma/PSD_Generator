"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConfigController = void 0;
const HybridAuthService_1 = __importDefault(require("../services/HybridAuthService"));
const logger_1 = __importDefault(require("../utils/logger"));
class ConfigController {
    constructor() {
        this.getAuthConfig = async (req, res) => {
            try {
                const config = HybridAuthService_1.default.getAuthConfig();
                const response = {
                    success: true,
                    data: {
                        auth: config,
                        frontend: {
                            showLoginForm: config.enableLocalAuth,
                            showCrmIntegration: config.enableCrmAuth,
                            mode: config.mode,
                            title: config.mode === 'standalone'
                                ? 'PSD Generator - Login'
                                : 'PSD Generator - Módulo CRM',
                        },
                    },
                    message: 'Configuração obtida com sucesso',
                    timestamp: new Date().toISOString(),
                };
                res.json(response);
            }
            catch (error) {
                logger_1.default.error('Failed to get auth config', {
                    error: error instanceof Error ? error.message : 'Unknown error',
                    service: 'config-controller',
                });
                const response = {
                    success: false,
                    message: 'Erro ao obter configuração',
                    timestamp: new Date().toISOString(),
                };
                res.status(500).json(response);
            }
        };
        this.syncCrmUsers = async (req, res) => {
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
                if (req.user.role !== 'ADMIN') {
                    const response = {
                        success: false,
                        message: 'Apenas administradores podem sincronizar usuários',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(403).json(response);
                    return;
                }
                const result = await HybridAuthService_1.default.syncAllCrmUsers();
                const response = {
                    success: true,
                    data: result,
                    message: `Sincronização concluída: ${result.synced} usuários sincronizados, ${result.errors} erros`,
                    timestamp: new Date().toISOString(),
                };
                res.json(response);
            }
            catch (error) {
                logger_1.default.error('Failed to sync CRM users', {
                    error: error instanceof Error ? error.message : 'Unknown error',
                    userId: req.user?.userId,
                    service: 'config-controller',
                });
                const response = {
                    success: false,
                    message: error instanceof Error ? error.message : 'Erro ao sincronizar usuários',
                    timestamp: new Date().toISOString(),
                };
                res.status(500).json(response);
            }
        };
        this.healthCheck = async (req, res) => {
            try {
                const config = HybridAuthService_1.default.getAuthConfig();
                const response = {
                    success: true,
                    data: {
                        status: 'healthy',
                        timestamp: new Date().toISOString(),
                        version: process.env.npm_package_version || '2.0.0',
                        services: {
                            database: true,
                            auth: {
                                mode: config.mode,
                                localAuth: config.enableLocalAuth,
                                crmAuth: config.enableCrmAuth,
                            },
                        },
                    },
                    message: 'Sistema funcionando corretamente',
                    timestamp: new Date().toISOString(),
                };
                res.json(response);
            }
            catch (error) {
                logger_1.default.error('Health check failed', {
                    error: error instanceof Error ? error.message : 'Unknown error',
                    service: 'config-controller',
                });
                const response = {
                    success: false,
                    message: 'Sistema com problemas',
                    timestamp: new Date().toISOString(),
                };
                res.status(500).json(response);
            }
        };
    }
}
exports.ConfigController = ConfigController;
exports.default = new ConfigController();
//# sourceMappingURL=ConfigController.js.map
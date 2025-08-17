"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TenantConfigController = void 0;
const logger_1 = __importDefault(require("../utils/logger"));
class TenantConfigController {
    constructor() {
        this.getConfig = async (req, res) => {
            try {
                const empresa = req.empresa;
                if (!empresa) {
                    const response = {
                        success: false,
                        message: 'Empresa não identificada',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(400).json(response);
                    return;
                }
                const tenantConfigs = {
                    construpar: {
                        name: 'Construpar',
                        displayName: 'Construpar - Business Performance',
                        primaryColor: '#1e40af',
                        logo: '/logos/construpar-logo.png',
                        theme: 'blue',
                        features: {
                            allowRegistration: true,
                            showPricing: true,
                            showReports: true,
                            maxFileSize: '50MB',
                        },
                        contact: {
                            email: 'suporte@construpar.com',
                            phone: '+55 11 9999-8888',
                        },
                    },
                    hypnobox: {
                        name: 'Hypnobox',
                        displayName: 'Hypnobox - Business Performance Studio',
                        primaryColor: '#7c3aed',
                        logo: '/logos/hypnobox-logo.png',
                        theme: 'purple',
                        features: {
                            allowRegistration: true,
                            showPricing: true,
                            showReports: true,
                            maxFileSize: '100MB',
                        },
                        contact: {
                            email: 'contato@hypnobox.com.br',
                            phone: '+55 11 9999-7777',
                        },
                    },
                    bp8: {
                        name: 'BP8',
                        displayName: 'BP8 - Performance Solutions',
                        primaryColor: '#059669',
                        logo: '/logos/bp8-logo.png',
                        theme: 'green',
                        features: {
                            allowRegistration: false,
                            showPricing: false,
                            showReports: true,
                            maxFileSize: '25MB',
                        },
                        contact: {
                            email: 'support@bp8.com',
                            phone: '+55 11 9999-6666',
                        },
                    },
                    demo: {
                        name: 'Demo',
                        displayName: 'Demo - Business Performance Studio',
                        primaryColor: '#dc2626',
                        logo: '/logo-hypnobox.png',
                        theme: 'red',
                        features: {
                            allowRegistration: true,
                            showPricing: true,
                            showReports: true,
                            maxFileSize: '10MB',
                        },
                        contact: {
                            email: 'demo@hypnobox.com.br',
                            phone: '+55 11 9999-0000',
                        },
                    },
                };
                const config = tenantConfigs[empresa];
                if (!config) {
                    const response = {
                        success: false,
                        message: `Configuração não encontrada para empresa: ${empresa}`,
                        timestamp: new Date().toISOString(),
                    };
                    res.status(404).json(response);
                    return;
                }
                const response = {
                    success: true,
                    data: {
                        empresa,
                        tenant: config,
                        server: {
                            version: '2.0.0',
                            environment: process.env.NODE_ENV || 'development',
                        },
                        urls: {
                            api: `/api/v2`,
                            auth: `/api/auth`,
                            costs: `/api/v2/costs`,
                            reports: `/api/v2/reports`,
                        },
                    },
                    message: 'Configuração carregada com sucesso',
                    timestamp: new Date().toISOString(),
                };
                res.json(response);
                logger_1.default.debug('Tenant configuration loaded', {
                    empresa,
                    tenantName: config.name,
                    service: 'config',
                });
            }
            catch (error) {
                logger_1.default.error('Error loading tenant configuration:', error);
                const response = {
                    success: false,
                    message: 'Erro ao carregar configuração',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    timestamp: new Date().toISOString(),
                };
                res.status(500).json(response);
            }
        };
        this.getAvailableTenants = async (req, res) => {
            try {
                const availableTenants = [
                    {
                        empresa: 'construpar',
                        name: 'Construpar',
                        url: 'construpar.hypnobox.bp.com.br',
                        description: 'Construção e Performance',
                    },
                    {
                        empresa: 'hypnobox',
                        name: 'Hypnobox',
                        url: 'hypnobox.hypnobox.bp.com.br',
                        description: 'Business Performance Studio',
                    },
                    {
                        empresa: 'bp8',
                        name: 'BP8',
                        url: 'bp8.hypnobox.bp.com.br',
                        description: 'Performance Solutions',
                    },
                    {
                        empresa: 'demo',
                        name: 'Demo',
                        url: 'localhost:3000 (desenvolvimento)',
                        description: 'Ambiente de demonstração',
                    },
                ];
                const response = {
                    success: true,
                    data: availableTenants,
                    message: 'Tenants disponíveis carregados com sucesso',
                    timestamp: new Date().toISOString(),
                };
                res.json(response);
                logger_1.default.debug('Available tenants listed', {
                    count: availableTenants.length,
                    service: 'config',
                });
            }
            catch (error) {
                logger_1.default.error('Error listing available tenants:', error);
                const response = {
                    success: false,
                    message: 'Erro ao listar tenants disponíveis',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    timestamp: new Date().toISOString(),
                };
                res.status(500).json(response);
            }
        };
    }
}
exports.TenantConfigController = TenantConfigController;
exports.default = new TenantConfigController();
//# sourceMappingURL=TenantConfigController.js.map
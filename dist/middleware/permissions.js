"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.filterMetrics = exports.filterReportData = exports.canViewFinancialData = exports.hasPermission = exports.requireFinancialAccess = exports.requireAdmin = exports.requirePermission = exports.PERMISSIONS = void 0;
const logger_1 = __importDefault(require("../utils/logger"));
exports.PERMISSIONS = {
    ADMIN: [
        'view_all_reports',
        'view_financial_data',
        'manage_cost_rules',
        'view_profit_margins',
        'export_full_reports',
        'manage_users'
    ],
    MANAGER: [
        'view_basic_reports',
        'view_own_data',
        'export_basic_reports'
    ],
    USER: [
        'view_basic_reports',
        'view_own_data'
    ],
    GUEST: [
        'view_own_data'
    ]
};
const requirePermission = (permission) => {
    return (req, res, next) => {
        try {
            const user = req.user;
            if (!user) {
                const response = {
                    success: false,
                    message: 'Usuário não autenticado',
                    timestamp: new Date().toISOString(),
                };
                return res.status(401).json(response);
            }
            const userRole = user.role;
            const rolePermissions = exports.PERMISSIONS[userRole] || [];
            if (!rolePermissions.includes(permission)) {
                logger_1.default.warn('Access denied - insufficient permissions', {
                    userId: user.userId,
                    role: userRole,
                    requiredPermission: permission,
                    service: 'permissions',
                });
                const response = {
                    success: false,
                    message: 'Acesso negado. Permissões insuficientes.',
                    timestamp: new Date().toISOString(),
                };
                return res.status(403).json(response);
            }
            logger_1.default.debug('Permission granted', {
                userId: user.userId,
                role: userRole,
                permission,
                service: 'permissions',
            });
            next();
        }
        catch (error) {
            logger_1.default.error('Error checking permissions:', error);
            const response = {
                success: false,
                message: 'Erro interno do servidor',
                timestamp: new Date().toISOString(),
            };
            return res.status(500).json(response);
        }
    };
};
exports.requirePermission = requirePermission;
exports.requireAdmin = (0, exports.requirePermission)('manage_cost_rules');
exports.requireFinancialAccess = (0, exports.requirePermission)('view_financial_data');
const hasPermission = (userRole, permission) => {
    const rolePermissions = exports.PERMISSIONS[userRole] || [];
    return rolePermissions.includes(permission);
};
exports.hasPermission = hasPermission;
const canViewFinancialData = (userRole) => {
    return (0, exports.hasPermission)(userRole, 'view_financial_data');
};
exports.canViewFinancialData = canViewFinancialData;
const filterReportData = (data, userRole) => {
    const canViewFinancial = (0, exports.canViewFinancialData)(userRole);
    return data.map(item => {
        if (!canViewFinancial) {
            const { realCost, customerCost, profit, profitMargin, costRuleId, ...basicData } = item;
            return basicData;
        }
        return item;
    });
};
exports.filterReportData = filterReportData;
const filterMetrics = (metrics, userRole) => {
    const canViewFinancial = (0, exports.canViewFinancialData)(userRole);
    if (!canViewFinancial) {
        const { totalRealCost, totalCustomerCost, totalProfit, profitMargin, avgProfitMargin, ...basicMetrics } = metrics;
        return basicMetrics;
    }
    return metrics;
};
exports.filterMetrics = filterMetrics;
//# sourceMappingURL=permissions.js.map
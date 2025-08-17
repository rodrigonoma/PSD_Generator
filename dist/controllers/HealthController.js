"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.HealthController = void 0;
const fs_1 = __importDefault(require("fs"));
const config_1 = __importDefault(require("../config"));
const logger_1 = __importDefault(require("../utils/logger"));
class HealthController {
    constructor() {
        this.getHealth = async (req, res) => {
            try {
                let cesdkAvailable = false;
                try {
                    await Promise.resolve().then(() => __importStar(require('@cesdk/node')));
                    cesdkAvailable = true;
                }
                catch (error) {
                    logger_1.default.warn('CE.SDK not available:', error);
                }
                const fileSystemAvailable = fs_1.default.existsSync(config_1.default.output.directory);
                const allServicesHealthy = cesdkAvailable && fileSystemAvailable;
                const healthResponse = {
                    status: allServicesHealthy ? 'healthy' : 'unhealthy',
                    timestamp: new Date().toISOString(),
                    version: process.env.npm_package_version || '2.0.0',
                    services: {
                        cesdk: cesdkAvailable,
                        fileSystem: fileSystemAvailable,
                    },
                };
                const statusCode = allServicesHealthy ? 200 : 503;
                res.status(statusCode).json(healthResponse);
                logger_1.default.info('Health check performed', {
                    status: healthResponse.status,
                    services: healthResponse.services
                });
            }
            catch (error) {
                logger_1.default.error('Error in health check:', error);
                const healthResponse = {
                    status: 'unhealthy',
                    timestamp: new Date().toISOString(),
                    version: process.env.npm_package_version || '2.0.0',
                    services: {
                        cesdk: false,
                        fileSystem: false,
                    },
                };
                res.status(503).json(healthResponse);
            }
        };
        this.getReadiness = async (req, res) => {
            await this.getHealth(req, res);
        };
        this.getLiveness = (req, res) => {
            res.status(200).json({
                status: 'alive',
                timestamp: new Date().toISOString(),
            });
        };
    }
}
exports.HealthController = HealthController;
//# sourceMappingURL=HealthController.js.map
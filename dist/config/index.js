"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const path_1 = __importDefault(require("path"));
const config = {
    port: parseInt(process.env.PORT || '3000', 10),
    env: process.env.NODE_ENV || 'development',
    upload: {
        maxFileSize: parseInt(process.env.MAX_FILE_SIZE || '52428800', 10),
        allowedTypes: (process.env.ALLOWED_FILE_TYPES || '.psd').split(','),
        destination: process.env.UPLOAD_DIR || path_1.default.join(process.cwd(), 'uploads'),
    },
    output: {
        directory: process.env.OUTPUT_DIR || path_1.default.join(process.cwd(), 'output'),
        maxImages: parseInt(process.env.MAX_IMAGES || '50', 10),
    },
    security: {
        rateLimitWindow: parseInt(process.env.RATE_LIMIT_WINDOW || '900000', 10),
        rateLimitRequests: parseInt(process.env.RATE_LIMIT_REQUESTS || '100', 10),
    },
    logging: {
        level: process.env.LOG_LEVEL || 'info',
        filename: process.env.LOG_FILE || 'business-performance-studio.log',
    },
};
exports.default = config;
//# sourceMappingURL=index.js.map
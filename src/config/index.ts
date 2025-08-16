import path from 'path';
import { AppConfig } from '../models';

const config: AppConfig = {
  port: parseInt(process.env.PORT || '3000', 10),
  env: (process.env.NODE_ENV as 'development' | 'production' | 'test') || 'development',
  
  upload: {
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE || '52428800', 10), // 50MB
    allowedTypes: (process.env.ALLOWED_FILE_TYPES || '.psd').split(','),
    destination: process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads'),
  },
  
  output: {
    directory: process.env.OUTPUT_DIR || path.join(process.cwd(), 'output'),
    maxImages: parseInt(process.env.MAX_IMAGES || '50', 10),
  },
  
  security: {
    rateLimitWindow: parseInt(process.env.RATE_LIMIT_WINDOW || '900000', 10), // 15 minutes
    rateLimitRequests: parseInt(process.env.RATE_LIMIT_REQUESTS || '100', 10),
  },
  
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    filename: process.env.LOG_FILE || 'business-performance-studio.log',
  },
};

export default config;
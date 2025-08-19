import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import compression from 'compression';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import config from '../config';
import logger from '../utils/logger';
import { ApiResponse } from '../models';
import AuthService, { JwtPayload } from '../services/AuthService';
import HybridAuthService from '../services/HybridAuthService';
import MultiTenantDatabase from '../database/MultiTenantDatabase';

// Estender interface Request para incluir user e tenant
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
      tenantDb?: any; // PrismaClient for the tenant
    }
  }
}

// Security middleware
export const securityMiddleware = [
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'fonts.googleapis.com', 'https://cdnjs.cloudflare.com', 'https://cdn.img.ly'],
        fontSrc: ["'self'", "fonts.gstatic.com", 'https://cdn.img.ly'],
        imgSrc: ["'self'", "data:", "blob:", 'https://cdn.img.ly'],
        scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", 'https://cdnjs.cloudflare.com', 'https://cdn.jsdelivr.net', 'https://cdn.img.ly', 'https://unpkg.com'],
        workerSrc: ["'self'", "blob:", 'https://cdn.img.ly'],
        childSrc: ["'self'", "blob:", 'https://cdn.img.ly'],
        connectSrc: ["'self'", 'https://cdn.img.ly', 'https://api.img.ly', 'blob:'],
      },
    },
  }),
  compression(),
  cors({
    origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:4200'],
    credentials: true,
  }),
];

// Rate limiting
export const rateLimiter = rateLimit({
  windowMs: config.security.rateLimitWindow,
  max: config.security.rateLimitRequests,
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.',
    timestamp: new Date().toISOString(),
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// File upload configuration
const storage = multer.memoryStorage();

export const uploadMiddleware = multer({
  storage,
  limits: {
    fileSize: config.upload.maxFileSize,
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (config.upload.allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`File type ${ext} not allowed. Only ${config.upload.allowedTypes.join(', ')} files are permitted.`));
    }
  },
});

// Request logging middleware
export const requestLogger = (req: Request, res: Response, next: NextFunction): void => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info('HTTP Request', {
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      userAgent: req.get('User-Agent'),
      ip: req.ip,
    });
  });
  
  next();
};

// Error handling middleware
export const errorHandler = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  logger.error('Unhandled error', {
    error: error.message,
    stack: error.stack,
    url: req.url,
    method: req.method,
  });

  const response: ApiResponse = {
    success: false,
    message: config.env === 'production' ? 'Internal server error' : error.message,
    timestamp: new Date().toISOString(),
  };

  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      response.message = 'File too large. Maximum size is 50MB.';
      res.status(413).json(response);
      return;
    }
  }

  // Handle file type validation errors
  if (error.message && error.message.includes('not allowed')) {
    response.message = error.message;
    res.status(400).json(response);
    return;
  }

  res.status(500).json(response);
};

// Not found middleware
export const notFoundHandler = (req: Request, res: Response): void => {
  const response: ApiResponse = {
    success: false,
    message: `Route ${req.method} ${req.url} not found`,
    timestamp: new Date().toISOString(),
  };

  res.status(404).json(response);
};

// Authentication middleware
export const authenticateToken = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      const response: ApiResponse = {
        success: false,
        message: 'Token de acesso necessário',
        timestamp: new Date().toISOString(),
      };
      res.status(401).json(response);
      return;
    }

    // Get tenant database connection using empresa from subdomain
    const empresa = req.empresa; // Extraída pelo middleware de subdomínio
    
    if (!empresa) {
      const response: ApiResponse = {
        success: false,
        message: 'Empresa não identificada. Acesse através do subdomínio correto.',
        timestamp: new Date().toISOString(),
      };
      res.status(400).json(response);
      return;
    }

    // Verificar se já existe conexão (pode ter sido criada no middleware de subdomínio)
    if (!req.tenantDb) {
      try {
        req.tenantDb = await MultiTenantDatabase.getTenantClient(empresa);
        
        logger.debug('Tenant database connected via auth middleware', {
          empresa,
          service: 'auth-middleware',
        });
      } catch (error) {
        logger.error('Failed to connect to tenant database', {
          empresa,
          error: error instanceof Error ? error.message : 'Unknown error',
          service: 'auth-middleware',
        });

        const response: ApiResponse = {
          success: false,
          message: 'Erro ao conectar com banco de dados da empresa',
          timestamp: new Date().toISOString(),
        };
        res.status(500).json(response);
        return;
      }
    }

    const decoded = await HybridAuthService.verifyToken(token, req.tenantDb);
    req.user = decoded;

    // Adicionar empresa ao user object para compatibilidade
    req.user = {
      ...decoded,
      empresa, // Sobrescreve com a empresa do subdomínio
    };

    next();
  } catch (error) {
    logger.error('Authentication failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
      service: 'auth-middleware',
    });

    const response: ApiResponse = {
      success: false,
      message: 'Token inválido',
      timestamp: new Date().toISOString(),
    };
    res.status(403).json(response);
  }
};

// Authorization middleware (check roles)
export const requireRole = (roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      const response: ApiResponse = {
        success: false,
        message: 'Usuário não autenticado',
        timestamp: new Date().toISOString(),
      };
      res.status(401).json(response);
      return;
    }

    if (!roles.includes(req.user.role)) {
      const response: ApiResponse = {
        success: false,
        message: 'Permissões insuficientes',
        timestamp: new Date().toISOString(),
      };
      res.status(403).json(response);
      return;
    }

    next();
  };
};

// Optional authentication (doesn't fail if no token)
export const optionalAuth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (token) {
      const decoded = await HybridAuthService.verifyToken(token);
      req.user = decoded;
    }
    
    next();
  } catch (error) {
    // Token inválido, mas continuamos sem autenticação
    next();
  }
};

// Ensure directories exist
export const ensureDirectories = (): void => {
  const directories = [
    config.upload.destination,
    config.output.directory,
    'logs',
  ];

  directories.forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
      logger.info(`Directory created: ${dir}`);
    }
  });
};
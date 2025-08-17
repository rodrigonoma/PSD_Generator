import { Request, Response, NextFunction } from 'express';
import { ApiResponse } from '../models';
import logger from '../utils/logger';
import MultiTenantDatabase from '../database/MultiTenantDatabase';

// Estender interface Request para incluir empresa extraída do subdomínio
declare global {
  namespace Express {
    interface Request {
      empresa?: string;
      tenantDb?: any;
    }
  }
}

/**
 * Middleware para extrair empresa do subdomínio da URL
 * 
 * Exemplos:
 * - https://construpar.hypnobox.bp.com.br → empresa = "construpar"
 * - https://bp8.hypnobox.bp.com.br → empresa = "bp8"
 * - http://localhost:3000 → empresa = "demo" (desenvolvimento)
 */
export const extractTenantFromSubdomain = async (
  req: Request, 
  res: Response, 
  next: NextFunction
): Promise<void> => {
  try {
    let empresa: string;

    // Obter o host da requisição
    const host = req.get('host') || req.hostname;
    
    logger.debug('Extracting tenant from host', {
      host,
      hostname: req.hostname,
      originalUrl: req.originalUrl,
      service: 'subdomain-middleware',
    });

    // Verificar se é desenvolvimento local
    if (host.includes('localhost') || host.includes('127.0.0.1')) {
      // Em desenvolvimento, usa empresa padrão "demo" ou permite override via header
      const tenantHeader = req.get('x-tenant');
      empresa = tenantHeader || 'demo';
      
      logger.info('Development environment detected', {
        host,
        empresa,
        source: tenantHeader ? 'header' : 'default',
        service: 'subdomain-middleware',
      });
    } else {
      // Em produção, extrai do subdomínio
      const subdomain = extractSubdomainFromHost(host);
      
      if (!subdomain) {
        const response: ApiResponse = {
          success: false,
          message: 'Subdomínio não encontrado. Acesse através de empresa.hypnobox.bp.com.br',
          timestamp: new Date().toISOString(),
        };
        res.status(400).json(response);
        return;
      }
      
      empresa = subdomain;
      
      logger.info('Production subdomain extracted', {
        host,
        subdomain,
        empresa,
        service: 'subdomain-middleware',
      });
    }

    // Validar se a empresa é suportada
    const availableTenants = MultiTenantDatabase.getAvailableTenants();
    if (!availableTenants.includes(empresa)) {
      logger.warn('Unsupported tenant accessed', {
        empresa,
        host,
        availableTenants,
        service: 'subdomain-middleware',
      });

      const response: ApiResponse = {
        success: false,
        message: `Empresa "${empresa}" não encontrada. Empresas disponíveis: ${availableTenants.join(', ')}`,
        timestamp: new Date().toISOString(),
      };
      res.status(404).json(response);
      return;
    }

    // Armazenar empresa na requisição
    req.empresa = empresa;

    // Se a rota requer autenticação, não conecta ao banco ainda
    // (será feito no middleware de autenticação)
    if (isPublicRoute(req.path)) {
      // Para rotas públicas, conecta imediatamente
      try {
        req.tenantDb = await MultiTenantDatabase.getTenantClient(empresa);
        
        logger.debug('Tenant database connected for public route', {
          empresa,
          path: req.path,
          service: 'subdomain-middleware',
        });
      } catch (error) {
        logger.error('Failed to connect to tenant database for public route', {
          empresa,
          path: req.path,
          error: error instanceof Error ? error.message : 'Unknown error',
          service: 'subdomain-middleware',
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

    next();
  } catch (error) {
    logger.error('Error in subdomain middleware', {
      error: error instanceof Error ? error.message : 'Unknown error',
      host: req.get('host'),
      service: 'subdomain-middleware',
    });

    const response: ApiResponse = {
      success: false,
      message: 'Erro interno do servidor',
      timestamp: new Date().toISOString(),
    };
    res.status(500).json(response);
  }
};

/**
 * Extrai o subdomínio do host
 * 
 * @param host - Host da requisição (ex: construpar.hypnobox.bp.com.br)
 * @returns Subdomínio (ex: construpar) ou null se não encontrado
 */
function extractSubdomainFromHost(host: string): string | null {
  // Remove porta se presente (ex: construpar.hypnobox.bp.com.br:3000)
  const cleanHost = host.split(':')[0];
  
  // Padrões esperados:
  // - construpar.hypnobox.bp.com.br
  // - bp8.hypnobox.bp.com.br
  // - empresa.hypnobox.bp.com.br
  
  const parts = cleanHost.split('.');
  
  if (parts.length >= 4) {
    // Se tem pelo menos 4 partes, a primeira é o subdomínio
    return parts[0];
  }
  
  // Fallback para desenvolvimento com domínios customizados
  if (parts.length >= 2 && !cleanHost.includes('localhost')) {
    return parts[0];
  }
  
  return null;
}

/**
 * Verifica se a rota é pública (não requer autenticação)
 */
function isPublicRoute(path: string): boolean {
  const publicRoutes = [
    '/health',
    '/api/auth/login',
    '/api/auth/register',
    '/config',
    '/favicon.ico',
    '/logo-hypnobox.png',
    '/',
    '/style.css',
    '/script.js'
  ];
  
  return publicRoutes.some(route => path === route || path.startsWith(route));
}

/**
 * Middleware para desenvolvimento que permite override da empresa via header
 * Usado apenas em ambiente de desenvolvimento
 */
export const developmentTenantOverride = (req: Request, res: Response, next: NextFunction): void => {
  if (process.env.NODE_ENV === 'development') {
    const tenantOverride = req.get('x-tenant');
    if (tenantOverride) {
      req.empresa = tenantOverride;
      logger.debug('Development tenant override', {
        originalEmpresa: req.empresa,
        overrideEmpresa: tenantOverride,
        service: 'subdomain-middleware',
      });
    }
  }
  next();
};
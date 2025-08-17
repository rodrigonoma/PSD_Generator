import { Request, Response, NextFunction } from 'express';
declare global {
    namespace Express {
        interface Request {
            empresa?: string;
            tenantDb?: any;
        }
    }
}
export declare const extractTenantFromSubdomain: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const developmentTenantOverride: (req: Request, res: Response, next: NextFunction) => void;
//# sourceMappingURL=subdomain.d.ts.map
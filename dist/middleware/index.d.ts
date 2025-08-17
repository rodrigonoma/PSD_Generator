import { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import multer from 'multer';
import { JwtPayload } from '../services/AuthService';
declare global {
    namespace Express {
        interface Request {
            user?: JwtPayload;
            tenantDb?: any;
        }
    }
}
export declare const securityMiddleware: (import("express").RequestHandler<import("express-serve-static-core").ParamsDictionary, any, any, import("qs").ParsedQs, Record<string, any>> | ((req: cors.CorsRequest, res: {
    statusCode?: number | undefined;
    setHeader(key: string, value: string): any;
    end(): any;
}, next: (err?: any) => any) => void))[];
export declare const rateLimiter: import("express-rate-limit").RateLimitRequestHandler;
export declare const uploadMiddleware: multer.Multer;
export declare const requestLogger: (req: Request, res: Response, next: NextFunction) => void;
export declare const errorHandler: (error: Error, req: Request, res: Response, next: NextFunction) => void;
export declare const notFoundHandler: (req: Request, res: Response) => void;
export declare const authenticateToken: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const requireRole: (roles: string[]) => (req: Request, res: Response, next: NextFunction) => void;
export declare const optionalAuth: (req: Request, res: Response, next: NextFunction) => Promise<void>;
export declare const ensureDirectories: () => void;
//# sourceMappingURL=index.d.ts.map
import { Request, Response, NextFunction } from 'express';
export declare const PERMISSIONS: {
    ADMIN: string[];
    MANAGER: string[];
    USER: string[];
    GUEST: string[];
};
export declare const requirePermission: (permission: string) => (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
export declare const requireAdmin: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
export declare const requireFinancialAccess: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
export declare const hasPermission: (userRole: string, permission: string) => boolean;
export declare const canViewFinancialData: (userRole: string) => boolean;
export declare const filterReportData: (data: any[], userRole: string) => any[];
export declare const filterMetrics: (metrics: any, userRole: string) => any;
//# sourceMappingURL=permissions.d.ts.map
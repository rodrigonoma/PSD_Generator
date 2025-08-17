import { Request, Response } from 'express';
export declare class ConfigController {
    getAuthConfig: (req: Request, res: Response) => Promise<void>;
    syncCrmUsers: (req: Request, res: Response) => Promise<void>;
    healthCheck: (req: Request, res: Response) => Promise<void>;
}
declare const _default: ConfigController;
export default _default;
//# sourceMappingURL=ConfigController.d.ts.map
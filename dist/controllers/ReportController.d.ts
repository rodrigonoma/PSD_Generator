import { Request, Response } from 'express';
export declare class ReportController {
    getUsageReport(req: Request, res: Response): Promise<void>;
    exportUsageReport(req: Request, res: Response): Promise<Response<any, Record<string, any>> | undefined>;
}
//# sourceMappingURL=ReportController.d.ts.map
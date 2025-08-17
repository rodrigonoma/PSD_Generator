import { Request, Response } from 'express';
export declare class ReportsController {
    private generateExcelBuffer;
    private generatePDFBuffer;
    getUsageMetrics: (req: Request, res: Response) => Promise<void>;
    getUsageReport: (req: Request, res: Response) => Promise<void>;
    exportUsageReport: (req: Request, res: Response) => Promise<void>;
}
//# sourceMappingURL=ReportsController.d.ts.map
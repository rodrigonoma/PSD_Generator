import { Request, Response } from 'express';
export declare class CostController {
    getCostRules: (req: Request, res: Response) => Promise<void>;
    getCostRule: (req: Request, res: Response) => Promise<void>;
    createCostRule: (req: Request, res: Response) => Promise<void>;
    updateCostRule: (req: Request, res: Response) => Promise<void>;
    deleteCostRule: (req: Request, res: Response) => Promise<void>;
    calculateCostPreview: (req: Request, res: Response) => Promise<void>;
}
declare const _default: CostController;
export default _default;
//# sourceMappingURL=CostController.d.ts.map
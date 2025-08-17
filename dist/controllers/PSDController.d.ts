import { Request, Response } from 'express';
export declare class PSDController {
    private psdService;
    constructor();
    extractPSDData: (req: Request, res: Response) => Promise<void>;
    generateImagesBatch: (req: Request, res: Response) => Promise<void>;
    generateSingleImage: (req: Request, res: Response) => Promise<void>;
}
//# sourceMappingURL=PSDController.d.ts.map
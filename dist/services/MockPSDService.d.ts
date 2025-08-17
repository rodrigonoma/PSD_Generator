import { PSDExtractedData, ImageGenerationResult } from '../models';
export declare class MockPSDService {
    extractPSDData(fileBuffer: Buffer): Promise<PSDExtractedData>;
    generateSingleImage(psdBuffer: Buffer, layerData: PSDExtractedData, outputPath: string): Promise<ImageGenerationResult>;
}
//# sourceMappingURL=MockPSDService.d.ts.map
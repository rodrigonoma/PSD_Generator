import { PSDExtractedData, ImageGenerationResult } from '../models';
export declare class PSDService {
    private readonly customFontResolver;
    extractPSDData(fileBuffer: Buffer): Promise<PSDExtractedData>;
    generateSingleImage(psdBuffer: Buffer, layerData: PSDExtractedData, outputPath: string): Promise<ImageGenerationResult>;
    private applyLayerModifications;
}
//# sourceMappingURL=PSDService.d.ts.map
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PSDController = void 0;
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const PSDService_1 = require("../services/PSDService");
const UsageTrackingService_1 = require("../services/UsageTrackingService");
const config_1 = __importDefault(require("../config"));
const logger_1 = __importDefault(require("../utils/logger"));
class PSDController {
    constructor() {
        this.extractPSDData = async (req, res) => {
            const startTime = Date.now();
            const userId = req.user?.userId || 'anonymous';
            try {
                if (!req.file) {
                    const response = {
                        success: false,
                        message: 'No PSD file provided',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(400).json(response);
                    return;
                }
                logger_1.default.info(`Processing PSD file: ${req.file.originalname} (${req.file.size} bytes)`, {
                    userId,
                    fileName: req.file.originalname,
                    fileSize: req.file.size,
                });
                const extractedData = await this.psdService.extractPSDData(req.file.buffer);
                const processingTime = Date.now() - startTime;
                if (req.user && req.tenantDb) {
                    const usageService = UsageTrackingService_1.UsageTrackingService.withTenantDb(req.tenantDb);
                    await usageService.logUsage({
                        userId,
                        operation: 'extractPSDData',
                        cesdkCalls: 1,
                        processingTime,
                        success: true,
                        metadata: {
                            fileName: req.file.originalname,
                            fileSize: req.file.size,
                            layersFound: Object.keys(extractedData).length,
                        },
                    });
                }
                const response = {
                    success: true,
                    data: extractedData,
                    message: `Successfully extracted data from ${Object.keys(extractedData).length} layers`,
                    timestamp: new Date().toISOString(),
                };
                res.json(response);
            }
            catch (error) {
                const processingTime = Date.now() - startTime;
                logger_1.default.error('Error in extractPSDData:', error);
                if (req.user && req.tenantDb) {
                    const usageService = UsageTrackingService_1.UsageTrackingService.withTenantDb(req.tenantDb);
                    await usageService.logUsage({
                        userId,
                        operation: 'extractPSDData',
                        cesdkCalls: 1,
                        processingTime,
                        success: false,
                        errorType: 'PSD_EXTRACTION_ERROR',
                        errorMessage: error instanceof Error ? error.message : 'Unknown error',
                        metadata: {
                            fileName: req.file?.originalname,
                            fileSize: req.file?.size,
                        },
                    });
                }
                const response = {
                    success: false,
                    message: 'Failed to extract PSD data',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    timestamp: new Date().toISOString(),
                };
                res.status(500).json(response);
            }
        };
        this.generateImagesBatch = async (req, res) => {
            const startTime = Date.now();
            const userId = req.user?.userId || 'anonymous';
            let generationId;
            const usageService = req.tenantDb ? UsageTrackingService_1.UsageTrackingService.withTenantDb(req.tenantDb) : null;
            try {
                if (!req.file) {
                    const response = {
                        success: false,
                        message: 'No PSD file provided',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(400).json(response);
                    return;
                }
                const { items, outputPathBase } = req.body;
                if (!items || !Array.isArray(items) || items.length === 0) {
                    const response = {
                        success: false,
                        message: 'No image generation items provided',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(400).json(response);
                    return;
                }
                if (items.length > config_1.default.output.maxImages) {
                    const response = {
                        success: false,
                        message: `Maximum ${config_1.default.output.maxImages} images allowed per batch`,
                        timestamp: new Date().toISOString(),
                    };
                    res.status(400).json(response);
                    return;
                }
                if (req.user && usageService) {
                    generationId = await usageService.createImageGeneration({
                        userId,
                        originalFileName: req.file.originalname,
                        batchSize: items.length,
                        psdFileSize: req.file.size,
                        settings: { outputPathBase, items: items.length },
                    });
                    await usageService.updateGenerationStatus(generationId, 'PROCESSING');
                }
                logger_1.default.info(`Starting batch generation of ${items.length} images`, {
                    userId,
                    generationId,
                    fileName: req.file.originalname,
                });
                const results = [];
                let successCount = 0;
                let failureCount = 0;
                let totalCost = 0;
                for (let i = 0; i < items.length; i++) {
                    const outputPath = path_1.default.join(config_1.default.output.directory, `${outputPathBase}${i}.png`);
                    const imageStartTime = Date.now();
                    try {
                        const result = await this.psdService.generateSingleImage(req.file.buffer, items[i].data, outputPath);
                        result.index = i;
                        const imageProcessingTime = Date.now() - imageStartTime;
                        if (result.success) {
                            result.outputPath = `/output/${outputPathBase}${i}.png`;
                            successCount++;
                            if (req.user && generationId && usageService) {
                                const fileSize = fs_1.default.existsSync(outputPath) ? fs_1.default.statSync(outputPath).size : 0;
                                await usageService.logGeneratedImage({
                                    generationId,
                                    fileName: `${outputPathBase}${i}.png`,
                                    originalPath: outputPath,
                                    webPath: result.outputPath,
                                    fileSize,
                                    index: i,
                                    success: true,
                                    processingTime: imageProcessingTime,
                                });
                            }
                        }
                        else {
                            failureCount++;
                            if (req.user && generationId && usageService) {
                                await usageService.logGeneratedImage({
                                    generationId,
                                    fileName: `${outputPathBase}${i}.png`,
                                    originalPath: outputPath,
                                    webPath: `/output/${outputPathBase}${i}.png`,
                                    fileSize: 0,
                                    index: i,
                                    success: false,
                                    errorMessage: result.error,
                                    processingTime: imageProcessingTime,
                                });
                            }
                        }
                        results.push(result);
                        logger_1.default.info(`Image ${i + 1}/${items.length} processed: ${result.success ? 'SUCCESS' : 'FAILED'}`, {
                            userId,
                            generationId,
                            index: i,
                            success: result.success,
                        });
                    }
                    catch (error) {
                        const imageProcessingTime = Date.now() - imageStartTime;
                        logger_1.default.error(`Error processing image ${i}:`, error);
                        const errorResult = {
                            index: i,
                            success: false,
                            message: 'Processing failed',
                            error: error instanceof Error ? error.message : 'Unknown error',
                        };
                        results.push(errorResult);
                        failureCount++;
                        if (req.user && generationId && usageService) {
                            await usageService.logGeneratedImage({
                                generationId,
                                fileName: `${outputPathBase}${i}.png`,
                                originalPath: outputPath,
                                webPath: `/output/${outputPathBase}${i}.png`,
                                fileSize: 0,
                                index: i,
                                success: false,
                                errorMessage: errorResult.error,
                                processingTime: imageProcessingTime,
                            });
                        }
                    }
                }
                const totalProcessingTime = Date.now() - startTime;
                totalCost = successCount * 0.08;
                if (req.user && generationId && usageService) {
                    await usageService.updateGenerationStatus(generationId, failureCount === 0 ? 'COMPLETED' : (successCount > 0 ? 'COMPLETED' : 'FAILED'), failureCount > 0 ? `${failureCount} images failed` : undefined, totalCost, totalProcessingTime);
                    await usageService.logUsage({
                        userId,
                        generationId,
                        operation: 'generateImagesBatch',
                        cesdkCalls: items.length,
                        processingTime: totalProcessingTime,
                        success: successCount > 0,
                        errorType: failureCount > 0 ? 'PARTIAL_BATCH_FAILURE' : undefined,
                        errorMessage: failureCount > 0 ? `${failureCount}/${items.length} images failed` : undefined,
                        cost: totalCost,
                        metadata: {
                            fileName: req.file.originalname,
                            fileSize: req.file.size,
                            batchSize: items.length,
                            successCount,
                            failureCount,
                        },
                    });
                }
                const response = {
                    success: true,
                    data: {
                        results,
                        totalProcessed: items.length,
                        successCount,
                        failureCount,
                    },
                    message: `Batch generation completed. ${successCount} successful, ${failureCount} failed.`,
                    timestamp: new Date().toISOString(),
                };
                res.json(response);
                logger_1.default.info(`Batch generation completed: ${successCount}/${items.length} successful`, {
                    userId,
                    generationId,
                    totalCost,
                    processingTime: totalProcessingTime,
                });
            }
            catch (error) {
                const totalProcessingTime = Date.now() - startTime;
                logger_1.default.error('Error in generateImagesBatch:', error);
                if (req.user && usageService) {
                    if (generationId) {
                        await usageService.updateGenerationStatus(generationId, 'FAILED', error instanceof Error ? error.message : 'Unknown error', 0, totalProcessingTime);
                    }
                    await usageService.logUsage({
                        userId,
                        generationId,
                        operation: 'generateImagesBatch',
                        cesdkCalls: 1,
                        processingTime: totalProcessingTime,
                        success: false,
                        errorType: 'BATCH_GENERATION_ERROR',
                        errorMessage: error instanceof Error ? error.message : 'Unknown error',
                        metadata: {
                            fileName: req.file?.originalname,
                            fileSize: req.file?.size,
                        },
                    });
                }
                const response = {
                    success: false,
                    message: 'Failed to generate images',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    timestamp: new Date().toISOString(),
                };
                res.status(500).json(response);
            }
        };
        this.generateSingleImage = async (req, res) => {
            try {
                const { psdPath, data, outputPath } = req.body;
                if (!psdPath || !data || !outputPath) {
                    const response = {
                        success: false,
                        message: 'Missing required parameters: psdPath, data, and outputPath',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(400).json(response);
                    return;
                }
                if (!fs_1.default.existsSync(psdPath)) {
                    const response = {
                        success: false,
                        message: 'PSD file not found',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(404).json(response);
                    return;
                }
                const psdBuffer = fs_1.default.readFileSync(psdPath);
                const fullOutputPath = path_1.default.join(config_1.default.output.directory, outputPath);
                const result = await this.psdService.generateSingleImage(psdBuffer, data, fullOutputPath);
                if (result.success) {
                    result.outputPath = `/output/${path_1.default.basename(outputPath)}`;
                }
                const response = {
                    success: result.success,
                    data: result,
                    message: result.message,
                    error: result.error,
                    timestamp: new Date().toISOString(),
                };
                res.status(result.success ? 200 : 500).json(response);
            }
            catch (error) {
                logger_1.default.error('Error in generateSingleImage:', error);
                const response = {
                    success: false,
                    message: 'Failed to generate image',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    timestamp: new Date().toISOString(),
                };
                res.status(500).json(response);
            }
        };
        this.psdService = new PSDService_1.PSDService();
    }
}
exports.PSDController = PSDController;
//# sourceMappingURL=PSDController.js.map
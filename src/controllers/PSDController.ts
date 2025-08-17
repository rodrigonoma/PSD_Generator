import { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { PSDService } from '../services/PSDService';
import { UsageTrackingService } from '../services/UsageTrackingService';
import config from '../config';
import logger from '../utils/logger';
import { ApiResponse, BatchGenerationResponse, ImageGenerationRequest, ImageGenerationResult } from '../models';

export class PSDController {
  private psdService: PSDService;

  constructor() {
    this.psdService = new PSDService();
  }

  /**
   * Extract PSD data and return layer information
   */
  extractPSDData = async (req: Request, res: Response): Promise<void> => {
    const startTime = Date.now();
    const userId = req.user?.userId || 'anonymous';
    
    try {
      if (!req.file) {
        const response: ApiResponse = {
          success: false,
          message: 'No PSD file provided',
          timestamp: new Date().toISOString(),
        };
        res.status(400).json(response);
        return;
      }

      logger.info(`Processing PSD file: ${req.file.originalname} (${req.file.size} bytes)`, {
        userId,
        fileName: req.file.originalname,
        fileSize: req.file.size,
      });

      const extractedData = await this.psdService.extractPSDData(req.file.buffer);
      const processingTime = Date.now() - startTime;

      // Log do uso da CE.SDK
      if (req.user && req.tenantDb) {
        const usageService = UsageTrackingService.withTenantDb(req.tenantDb);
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

      const response: ApiResponse = {
        success: true,
        data: extractedData,
        message: `Successfully extracted data from ${Object.keys(extractedData).length} layers`,
        timestamp: new Date().toISOString(),
      };

      res.json(response);
    } catch (error) {
      const processingTime = Date.now() - startTime;
      
      logger.error('Error in extractPSDData:', error);

      // Log do erro
      if (req.user && req.tenantDb) {
        const usageService = UsageTrackingService.withTenantDb(req.tenantDb);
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
      
      const response: ApiResponse = {
        success: false,
        message: 'Failed to extract PSD data',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  };

  /**
   * Generate multiple images from PSD with different layer configurations
   */
  generateImagesBatch = async (req: Request, res: Response): Promise<void> => {
    const startTime = Date.now();
    const userId = req.user?.userId || 'anonymous';
    let generationId: string | undefined;
    
    // Criar instância do UsageTrackingService com tenant database
    const usageService = req.tenantDb ? UsageTrackingService.withTenantDb(req.tenantDb) : null;

    try {
      if (!req.file) {
        const response: ApiResponse = {
          success: false,
          message: 'No PSD file provided',
          timestamp: new Date().toISOString(),
        };
        res.status(400).json(response);
        return;
      }

      const { items, outputPathBase }: ImageGenerationRequest = req.body;

      if (!items || !Array.isArray(items) || items.length === 0) {
        const response: ApiResponse = {
          success: false,
          message: 'No image generation items provided',
          timestamp: new Date().toISOString(),
        };
        res.status(400).json(response);
        return;
      }

      if (items.length > config.output.maxImages) {
        const response: ApiResponse = {
          success: false,
          message: `Maximum ${config.output.maxImages} images allowed per batch`,
          timestamp: new Date().toISOString(),
        };
        res.status(400).json(response);
        return;
      }

      // Criar registro de geração (apenas para usuários autenticados)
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

      logger.info(`Starting batch generation of ${items.length} images`, {
        userId,
        generationId,
        fileName: req.file.originalname,
      });

      const results: ImageGenerationResult[] = [];
      let successCount = 0;
      let failureCount = 0;
      let totalCost = 0;

      for (let i = 0; i < items.length; i++) {
        const outputPath = path.join(config.output.directory, `${outputPathBase}${i}.png`);
        const imageStartTime = Date.now();
        
        try {
          const result = await this.psdService.generateSingleImage(
            req.file.buffer,
            items[i]!.data,
            outputPath
          );

          result.index = i;
          const imageProcessingTime = Date.now() - imageStartTime;
          
          if (result.success) {
            // Convert absolute path to relative web path
            result.outputPath = `/output/${outputPathBase}${i}.png`;
            successCount++;

            // Log imagem gerada com sucesso
            if (req.user && generationId && usageService) {
              const fileSize = fs.existsSync(outputPath) ? fs.statSync(outputPath).size : 0;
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
          } else {
            failureCount++;

            // Log imagem com erro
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
          
          logger.info(`Image ${i + 1}/${items.length} processed: ${result.success ? 'SUCCESS' : 'FAILED'}`, {
            userId,
            generationId,
            index: i,
            success: result.success,
          });
        } catch (error) {
          const imageProcessingTime = Date.now() - imageStartTime;
          logger.error(`Error processing image ${i}:`, error);
          
          const errorResult = {
            index: i,
            success: false,
            message: 'Processing failed',
            error: error instanceof Error ? error.message : 'Unknown error',
          };

          results.push(errorResult);
          failureCount++;

          // Log erro de imagem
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
      totalCost = successCount * 0.08; // $0.08 por imagem em batch

      // Finalizar tracking
      if (req.user && generationId && usageService) {
        await usageService.updateGenerationStatus(
          generationId,
          failureCount === 0 ? 'COMPLETED' : (successCount > 0 ? 'COMPLETED' : 'FAILED'),
          failureCount > 0 ? `${failureCount} images failed` : undefined,
          totalCost,
          totalProcessingTime
        );

        // Log uso geral da operação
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

      const response: BatchGenerationResponse = {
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
      
      logger.info(`Batch generation completed: ${successCount}/${items.length} successful`, {
        userId,
        generationId,
        totalCost,
        processingTime: totalProcessingTime,
      });
    } catch (error) {
      const totalProcessingTime = Date.now() - startTime;
      logger.error('Error in generateImagesBatch:', error);

      // Log erro geral
      if (req.user && usageService) {
        if (generationId) {
          await usageService.updateGenerationStatus(
            generationId,
            'FAILED',
            error instanceof Error ? error.message : 'Unknown error',
            0,
            totalProcessingTime
          );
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
      
      const response: ApiResponse = {
        success: false,
        message: 'Failed to generate images',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  };

  /**
   * Generate a single image (legacy endpoint)
   */
  generateSingleImage = async (req: Request, res: Response): Promise<void> => {
    try {
      const { psdPath, data, outputPath } = req.body;

      if (!psdPath || !data || !outputPath) {
        const response: ApiResponse = {
          success: false,
          message: 'Missing required parameters: psdPath, data, and outputPath',
          timestamp: new Date().toISOString(),
        };
        res.status(400).json(response);
        return;
      }

      if (!fs.existsSync(psdPath)) {
        const response: ApiResponse = {
          success: false,
          message: 'PSD file not found',
          timestamp: new Date().toISOString(),
        };
        res.status(404).json(response);
        return;
      }

      const psdBuffer = fs.readFileSync(psdPath);
      const fullOutputPath = path.join(config.output.directory, outputPath);

      const result = await this.psdService.generateSingleImage(psdBuffer, data, fullOutputPath);

      if (result.success) {
        result.outputPath = `/output/${path.basename(outputPath)}`;
      }

      const response: ApiResponse = {
        success: result.success,
        data: result,
        message: result.message,
        error: result.error,
        timestamp: new Date().toISOString(),
      };

      res.status(result.success ? 200 : 500).json(response);
    } catch (error) {
      logger.error('Error in generateSingleImage:', error);
      
      const response: ApiResponse = {
        success: false,
        message: 'Failed to generate image',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  };
}
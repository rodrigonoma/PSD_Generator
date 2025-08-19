import { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { PSDService } from '../services/PSDService';
import { UsageTrackingService } from '../services/UsageTrackingService';
import config from '../config';
import logger from '../utils/logger';
import { ApiResponse, BatchGenerationResponse, ImageGenerationRequest, ImageGenerationResult, AIGenerationRequest, AIBatchResponse, AIVariationResult } from '../models';
import AIService, { UserIntent } from '../services/AIService';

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

  /**
   * Generate AI-powered image variations
   */
  generateAIVariations = async (req: Request, res: Response): Promise<void> => {
    const startTime = Date.now();
    const userId = req.user?.userId || 'anonymous';
    
    try {
      // Validate file upload
      if (!req.file) {
        const response: ApiResponse = {
          success: false,
          message: 'No PSD file provided',
          timestamp: new Date().toISOString(),
        };
        res.status(400).json(response);
        return;
      }

      // Parse AI generation request from body
      const { campaign, audience, tone, variations } = req.body as AIGenerationRequest;

      // Validate AI parameters
      if (!campaign || !audience || !tone || !variations) {
        const response: ApiResponse = {
          success: false,
          message: 'Missing AI parameters: campaign, audience, tone, and variations are required',
          timestamp: new Date().toISOString(),
        };
        res.status(400).json(response);
        return;
      }

      // Validate parameter values
      const validCampaigns = ['vendas', 'awareness', 'evento'];
      const validAudiences = ['jovem', 'executivo', 'familia'];
      const validTones = ['urgencia', 'elegancia', 'divertido'];

      if (!validCampaigns.includes(campaign)) {
        const response: ApiResponse = {
          success: false,
          message: `Invalid campaign. Must be one of: ${validCampaigns.join(', ')}`,
          timestamp: new Date().toISOString(),
        };
        res.status(400).json(response);
        return;
      }

      if (!validAudiences.includes(audience)) {
        const response: ApiResponse = {
          success: false,
          message: `Invalid audience. Must be one of: ${validAudiences.join(', ')}`,
          timestamp: new Date().toISOString(),
        };
        res.status(400).json(response);
        return;
      }

      if (!validTones.includes(tone)) {
        const response: ApiResponse = {
          success: false,
          message: `Invalid tone. Must be one of: ${validTones.join(', ')}`,
          timestamp: new Date().toISOString(),
        };
        res.status(400).json(response);
        return;
      }

      const numVariations = parseInt(variations.toString());
      if (isNaN(numVariations) || numVariations < 1 || numVariations > 50) {
        const response: ApiResponse = {
          success: false,
          message: 'Variations must be a number between 1 and 50',
          timestamp: new Date().toISOString(),
        };
        res.status(400).json(response);
        return;
      }

      logger.info(`Starting AI-powered generation for ${req.file.originalname}`, {
        userId,
        fileName: req.file.originalname,
        campaign,
        audience,
        tone,
        variations: numVariations
      });

      // Check AI service availability
      const aiAvailable = await AIService.isAvailable();
      if (!aiAvailable) {
        // Development mode: create mock response
        if (process.env.NODE_ENV === 'development') {
          logger.info('AI service not available, using mock data for development');
          const mockResults = this.generateMockAIResults(numVariations);
          
          const response: AIBatchResponse = {
            success: true,
            data: {
              results: mockResults,
              totalRequested: numVariations,
              totalGenerated: mockResults.length,
              successCount: mockResults.length,
              failureCount: 0,
              categories: {
                high_performance: Math.ceil(numVariations * 0.4),
                medium_performance: Math.ceil(numVariations * 0.4),
                experimental: numVariations - Math.ceil(numVariations * 0.4) - Math.ceil(numVariations * 0.4)
              }
            },
            message: `Successfully generated ${mockResults.length} AI-optimized variations (MOCK MODE)`,
            timestamp: new Date().toISOString(),
          };

          res.status(200).json(response);
          return;
        }
        
        const response: ApiResponse = {
          success: false,
          message: 'AI service is not available. Please configure OpenAI API key.',
          timestamp: new Date().toISOString(),
        };
        res.status(503).json(response);
        return;
      }

      // Step 1: Extract PSD data using CE.SDK
      logger.info('Step 1: Extracting PSD data...');
      const extractedData = await this.psdService.extractPSDData(req.file.buffer);
      
      // Step 2: Convert to AI-friendly format
      logger.info('Step 2: Converting to AI format...');
      const aiAnalysis = this.psdService.convertToAIAnalysis(extractedData);

      // Step 3: Generate AI variations
      logger.info('Step 3: Generating AI variations...');
      const userIntent: UserIntent = { campaign, audience, tone, variations: numVariations };
      const aiVariations = await AIService.generateVariations(aiAnalysis, userIntent);

      if (aiVariations.length === 0) {
        const response: ApiResponse = {
          success: false,
          message: 'AI failed to generate variations',
          timestamp: new Date().toISOString(),
        };
        res.status(500).json(response);
        return;
      }

      // Step 4: Generate images using native AI Image-to-Image
      logger.info(`Step 4: Generating ${numVariations} images with native AI...`);
      const outputPathBase = req.body.outputPathBase || 'ai_variation';
      
      // Use native AI Image-to-Image instead of property modifications
      const generationResults = await this.psdService.generateAIImageVariations(
        req.file.buffer,
        userIntent,
        numVariations,
        outputPathBase
      );

      // Step 5: Combine AI metadata with generation results
      const finalResults: AIVariationResult[] = generationResults.map(result => {
        const aiVariation = aiVariations.find(v => v.variationId === result.variationId);
        return {
          ...result,
          variationId: result.variationId || 0,
          confidenceScore: aiVariation?.confidenceScore || 0,
          reasoning: aiVariation?.reasoning || '',
          category: aiVariation?.category || 'experimental',
          processingTime: Date.now() - startTime
        };
      });

      // Calculate categories
      const categories = {
        high_performance: finalResults.filter(r => r.category === 'high_performance').length,
        medium_performance: finalResults.filter(r => r.category === 'medium_performance').length,
        experimental: finalResults.filter(r => r.category === 'experimental').length
      };

      const totalProcessingTime = Date.now() - startTime;

      // Log usage for AI generation
      if (req.user && req.tenantDb) {
        const usageService = UsageTrackingService.withTenantDb(req.tenantDb);
        await usageService.logUsage({
          userId,
          operation: 'generateAIVariations',
          cesdkCalls: finalResults.filter(r => r.success).length,
          processingTime: totalProcessingTime,
          success: finalResults.some(r => r.success),
          metadata: {
            campaign,
            audience,
            tone,
            requestedVariations: numVariations,
            generatedVariations: finalResults.length,
            successfulVariations: finalResults.filter(r => r.success).length,
            aiScoreAverage: finalResults.reduce((sum, r) => sum + (r.confidenceScore || 0), 0) / finalResults.length
          }
        });
      }

      logger.info('AI-powered generation completed', {
        userId,
        total: finalResults.length,
        successful: finalResults.filter(r => r.success).length,
        failed: finalResults.filter(r => !r.success).length,
        processingTime: totalProcessingTime,
        categories
      });

      const response: AIBatchResponse = {
        success: true,
        data: {
          results: finalResults,
          totalRequested: numVariations,
          totalGenerated: finalResults.length,
          successCount: finalResults.filter(r => r.success).length,
          failureCount: finalResults.filter(r => !r.success).length,
          categories
        },
        message: `Successfully generated ${finalResults.filter(r => r.success).length} AI-optimized variations`,
        timestamp: new Date().toISOString(),
      };

      res.status(200).json(response);

    } catch (error) {
      const totalProcessingTime = Date.now() - startTime;
      
      logger.error('Error in generateAIVariations:', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        processingTime: totalProcessingTime
      });

      // Log failed usage
      if (req.user && req.tenantDb) {
        try {
          const usageService = UsageTrackingService.withTenantDb(req.tenantDb);
          await usageService.logUsage({
            userId,
            operation: 'generateAIVariations',
            cesdkCalls: 0,
            processingTime: totalProcessingTime,
            success: false,
            metadata: {
              error: error instanceof Error ? error.message : 'Unknown error'
            }
          });
        } catch (usageError) {
          logger.error('Failed to log failed usage:', usageError);
        }
      }
      
      const response: ApiResponse = {
        success: false,
        message: 'Failed to generate AI variations',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  };

  /**
   * Generate mock AI results for development/testing
   */
  private generateMockAIResults(numVariations: number): AIVariationResult[] {
    const categories = ['high_performance', 'medium_performance', 'experimental'] as const;
    const reasonings = [
      'Cores otimizadas para máximo impacto visual e conversão baseada em psicologia das cores.',
      'Design equilibrado com elementos estratégicos bem posicionados para engajamento.',
      'Abordagem experimental com potencial para insights valiosos e diferenciação.',
      'Contraste aprimorado para melhor legibilidade e destaque dos elementos principais.',
      'Hierarquia visual reorganizada para guiar o olhar do usuário de forma estratégica.',
      'Paleta de cores ajustada para criar confiança e credibilidade com o público-alvo.',
      'Elementos visuais otimizados para gerar urgência e incentivar ação imediata.',
      'Layout balanceado para maximizar a percepção de valor e qualidade premium.',
      'Composição criativa que explora novas formas de comunicar a mensagem central.',
      'Estratégia visual focada em criar conexão emocional com a audiência específica.'
    ];

    return Array.from({ length: numVariations }, (_, index) => {
      const category = categories[index % 3];
      const baseScore = category === 'high_performance' ? 85 : 
                       category === 'medium_performance' ? 70 : 55;
      const variation = Math.floor(Math.random() * 15);
      
      return {
        variationId: index + 1,
        outputPath: `https://via.placeholder.com/400x400/${this.getCategoryColor(category)}/ffffff?text=AI+Variação+${index + 1}`,
        success: true,
        confidenceScore: baseScore + variation,
        reasoning: reasonings[index % reasonings.length] || 'AI-optimized variation',
        category: category,
        processingTime: Date.now(),
        changes: {
          colors: `Palette optimized for ${category}`,
          layout: 'Strategic positioning applied',
          typography: 'Font weights adjusted for impact'
        }
      };
    });
  }

  private getCategoryColor(category: string): string {
    const colors: Record<string, string> = {
      high_performance: 'A6D05F',
      medium_performance: 'f59e0b', 
      experimental: '3b82f6'
    };
    return colors[category] || 'A6D05F';
  }
}
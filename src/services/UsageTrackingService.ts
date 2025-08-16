import database from '../database';
import logger from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

export interface UsageLogData {
  userId: string;
  operation: string;
  generationId?: string;
  cesdkCalls?: number;
  processingTime?: number;
  success: boolean;
  errorType?: string;
  errorMessage?: string;
  cost?: number;
  metadata?: any;
}

export interface ImageGenerationData {
  userId: string;
  projectId?: string;
  originalFileName: string;
  batchSize: number;
  psdFileSize: number;
  cesdkVersion?: string;
  settings?: any;
}

export interface GeneratedImageData {
  generationId: string;
  fileName: string;
  originalPath: string;
  webPath: string;
  fileSize: number;
  index: number;
  success: boolean;
  errorMessage?: string;
  processingTime?: number;
}

export class UsageTrackingService {
  private readonly costPerOperation = {
    'extractPSDData': 0.05,        // $0.05 por extração
    'generateSingleImage': 0.10,   // $0.10 por imagem
    'generateImagesBatch': 0.08,   // $0.08 por imagem em batch (desconto)
  };

  /**
   * Criar registro de geração de imagens
   */
  async createImageGeneration(data: ImageGenerationData): Promise<string> {
    const prisma = database.getClient();
    const generationId = uuidv4();

    try {
      await prisma.imageGeneration.create({
        data: {
          id: generationId,
          userId: data.userId,
          projectId: data.projectId,
          originalFileName: data.originalFileName,
          batchSize: data.batchSize,
          status: 'PENDING',
          psdFileSize: BigInt(data.psdFileSize),
          cesdk_version: data.cesdkVersion || '1.0.0',
          settings: data.settings ? JSON.stringify(data.settings) : null,
        },
      });

      logger.info('Image generation created', {
        generationId,
        userId: data.userId,
        batchSize: data.batchSize,
        service: 'usage-tracking',
      });

      return generationId;
    } catch (error) {
      logger.error('Failed to create image generation', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: data.userId,
        service: 'usage-tracking',
      });
      throw error;
    }
  }

  /**
   * Atualizar status da geração
   */
  async updateGenerationStatus(
    generationId: string,
    status: 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELLED',
    errorMessage?: string,
    totalCost?: number,
    processingTime?: number
  ): Promise<void> {
    const prisma = database.getClient();

    try {
      await prisma.imageGeneration.update({
        where: { id: generationId },
        data: {
          status,
          completedAt: status === 'COMPLETED' || status === 'FAILED' ? new Date() : undefined,
          errorMessage,
          totalCost: totalCost ? totalCost : undefined,
          processingTime,
        },
      });

      logger.debug('Generation status updated', {
        generationId,
        status,
        service: 'usage-tracking',
      });
    } catch (error) {
      logger.error('Failed to update generation status', {
        error: error instanceof Error ? error.message : 'Unknown error',
        generationId,
        status,
        service: 'usage-tracking',
      });
    }
  }

  /**
   * Registrar imagem individual gerada
   */
  async logGeneratedImage(data: GeneratedImageData): Promise<void> {
    const prisma = database.getClient();

    try {
      await prisma.generatedImage.create({
        data: {
          generationId: data.generationId,
          fileName: data.fileName,
          originalPath: data.originalPath,
          webPath: data.webPath,
          fileSize: BigInt(data.fileSize),
          index: data.index,
          success: data.success,
          errorMessage: data.errorMessage,
          processingTime: data.processingTime,
        },
      });

      logger.debug('Generated image logged', {
        generationId: data.generationId,
        fileName: data.fileName,
        success: data.success,
        service: 'usage-tracking',
      });
    } catch (error) {
      logger.error('Failed to log generated image', {
        error: error instanceof Error ? error.message : 'Unknown error',
        generationId: data.generationId,
        fileName: data.fileName,
        service: 'usage-tracking',
      });
    }
  }

  /**
   * Registrar uso da CE.SDK
   */
  async logUsage(data: UsageLogData): Promise<void> {
    const prisma = database.getClient();

    try {
      // Calcular custo se não fornecido
      const cost = data.cost || this.calculateCost(data.operation, data.cesdkCalls || 1);

      await prisma.usageLog.create({
        data: {
          userId: data.userId,
          generationId: data.generationId,
          operation: data.operation,
          cesdk_calls: data.cesdkCalls || 1,
          processing_time: data.processingTime,
          success: data.success,
          errorType: data.errorType,
          errorMessage: data.errorMessage,
          cost: cost,
          metadata: data.metadata ? JSON.stringify(data.metadata) : null,
        },
      });

      logger.debug('Usage logged', {
        userId: data.userId,
        operation: data.operation,
        success: data.success,
        cost,
        service: 'usage-tracking',
      });
    } catch (error) {
      logger.error('Failed to log usage', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: data.userId,
        operation: data.operation,
        service: 'usage-tracking',
      });
    }
  }

  /**
   * Calcular custo da operação
   */
  private calculateCost(operation: string, quantity: number): number {
    const baseCost = this.costPerOperation[operation as keyof typeof this.costPerOperation] || 0.01;
    return baseCost * quantity;
  }

  /**
   * Obter relatório de uso do usuário
   */
  async getUserUsageReport(userId: string, startDate?: Date, endDate?: Date) {
    const prisma = database.getClient();

    try {
      const whereClause: any = { userId };
      
      if (startDate || endDate) {
        whereClause.timestamp = {};
        if (startDate) whereClause.timestamp.gte = startDate;
        if (endDate) whereClause.timestamp.lte = endDate;
      }

      const [usageLogs, imageGenerations] = await Promise.all([
        prisma.usageLog.findMany({
          where: whereClause,
          orderBy: { timestamp: 'desc' },
        }),
        prisma.imageGeneration.findMany({
          where: {
            userId,
            createdAt: startDate || endDate ? {
              gte: startDate,
              lte: endDate,
            } : undefined,
          },
          include: {
            generatedImages: true,
          },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      // Calcular estatísticas
      const totalOperations = usageLogs.length;
      const successfulOperations = usageLogs.filter(log => log.success).length;
      const totalCost = usageLogs.reduce((sum, log) => sum + (Number(log.cost) || 0), 0);
      const totalImages = imageGenerations.reduce((sum, gen) => sum + gen.generatedImages.length, 0);
      const successfulImages = imageGenerations.reduce(
        (sum, gen) => sum + gen.generatedImages.filter(img => img.success).length, 
        0
      );

      return {
        summary: {
          totalOperations,
          successfulOperations,
          successRate: totalOperations > 0 ? (successfulOperations / totalOperations) * 100 : 0,
          totalCost: Math.round(totalCost * 100) / 100, // 2 casas decimais
          totalImages,
          successfulImages,
          imageSuccessRate: totalImages > 0 ? (successfulImages / totalImages) * 100 : 0,
        },
        usageLogs,
        imageGenerations,
      };
    } catch (error) {
      logger.error('Failed to get user usage report', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        service: 'usage-tracking',
      });
      throw error;
    }
  }

  /**
   * Atualizar métricas diárias
   */
  async updateDailyMetrics(date: Date = new Date()): Promise<void> {
    const prisma = database.getClient();

    try {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      
      const endOfDay = new Date(date);
      endOfDay.setHours(23, 59, 59, 999);

      // Buscar dados do dia
      const [
        totalUsers,
        activeUsers,
        usageLogs,
        imageGenerations,
      ] = await Promise.all([
        prisma.user.count(),
        prisma.user.count({
          where: {
            lastLogin: {
              gte: startOfDay,
              lte: endOfDay,
            },
          },
        }),
        prisma.usageLog.findMany({
          where: {
            timestamp: {
              gte: startOfDay,
              lte: endOfDay,
            },
          },
        }),
        prisma.imageGeneration.findMany({
          where: {
            createdAt: {
              gte: startOfDay,
              lte: endOfDay,
            },
          },
          include: {
            generatedImages: true,
          },
        }),
      ]);

      // Calcular métricas
      const totalGenerations = imageGenerations.length;
      const successfulGenerations = imageGenerations.filter(gen => gen.status === 'COMPLETED').length;
      const totalImagesGenerated = imageGenerations.reduce(
        (sum, gen) => sum + gen.generatedImages.length, 
        0
      );
      const totalCesdkCalls = usageLogs.reduce((sum, log) => sum + log.cesdk_calls, 0);
      const totalRevenue = usageLogs.reduce((sum, log) => sum + (Number(log.cost) || 0), 0);
      const avgProcessingTime = usageLogs.length > 0 
        ? usageLogs.reduce((sum, log) => sum + (log.processing_time || 0), 0) / usageLogs.length
        : 0;

      // Salvar/atualizar métricas
      await prisma.dailyMetrics.upsert({
        where: { date: startOfDay },
        update: {
          totalUsers,
          activeUsers,
          totalGenerations,
          successfulGenerations,
          totalImagesGenerated,
          totalCesdkCalls,
          totalRevenue,
          avgProcessingTime: Math.round(avgProcessingTime),
        },
        create: {
          date: startOfDay,
          totalUsers,
          activeUsers,
          totalGenerations,
          successfulGenerations,
          totalImagesGenerated,
          totalCesdkCalls,
          totalRevenue,
          avgProcessingTime: Math.round(avgProcessingTime),
        },
      });

      logger.info('Daily metrics updated', {
        date: startOfDay.toISOString().split('T')[0],
        totalUsers,
        activeUsers,
        totalGenerations,
        service: 'usage-tracking',
      });
    } catch (error) {
      logger.error('Failed to update daily metrics', {
        error: error instanceof Error ? error.message : 'Unknown error',
        date: date.toISOString().split('T')[0],
        service: 'usage-tracking',
      });
    }
  }

  /**
   * Gerar relatório de billing mensal
   */
  async generateMonthlyBilling(userId: string, year: number, month: number): Promise<void> {
    const prisma = database.getClient();

    try {
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0, 23, 59, 59);
      const period = `${year}-${month.toString().padStart(2, '0')}`;

      // Buscar uso do período
      const usageLogs = await prisma.usageLog.findMany({
        where: {
          userId,
          timestamp: {
            gte: startDate,
            lte: endDate,
          },
        },
      });

      const totalOperations = usageLogs.length;
      const totalCost = usageLogs.reduce((sum, log) => sum + (Number(log.cost) || 0), 0);

      // Detalhamento por operação
      const cesdkUsage = usageLogs.reduce((acc, log) => {
        if (!acc[log.operation]) {
          acc[log.operation] = { count: 0, cost: 0 };
        }
        acc[log.operation].count += log.cesdk_calls;
        acc[log.operation].cost += Number(log.cost) || 0;
        return acc;
      }, {} as Record<string, { count: number; cost: number }>);

      // Criar/atualizar registro de billing
      await prisma.billingRecord.upsert({
        where: {
          userId_period: {
            userId,
            period,
          },
        },
        update: {
          totalOperations,
          totalCost,
          cesdk_usage: JSON.stringify(cesdkUsage),
          status: 'GENERATED',
        },
        create: {
          userId,
          period,
          totalOperations,
          totalCost,
          cesdk_usage: JSON.stringify(cesdkUsage),
          status: 'GENERATED',
        },
      });

      logger.info('Monthly billing generated', {
        userId,
        period,
        totalOperations,
        totalCost: Math.round(totalCost * 100) / 100,
        service: 'usage-tracking',
      });
    } catch (error) {
      logger.error('Failed to generate monthly billing', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        year,
        month,
        service: 'usage-tracking',
      });
      throw error;
    }
  }
}

export default new UsageTrackingService();
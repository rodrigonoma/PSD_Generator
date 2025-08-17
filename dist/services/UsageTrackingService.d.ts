import { PrismaClient } from '@prisma/client';
export interface UsageLogData {
    userId: string;
    operation: string;
    generationId?: string;
    cesdkCalls?: number;
    processingTime?: number;
    success: boolean;
    errorType?: string;
    errorMessage?: string;
    fileSize?: number;
    quantity?: number;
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
export declare class UsageTrackingService {
    private prisma;
    constructor(prisma: PrismaClient);
    createImageGeneration(data: ImageGenerationData): Promise<string>;
    updateGenerationStatus(generationId: string, status: 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELLED', errorMessage?: string, totalCost?: number, processingTime?: number): Promise<void>;
    logGeneratedImage(data: GeneratedImageData): Promise<void>;
    logUsage(data: UsageLogData): Promise<void>;
    getUserUsageReport(userId: string, startDate?: Date, endDate?: Date): Promise<{
        summary: {
            totalOperations: number;
            successfulOperations: number;
            successRate: number;
            totalRealCost: number;
            totalCustomerCost: number;
            totalProfit: number;
            profitMargin: number;
            totalImages: number;
            successfulImages: number;
            imageSuccessRate: number;
        };
        usageLogs: {
            id: string;
            userId: string;
            errorMessage: string | null;
            generationId: string | null;
            operation: string;
            cesdk_calls: number;
            processing_time: number | null;
            success: boolean;
            errorType: string | null;
            realCost: import("@prisma/client/runtime/library").Decimal | null;
            customerCost: import("@prisma/client/runtime/library").Decimal | null;
            profit: import("@prisma/client/runtime/library").Decimal | null;
            profitMargin: import("@prisma/client/runtime/library").Decimal | null;
            costRuleId: string | null;
            metadata: string | null;
            timestamp: Date;
        }[];
        imageGenerations: {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            userId: string;
            projectId: string | null;
            originalFileName: string;
            batchSize: number;
            status: import(".prisma/client").$Enums.GenerationStatus;
            startedAt: Date;
            completedAt: Date | null;
            errorMessage: string | null;
            totalCost: import("@prisma/client/runtime/library").Decimal | null;
            psdFileSize: bigint;
            cesdk_version: string | null;
            processingTime: number | null;
            settings: string | null;
        }[];
    }>;
    updateDailyMetrics(date?: Date): Promise<void>;
    generateMonthlyBilling(userId: string, year: number, month: number): Promise<void>;
    static withTenantDb(tenantDb: PrismaClient): UsageTrackingService;
}
declare const _default: UsageTrackingService;
export default _default;
//# sourceMappingURL=UsageTrackingService.d.ts.map
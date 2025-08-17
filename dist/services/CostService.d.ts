export interface CostCalculationRequest {
    operation: string;
    quantity?: number;
    processingTime?: number;
    fileSize?: number;
}
export interface CostCalculationResult {
    realCost: number;
    customerCost: number;
    profit: number;
    profitMargin: number;
    costRuleId: string;
    breakdown: {
        baseCost: number;
        volumeDiscount?: number;
        finalCost: number;
    };
}
export interface CreateCostRuleRequest {
    operationType: string;
    costType: 'PER_OPERATION' | 'PER_IMAGE' | 'PER_MB' | 'PER_MINUTE' | 'PER_SECOND';
    realCost: number;
    customerCost: number;
    currency?: string;
    minCost?: number;
    maxCost?: number;
    volumeDiscountThreshold?: number;
    volumeDiscountPercentage?: number;
    validFrom?: Date;
    validUntil?: Date;
    description?: string;
}
export declare class CostService {
    private prisma;
    calculateCost(request: CostCalculationRequest): Promise<CostCalculationResult>;
    private getActiveCostRule;
    private getFallbackCosts;
    createCostRule(data: CreateCostRuleRequest): Promise<{
        id: string;
        isActive: boolean;
        createdAt: Date;
        updatedAt: Date;
        description: string | null;
        realCost: import("@prisma/client/runtime/library").Decimal;
        customerCost: import("@prisma/client/runtime/library").Decimal;
        operationType: string;
        costType: import(".prisma/client").$Enums.OperationCostType;
        currency: string;
        minCost: import("@prisma/client/runtime/library").Decimal | null;
        maxCost: import("@prisma/client/runtime/library").Decimal | null;
        volumeDiscountThreshold: number | null;
        volumeDiscountPercentage: import("@prisma/client/runtime/library").Decimal | null;
        validFrom: Date;
        validUntil: Date | null;
    }>;
    getCostRules(activeOnly?: boolean): Promise<{
        id: string;
        isActive: boolean;
        createdAt: Date;
        updatedAt: Date;
        description: string | null;
        realCost: import("@prisma/client/runtime/library").Decimal;
        customerCost: import("@prisma/client/runtime/library").Decimal;
        operationType: string;
        costType: import(".prisma/client").$Enums.OperationCostType;
        currency: string;
        minCost: import("@prisma/client/runtime/library").Decimal | null;
        maxCost: import("@prisma/client/runtime/library").Decimal | null;
        volumeDiscountThreshold: number | null;
        volumeDiscountPercentage: import("@prisma/client/runtime/library").Decimal | null;
        validFrom: Date;
        validUntil: Date | null;
    }[]>;
    updateCostRule(id: string, data: Partial<CreateCostRuleRequest>): Promise<{
        id: string;
        isActive: boolean;
        createdAt: Date;
        updatedAt: Date;
        description: string | null;
        realCost: import("@prisma/client/runtime/library").Decimal;
        customerCost: import("@prisma/client/runtime/library").Decimal;
        operationType: string;
        costType: import(".prisma/client").$Enums.OperationCostType;
        currency: string;
        minCost: import("@prisma/client/runtime/library").Decimal | null;
        maxCost: import("@prisma/client/runtime/library").Decimal | null;
        volumeDiscountThreshold: number | null;
        volumeDiscountPercentage: import("@prisma/client/runtime/library").Decimal | null;
        validFrom: Date;
        validUntil: Date | null;
    }>;
    deleteCostRule(id: string): Promise<void>;
    getProfitAnalytics(userId?: string, dateFrom?: Date, dateTo?: Date): Promise<{
        summary: {
            totalOperations: number;
            totalRealCost: number;
            totalCustomerCost: number;
            totalProfit: number;
            avgProfitMargin: number;
            profitMarginPercent: number;
        };
        byOperation: Record<string, any>;
    }>;
}
declare const _default: CostService;
export default _default;
//# sourceMappingURL=CostService.d.ts.map
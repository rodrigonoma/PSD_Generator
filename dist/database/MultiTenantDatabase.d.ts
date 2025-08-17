import { PrismaClient } from '@prisma/client';
interface TenantConfig {
    host: string;
    port: number;
    username: string;
    password: string;
    database: string;
}
export interface TenantInfo {
    empresa: string;
    database: string;
    config: TenantConfig;
}
export declare class MultiTenantDatabase {
    private static instance;
    private tenantClients;
    private tenantConfigs;
    private constructor();
    static getInstance(): MultiTenantDatabase;
    private initializeTenantConfigs;
    getTenantClient(empresa: string): Promise<PrismaClient>;
    private buildDatabaseUrl;
    closeTenantClient(empresa: string): Promise<void>;
    closeAllConnections(): Promise<void>;
    getAvailableTenants(): string[];
    getTenantInfo(empresa: string): TenantInfo | undefined;
    registerTenant(empresa: string, config?: Partial<TenantConfig>): void;
    removeTenant(empresa: string): Promise<void>;
}
declare const _default: MultiTenantDatabase;
export default _default;
//# sourceMappingURL=MultiTenantDatabase.d.ts.map
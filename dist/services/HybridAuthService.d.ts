export interface CRMTokenPayload {
    userId: string;
    email: string;
    name: string;
    role: string;
    company?: string;
    iat?: number;
    exp?: number;
    source: 'crm';
}
export interface CRMUserSync {
    id: string;
    email: string;
    username: string;
    firstName?: string;
    lastName?: string;
    company?: string;
    role: string;
    isActive: boolean;
}
export type AuthMode = 'hybrid' | 'crm' | 'standalone';
export declare class HybridAuthService {
    private readonly authMode;
    private readonly enableLocalAuth;
    private readonly enableCrmAuth;
    private readonly crmAuthUrl;
    private readonly crmJwtSecret;
    private readonly crmSyncEndpoint;
    private readonly crmApiKey;
    private readonly crmClientId;
    constructor();
    private validateCrmToken;
    private syncCrmUser;
    private mapCrmRoleToLocal;
    getAuthConfig(): {
        mode: AuthMode;
        enableLocalAuth: boolean;
        enableCrmAuth: boolean;
        hasCrmConfig: boolean;
        features: {
            localLogin: boolean;
            crmIntegration: boolean;
            hybridMode: boolean;
        };
    };
    syncAllCrmUsers(): Promise<{
        synced: number;
        errors: number;
    }>;
}
declare const _default: HybridAuthService;
export default _default;
//# sourceMappingURL=HybridAuthService.d.ts.map
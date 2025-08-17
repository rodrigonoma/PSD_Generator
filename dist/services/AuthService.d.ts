import { User, UserRole } from '@prisma/client';
export interface LoginCredentials {
    email: string;
    password: string;
}
export interface RegisterData {
    email: string;
    username: string;
    password: string;
    firstName?: string;
    lastName?: string;
    company?: string;
    empresa: string;
}
export interface AuthToken {
    token: string;
    expiresIn: string;
    user: Omit<User, 'password'>;
}
export interface JwtPayload {
    userId: string;
    email: string;
    role: UserRole;
    empresa: string;
    iat?: number;
    exp?: number;
}
export declare class AuthService {
    private readonly jwtSecret;
    private readonly jwtExpiresIn;
    private readonly saltRounds;
    constructor();
    register(data: RegisterData): Promise<AuthToken>;
    login(credentials: LoginCredentials, ipAddress?: string, userAgent?: string): Promise<AuthToken>;
    loginWithTenant(credentials: LoginCredentials, tenantDb: any, ipAddress?: string, userAgent?: string): Promise<AuthToken>;
    verifyToken(token: string): Promise<JwtPayload>;
    verifyTokenWithTenant(token: string, tenantDb: any): Promise<JwtPayload>;
    logout(userId: string, ipAddress?: string, userAgent?: string): Promise<void>;
    getUserById(userId: string): Promise<Omit<User, 'password'> | null>;
    private generateToken;
    private createAuditLog;
    private createAuditLogWithTenant;
}
declare const _default: AuthService;
export default _default;
//# sourceMappingURL=AuthService.d.ts.map
import { PrismaClient } from '@prisma/client';
declare class DatabaseService {
    private static instance;
    private prisma;
    private constructor();
    static getInstance(): DatabaseService;
    getClient(): PrismaClient;
    connect(): Promise<void>;
    disconnect(): Promise<void>;
    healthCheck(): Promise<boolean>;
    transaction<T>(callback: (tx: PrismaClient) => Promise<T>): Promise<T>;
}
export declare const database: DatabaseService;
export default database;
//# sourceMappingURL=index.d.ts.map
import express from 'express';
declare class BusinessPerformanceStudioServer {
    private app;
    constructor();
    private initializeDirectories;
    private initializeDatabase;
    private initializeMiddleware;
    private initializeRoutes;
    private initializeErrorHandling;
    private gracefulShutdown;
    start(): Promise<void>;
    getApp(): express.Application;
}
export default BusinessPerformanceStudioServer;
//# sourceMappingURL=server.d.ts.map
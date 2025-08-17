import * as ExcelJS from 'exceljs';
export declare class ReportService {
    getUsageReport(page?: number, pageSize?: number): Promise<{
        data: {
            id: string;
            user: string;
            operation: string;
            timestamp: Date;
            status: string;
        }[];
        total: number;
        page: number;
        pageSize: number;
        totalPages: number;
    }>;
    getAllUsageData(): Promise<{
        id: string;
        user: string;
        operation: string;
        timestamp: string;
        status: string;
    }[]>;
    generateExcel(data: any[]): Promise<ExcelJS.Buffer>;
    generatePdf(data: any[]): Promise<Buffer>;
    exportUsageReport(format: 'pdf' | 'excel', data: any[]): Promise<Buffer<ArrayBufferLike> | ExcelJS.Buffer>;
}
//# sourceMappingURL=ReportService.d.ts.map
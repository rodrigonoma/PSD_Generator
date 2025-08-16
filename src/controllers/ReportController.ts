import { Request, Response } from 'express';
import { ReportService } from '../services/ReportService';

const reportService = new ReportService();

export class ReportController {
    async getUsageReport(req: Request, res: Response) {
        try {
            const page = parseInt(req.query.page as string) || 1;
            const pageSize = parseInt(req.query.pageSize as string) || 20;
            
            const result = await reportService.getUsageReport(page, pageSize);
            res.json({ success: true, data: result });

        } catch (error) {
            console.error('Error fetching usage report:', error);
            res.status(500).json({ success: false, message: 'Failed to fetch usage report' });
        }
    }

    async exportUsageReport(req: Request, res: Response) {
        const format = req.query.format as 'excel' | 'pdf';

        if (format !== 'excel' && format !== 'pdf') {
            return res.status(400).json({ success: false, message: 'Invalid format requested' });
        }

        try {
            const data = await reportService.getAllUsageData();

            if (format === 'excel') {
                const buffer = await reportService.generateExcel(data);
                res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
                res.setHeader('Content-Disposition', 'attachment; filename=relatorio_de_uso.xlsx');
                res.send(buffer);
            } else if (format === 'pdf') {
                const buffer = await reportService.generatePdf(data);
                res.setHeader('Content-Type', 'application/pdf');
                res.setHeader('Content-Disposition', 'attachment; filename=relatorio_de_uso.pdf');
                res.send(buffer);
            }

        } catch (error) {
            console.error(`Error exporting usage report to ${format}:`, error);
            res.status(500).json({ success: false, message: `Failed to export usage report to ${format}` });
        }
    }
}
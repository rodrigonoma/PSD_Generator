"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportController = void 0;
const ReportService_1 = require("../services/ReportService");
const reportService = new ReportService_1.ReportService();
class ReportController {
    async getUsageReport(req, res) {
        try {
            const page = parseInt(req.query.page) || 1;
            const pageSize = parseInt(req.query.pageSize) || 20;
            const result = await reportService.getUsageReport(page, pageSize);
            res.json({ success: true, data: result });
        }
        catch (error) {
            console.error('Error fetching usage report:', error);
            res.status(500).json({ success: false, message: 'Failed to fetch usage report' });
        }
    }
    async exportUsageReport(req, res) {
        const format = req.query.format;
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
            }
            else if (format === 'pdf') {
                const buffer = await reportService.generatePdf(data);
                res.setHeader('Content-Type', 'application/pdf');
                res.setHeader('Content-Disposition', 'attachment; filename=relatorio_de_uso.pdf');
                res.send(buffer);
            }
        }
        catch (error) {
            console.error(`Error exporting usage report to ${format}:`, error);
            res.status(500).json({ success: false, message: `Failed to export usage report to ${format}` });
        }
    }
}
exports.ReportController = ReportController;
//# sourceMappingURL=ReportController.js.map